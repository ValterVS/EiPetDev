#pragma once
#include "personality.hpp"
#include <ArduinoJson.h>
#include <cstdint>
#include <string>

namespace pet {
enum class Profile { Simulated, CompileOnlyS3, Unidentified };
enum class Phase {
  Boot,
  Setup,
  Connecting,
  Idle,
  Listening,
  Transcribing,
  Thinking,
  Speaking,
  Offline,
  Error
};
enum class Action { None, Primary, Cancel, Mute, Network };
enum class Request { Hello, Text, Audio, Cancel };
constexpr unsigned width = 320, height = 240;
constexpr size_t maxPcm = 960000, chunkSize = 640;
inline bool validPcm(size_t bytes) {
  return bytes >= 3200 && bytes <= maxPcm && bytes % 2 == 0;
}
struct Frame {
  Phase phase;
  bool wifi, muted;
  std::string emotion, reaction, speech;
  Personality personality = catalog[1];
  Look look{};
  Bond bond = Bond::First;
  const char *label() const {
    static const char *labels[] = {
        "Iniciando",     "Configurar", "Conectando", "Em espera", "Gravando",
        "Transcrevendo", "Avaliando",  "Falando",    "Offline",   "Erro"};
    return labels[static_cast<unsigned>(phase)];
  }
  const char *primary() const {
    switch (phase) {
    case Phase::Idle:
      return "Gravar";
    case Phase::Listening:
      return "Parar";
    case Phase::Error:
    case Phase::Offline:
      return "Tentar";
    case Phase::Setup:
      return "Conectar";
    default:
      return "";
    }
  }
  static Action hit(int x, int y) {
    if (x < 8 || x >= 312 || y < 184 || y >= 232)
      return Action::None;
    if (x < 112)
      return Action::Primary;
    if (x >= 120 && x < 200)
      return Action::Cancel;
    if (x >= 208 && x < 256)
      return Action::Mute;
    return x >= 264 ? Action::Network : Action::None;
  }
};
struct Clock {
  virtual uint32_t now() const = 0;
};
struct Storage {
  virtual Personality petProfile() const { return catalog[1]; }
  virtual uint32_t savedTurns() const { return 0; }
  virtual bool configured() const = 0;
  virtual void forget() = 0;
};
struct Network {
  virtual void connect() = 0;
  virtual bool online() const = 0;
  virtual void disconnect() = 0;
};
struct Display {
  virtual void draw(const Frame &) = 0;
};
struct Touch {
  virtual Action poll() = 0;
};
struct Microphone {
  virtual bool start() = 0;
  virtual size_t finishCapture() = 0;
  virtual void discard() = 0;
};
struct Speaker {
  virtual bool play(const std::string &speech) = 0;
  virtual bool busy() const = 0;
  virtual void stop() = 0;
};
struct Transport {
  // O adaptador enfileira a operação. O áudio permanece no buffer transitório
  // do microfone.
  virtual void send(Request, uint32_t, const std::string &) = 0;
};
struct Hardware {
  Profile profile;
  Clock &clock;
  Storage &storage;
  Network &net;
  Display &screen;
  Touch &touch;
  Microphone &mic;
  Speaker &speaker;
  Transport &api;
};

class Device {
  Hardware hw;
  Frame frame{Phase::Boot, false, false, "curious", "nod", ""};
  uint32_t since = 0, backoff = 1000, seq = 0;
  bool pending = false;
  std::string handle;
  bool celebration = false, hasCelebrated = false, answered = false;
  uint32_t celebratedAt = 0;
  void loadPet() {
    const auto p = hw.storage.petProfile();
    frame.personality = p.valid() ? p : catalog[1];
    frame.bond = stage(hw.storage.savedTurns());
  }
  Look visual(uint32_t elapsed) const {
    const auto &p = frame.personality;
    switch (frame.phase) {
    case Phase::Boot:
    case Phase::Offline:
      return {Face::Closed};
    case Phase::Error:
      return {Face::Oops};
    case Phase::Setup:
      return {Face::Curious};
    case Phase::Connecting:
    case Phase::Thinking:
    case Phase::Transcribing:
      return {p.focus >= 2 ? Face::Thoughtful : Face::Side, Motion::Nod};
    case Phase::Listening:
      return {p.curiosity >= 2 ? Face::Curious : Face::Calm, Motion::Float};
    case Phase::Speaking:
      return {frame.emotion == "happy"        ? Face::Happy
              : frame.emotion == "thoughtful" ? Face::Thoughtful
              : frame.emotion == "curious"    ? Face::Curious
                                              : Face::Calm,
              p.boldness < 2                ? Motion::Nod
              : frame.reaction == "sparkle" ? Motion::Sparkle
              : frame.reaction == "bounce"  ? Motion::Bounce
                                            : Motion::Nod};
    case Phase::Idle:
      return idleLook(p, elapsed, celebration);
    }
    return {};
  }
  void render(uint32_t elapsed = 0, bool force = true) {
    auto next = visual(elapsed);
    if (frame.personality.reduced || !frame.personality.intensity)
      next.motion = Motion::Still;
    if (!force && frame.look.face == next.face &&
        frame.look.motion == next.motion && frame.look.asleep == next.asleep)
      return;
    frame.look = next;
    hw.screen.draw(frame);
  }
  void show(Phase state) {
    frame.phase = state;
    frame.wifi = hw.net.online();
    since = hw.clock.now();
    celebration = state == Phase::Idle && answered &&
                  frame.personality.spontaneous() &&
                  (!hasCelebrated ||
                   since - celebratedAt >= frame.personality.interval());
    if (celebration) {
      celebratedAt = since;
      hasCelebrated = true;
    }
    if (state != Phase::Speaking)
      answered = false;
    render();
  }
  void clear() {
    answered = false;
    if (pending)
      hw.api.send(Request::Cancel, seq, "");
    pending = false;
    hw.mic.discard();
    hw.speaker.stop();
  }
  void connect() {
    if (!hw.storage.configured()) {
      show(Phase::Setup);
      return;
    }
    hw.net.connect();
    show(Phase::Connecting);
  }
  void lost() {
    clear();
    hw.net.disconnect();
    show(Phase::Offline);
  }
  void request(Request kind, Phase next, const std::string &body) {
    pending = true;
    show(next);
    hw.api.send(kind, ++seq, body);
  }
  void fail() {
    clear();
    show(Phase::Error);
  }
  void evaluate(const std::string &message, bool voice) {
    if (message.empty() || message.size() > 4000) {
      fail();
      return;
    }
    DynamicJsonDocument doc(4608);
    doc["text"] = message;
    doc["source"] = voice ? "voice" : "text";
    if (!handle.empty())
      doc["handle"] = handle;
    if (doc.overflowed()) {
      fail();
      return;
    }
    std::string body;
    serializeJson(doc, body);
    request(Request::Text, Phase::Thinking, body);
  }

public:
  explicit Device(Hardware hardware) : hw(hardware) { loadPet(); }
  const Frame &view() const { return frame; }
  uint32_t operation() const { return seq; }
  void reset() {
    clear();
    frame = {Phase::Boot, false, false, "curious", "nod", ""};
    handle.clear();
    backoff = 1000;
    hasCelebrated = false;
    loadPet();
    show(Phase::Boot);
  }
  void newIdea() {
    if (frame.phase == Phase::Idle) {
      handle.clear();
      frame.speech.clear();
      show(Phase::Idle);
    }
  }
  void text(const std::string &message) {
    if (frame.phase == Phase::Idle)
      evaluate(message, false);
  }
  void act(Action a) {
    auto state = frame.phase;
    if (a == Action::Mute) {
      frame.muted = !frame.muted;
      if (frame.muted && state == Phase::Speaking) {
        hw.speaker.stop();
        show(Phase::Idle);
      } else
        hw.screen.draw(frame);
      return;
    }
    if (a == Action::Network) {
      clear();
      hw.net.disconnect();
      hw.storage.forget();
      reset();
      show(Phase::Setup);
      return;
    }
    if (a == Action::Cancel) {
      if (state == Phase::Listening || state == Phase::Transcribing ||
          state == Phase::Thinking || state == Phase::Speaking) {
        clear();
        show(Phase::Idle);
      }
      return;
    }
    if (a != Action::Primary)
      return;
    if (state == Phase::Error || state == Phase::Offline ||
        state == Phase::Setup) {
      connect();
      return;
    }
    if (state == Phase::Idle) {
      frame.speech.clear();
      if (hw.mic.start())
        show(Phase::Listening);
      else
        fail();
    } else if (state == Phase::Listening) {
      auto n = hw.mic.finishCapture();
      if (!validPcm(n)) {
        fail();
        return;
      }
      request(Request::Audio, Phase::Transcribing, "");
    }
  }
  void tick() {
    auto state = frame.phase;
    uint32_t elapsed = hw.clock.now() - since;
    if (state == Phase::Boot) {
      connect();
      return;
    }
    if (state == Phase::Offline && elapsed >= backoff) {
      backoff = backoff < 16000 ? backoff * 2 : 30000;
      connect();
      return;
    }
    if (state == Phase::Connecting) {
      if (!pending && hw.net.online())
        request(Request::Hello, Phase::Connecting, "");
      else if (elapsed >= 10000)
        lost();
    } else if (state != Phase::Offline && state != Phase::Setup &&
               state != Phase::Error) {
      if (!hw.net.online()) {
        lost();
        return;
      }
      if (state == Phase::Idle)
        render(elapsed, false);
      else if (state == Phase::Listening && elapsed >= 30000)
        act(Action::Primary);
      else if (pending && elapsed >= 42000)
        fail();
      else if (state == Phase::Speaking) {
        if (!hw.speaker.busy())
          show(Phase::Idle);
        else if (elapsed >= 150000)
          fail();
      }
    }
    act(hw.touch.poll());
  }
  // Chamado apenas na tarefa de interface, inclusive para falhas HTTP (corpo
  // vazio).
  void complete(uint32_t id, const std::string &json) {
    if (!pending || id != seq)
      return;
    pending = false;
    hw.mic.discard();
    if (json.size() > 16384) {
      fail();
      return;
    }
    DynamicJsonDocument doc(8192);
    if (deserializeJson(doc, json, DeserializationOption::NestingLimit(4))) {
      fail();
      return;
    }
    if (frame.phase == Phase::Connecting) {
      if (doc["device"] != "native-s3" || doc["provider"] != "simulated" ||
          doc["audio"] != "pcm16le" || doc["version"] != 1) {
        fail();
        return;
      }
      backoff = 1000;
      show(Phase::Idle);
      return;
    }
    if (frame.phase == Phase::Transcribing) {
      evaluate(doc["text"] | "", true);
      return;
    }
    std::string emotion = doc["emotion"] | "", reaction = doc["reaction"] | "",
                speech = doc["speech"] | "", token = doc["handle"] | "";
    if ((emotion != "happy" && emotion != "curious" &&
         emotion != "thoughtful") ||
        (reaction != "nod" && reaction != "bounce" && reaction != "sparkle") ||
        speech.empty() || speech.size() > 3600 || token.size() != 36 ||
        doc["provider"] != "simulated") {
      fail();
      return;
    }
    handle = token;
    frame.speech = speech;
    frame.emotion = emotion;
    frame.reaction = reaction;
    answered = true;
    show(!frame.muted && !frame.personality.textOnly && hw.speaker.play(speech)
             ? Phase::Speaking
             : Phase::Idle);
  }
};
} // namespace pet
