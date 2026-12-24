#include "es3c28p.hpp"
#include "simulated.hpp"
#include "station.hpp"
#include <cassert>
#include <iostream>
using namespace pet;
const char *hello =
    R"({"device":"native-s3","version":1,"provider":"simulated","audio":"pcm16le"})";
const char *response =
    R"({"speech":"Olá","handle":"11111111-1111-4111-8111-111111111111","reaction":"bounce","emotion":"happy","provider":"simulated"})";
struct Rig {
  Sim s;
  Device d{s.hardware()};
  Rig() {
    d.tick();
    d.tick();
    d.complete(s.id, hello);
    assert(d.view().phase == Phase::Idle);
  }
};
int main() {
  {
    Sim s;
    s.configuredFlag = false;
    Device d(s.hardware());
    d.tick();
    assert(d.view().phase == Phase::Setup);
    d.text("x");
    assert(!s.id);
  }
  {
    Rig r;
    r.s.tap = Frame::hit(20, 200);
    r.d.tick();
    assert(r.s.capturing);
    r.d.act(Action::Cancel);
    assert(!r.s.capturing && r.s.last.phase == Phase::Idle);
  }
  {
    Rig r;
    r.d.act(Action::Primary);
    r.s.time = 30000;
    r.d.tick();
    assert(r.s.kind == Request::Audio);
    r.d.complete(r.s.id, R"({"text":"A \"B\""})");
    assert(r.s.kind == Request::Text &&
           r.s.body.find("\\\"B\\\"") != std::string::npos &&
           r.s.pcm[1600] == 0);
  }
  {
    Rig r;
    r.d.text("x");
    auto n = r.s.id;
    r.d.text("y");
    assert(r.s.id == n);
    r.d.act(Action::Cancel);
    r.d.complete(n, response);
    assert(r.s.cancels == 1 && r.d.view().speech.empty());
  }
  {
    Rig r;
    r.d.text("teste");
    r.s.time += 42000;
    r.d.tick();
    assert(r.s.last.phase == Phase::Error && r.s.cancels == 1);
    r.d.act(Action::Primary);
    r.d.tick();
    r.d.complete(r.s.id, hello);
    assert(r.s.last.phase == Phase::Idle);
  }
  {
    Rig r;
    r.s.link = false;
    r.d.tick();
    assert(r.s.last.phase == Phase::Offline);
    r.s.time = 999;
    r.d.tick();
    assert(r.s.attempts == 1);
    r.s.time++;
    r.d.tick();
    r.s.time += 10000;
    r.d.tick();
    r.s.time += 1999;
    r.d.tick();
    assert(r.s.attempts == 2);
    r.s.time++;
    r.d.tick();
    assert(r.s.attempts == 3);
  }
  {
    Rig r;
    r.s.fixture = true;
    r.d.text("x");
    r.d.complete(r.s.id, response);
    assert(r.s.playing && r.s.last.phase == Phase::Speaking);
    r.d.act(Action::Mute);
    assert(!r.s.playing && r.s.last.phase == Phase::Idle);
  }
  {
    Rig r;
    r.d.text("x");
    r.d.complete(r.s.id, "{}");
    assert(r.s.last.phase == Phase::Error);
    r.d.reset();
    assert(r.s.last.phase == Phase::Boot);
  }
  {
    Rig r;
    r.d.text("x");
    r.d.complete(r.s.id, std::string(16385, 'a'));
    assert(r.s.last.phase == Phase::Error);
  }
  {
    Rig r;
    r.d.text("x");
    r.d.complete(r.s.id, response);
    r.d.text("mais");
    assert(r.s.body.find("handle") != std::string::npos);
    r.d.reset();
    r.d.tick();
    r.d.tick();
    r.d.complete(r.s.id, hello);
    r.d.text("outra");
    assert(r.s.body.find("handle") == std::string::npos);
  }
  {
    assert(validPcm(3200) && validPcm(960000) && !validPcm(3201) &&
           !validPcm(960002) && !validPcm(0));
  }
  {
    Rig r;
    r.d.act(Frame::hit(280, 200));
    assert(!r.s.configured() && !r.s.link && r.s.last.phase == Phase::Setup);
    assert(Frame::hit(315, 230) == Action::None);
  }
  {
    StationSettings settings;
    assert(!settings.configure("", ""));
    std::string fake(10, 'x');
    assert(settings.configure("fixture", fake.c_str()));
    struct Radio {
      bool persistentFlag = true, reconnect = true, begun = false;
      void persistent(bool p) { persistentFlag = p; }
      void setAutoReconnect(bool a) { reconnect = a; }
      void begin(const char *, const char *) { begun = true; }
    } radio;
    settings.begin(radio);
    assert(!radio.persistentFlag && !radio.reconnect && radio.begun);
    settings.forget();
    radio.begun = false;
    settings.begin(radio);
    assert(!radio.begun);
  }
  {
    Rig r;
    r.s.fixture = true;
    r.d.text("teste");
    r.d.complete(r.s.id, response);
    for (int i = 0; i < 5; i++)
      r.s.playChunk();
    r.d.tick();
    assert(r.s.last.phase == Phase::Idle && r.s.remaining == 0 &&
           r.s.sampleSum == 1);
  }
  {
    for (const auto &p : catalog)
      assert(p.valid());
    static_assert(sizeof(catalog) == 12 * sizeof(Personality));
    assert(stage(9) == Bond::First && stage(10) == Bond::Companion &&
           stage(40) == Bond::Partner && stage(100) == Bond::Duo);
  }
  {
    Rig r;
    r.s.preferences = catalog[2];
    r.s.preferences.art = Art::Cartoon;
    r.s.confirmed = 42;
    r.d.reset();
    assert(r.d.view().personality.mascot == Mascot::Lumia &&
           r.d.view().personality.art == Art::Cartoon &&
           r.d.view().bond == Bond::Partner);
    r.s.preferences.version = 2;
    r.d.reset();
    assert(r.d.view().personality.mascot == Mascot::Tamu);
    r.s.preferences = catalog[0];
    r.s.preferences.intensity = 4;
    assert(!r.s.preferences.valid());
  }
  {
    Rig r;
    const auto id = r.s.id;
    r.s.time = 30000;
    r.d.tick();
    assert(r.s.last.look.face == Face::Side);
    r.s.time += 900;
    r.d.tick();
    assert(r.s.last.look.face == Face::Calm);
    r.s.time = 180000;
    r.d.tick();
    assert(r.s.last.look.asleep && !r.s.playing && r.s.id == id &&
           !r.s.cancels);
    r.d.act(Action::Primary);
    assert(!r.s.last.look.asleep && r.s.last.look.face == Face::Curious &&
           r.s.last.look.motion == Motion::Float);
  }
  {
    Rig r;
    r.d.text("teste");
    r.d.complete(r.s.id, response);
    assert(r.s.last.look.motion == Motion::Bounce);
    r.s.time = 1400;
    r.d.tick();
    assert(r.s.last.look.motion == Motion::Still);
    r.d.text("detalhe");
    r.d.complete(r.s.id, response);
    assert(r.s.last.look.motion == Motion::Still);
    r.s.link = false;
    r.d.tick();
    assert(r.s.last.look.face == Face::Closed);
  }
  {
    Sim s;
    s.preferences = catalog[3];
    s.preferences.reduced = true;
    s.preferences.textOnly = true;
    s.fixture = true;
    Device d(s.hardware());
    d.tick();
    d.tick();
    d.complete(s.id, hello);
    d.text("texto");
    assert(s.last.look.motion == Motion::Still);
    d.complete(s.id, response);
    assert(!s.playing && s.last.look.motion == Motion::Still);
    s.time = 180000;
    d.tick();
    assert(!s.last.look.asleep);
    auto p = catalog[1];
    p.frequency = 0;
    assert(!idleLook(p, 180000, false).asleep);
  }
  {
    Sim s;
    Device d(s.hardware());
    for (unsigned i = 4; i < 12; i++) {
      s.preferences = catalog[i];
      d.reset();
      assert(static_cast<unsigned>(d.view().personality.mascot) == i);
    }
    s.preferences.mascot = Mascot::Count;
    d.reset();
    assert(d.view().personality.mascot == Mascot::Tamu);
  }
  {
    StaticJsonDocument<512> json;
    assert(!deserializeJson(json, lab::capabilities()));
    assert(json["profile"] == "LCDWIKI ES3C28P" && json["lcd"] == "ILI9341V");
    assert(json["touch"] == "FT6336G" && json["pcbRevision"].isNull());
    assert(json["upload"] == false && json["verifiedOnBoard"] == false);
    assert(json["width"] == 320 && json["height"] == 240);
    assert(json["audio"] == false && json["wifi"] == "passive");
  }
  {
    static_assert(lab::cs == 10 && lab::dc == 46 && lab::light == 45);
    static_assert(lab::clockPin == 12 && lab::mosi == 11 && lab::miso == 13);
    static_assert(lab::touchAddress == 0x38 && lab::sda == 16 && lab::scl == 15);
    static_assert(lab::interruptPin == 17 && lab::touchReset == 18);
    for (const auto &subject : lab::subjects)
      assert(catalog[unsigned(subject.id)].art == Art::Cartoon);
  }
  {
    lab::Point p;
    assert(lab::landscape({0, 0}, 1, p) && p.x == 0 && p.y == 239);
    assert(lab::landscape({239, 319}, 1, p) && p.x == 319 && p.y == 0);
    assert(lab::landscape({0, 319}, 3, p) && p.x == 0 && p.y == 0);
    assert(lab::landscape({239, 0}, 3, p) && p.x == 319 && p.y == 239);
    assert(!lab::landscape({240, 0}, 1, p) && !lab::landscape({0, 320}, 3, p));
    assert(!lab::landscape({-1, 1}, 1, p) && !lab::landscape({0, 0}, 0, p));
    assert(lab::back({104,178}) && !lab::back({216,226}));
    for (auto q : lab::targets)
      assert(lab::near(q,q) && !lab::back(q));
  }
  {
    lab::Contacts c;
    uint8_t data[] = {2, 0x80, 217, 0, 22, 0, 0, 0, 22, 0x11, 41, 0, 0};
    assert(c.decode(data, sizeof(data), 1) && c.count == 2);
    assert(lab::near(c.screen[0], lab::targets[0]));
    assert(lab::near(c.screen[1], lab::targets[2]));
    assert(!c.decode(data, 12, 1) && !c.count);
    data[1] = 0x40;
    assert(c.decode(data, sizeof(data), 1) && c.count == 1);
    data[0] = 3;
    assert(!c.decode(data, sizeof(data), 1) && !c.count);
  }
  std::cout << "24 cenarios nativos OK. Device=" << sizeof(Device)
            << " bytes, frame=" << sizeof(Frame) << " bytes\n";
}
