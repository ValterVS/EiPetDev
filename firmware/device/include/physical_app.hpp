#pragma once
#include <Arduino.h>
#include <Adafruit_ILI9341.h>
#include <Preferences.h>
#include <WiFi.h>
#include <Wire.h>
#include <esp_wifi.h>
#include <atomic>
#include <sys/time.h>
#include "es3c28p.hpp"
#include "physical_art.hpp"
#include "physical_rest.hpp"

namespace pet::physical {
namespace pins = pet::lab;
Adafruit_ILI9341 screen(&SPI, pins::dc, pins::cs, -1);
Art art;
VoiceHardware voice;
int16_t *voicePcm = nullptr;
size_t voiceFrames = 0, playOffset = 0;
uint32_t voiceStarted = 0, voiceProgress = 0, playTail = 0;
bool recording = false, playing = false, profileTextOnly = false, voiceReady = false;
unsigned volume = 1;
Preferences nvs;
enum class View { Home, Settings, Networks, Edit };
enum class Field { Password, Host, Token };
View view = View::Home;
Field field = Field::Password;
Keyboard keyboard;
Mood mood = Mood::Offline;
Retry wifiRetry, serviceRetry;
struct Network { char ssid[33]{}, password[64]{}; };
Network network{}, candidate{};
struct Backend { char host[129]{}, token[97]{}; } backend;
char handle[37]{}, activeId[37]{}, name[48]{}, reply[481]{};
int32_t networks = 0, offset = 0;
bool ready = false, connecting = false, joining = false, scanning = false;
bool approved = false, editError = false, muted = false, overrideMascot = false;
bool pending = false, cancelled = false, cancellation = false, dirty = true, pushed = false;
bool storage = false, touchReady = false, knownOnline = false, paidProvider = false;
uint32_t joinedAt = 0, scanAt = 0, frameAt = 0, lastPoll = 0, stateAt = 0;
uint32_t profileAt = 0, frames = 0, maxFrameUs = 0, maxTouchUs = 0, minNetHeap = UINT32_MAX;
uint32_t minRestStack = UINT32_MAX, restJobs = 0, minTurnStack = UINT32_MAX, restTurns = 0;
std::atomic<unsigned> wifiReason{0};
std::atomic<bool> wifiAssociated{false};
unsigned mascot = 0, scene = 0, intensity = 2, frequency = 2, bond = 0;
QueueHandle_t results = nullptr;
const char *notice = "";
constexpr auto background = rgb(24, 24, 47), buttonColor = rgb(52, 56, 94);

void go(View value) { view = value; dirty = true; }
void state(Mood value, uint32_t now) { mood = value; stateAt = now; dirty = true; }
void eraseNetwork(Network &value) {
  volatile char *p = reinterpret_cast<volatile char *>(&value);
  for (size_t i = 0; i < sizeof(value); ++i) p[i] = 0;
}
void work(void *data) {
  auto *job = static_cast<Job *>(data);
  Result result = request(*job);
  if (job->pcm) clearAudio(job->pcm, pcmCapacity);
  volatile char *p = job->token;
  for (size_t i = 0; i < sizeof(job->token); ++i) p[i] = 0;
  delete job;
  // Na porta ESP-IDF o high-water mark é informado em bytes.
  result.stackFreeBytes = uxTaskGetStackHighWaterMark(nullptr);
  xQueueSend(results, &result, portMAX_DELAY);
  vTaskDelete(nullptr);
}
bool dispatch(Request type, int16_t *pcm = nullptr, size_t bytes = 0) {
  if (!results || !physicalCa[0] || !backend.host[0] || !backend.token[0] ||
      time(nullptr) < 1704067200 || WiFi.status() != WL_CONNECTED) return false;
  auto *job = new (std::nothrow) Job{};
  if (!job) return false;
  job->kind = type;
  job->pcm = pcm;
  job->bytes = bytes;
  job->speak = VoiceHardware::speakerEnabled() && !muted && volume && !profileTextOnly;
  strlcpy(job->host, backend.host, sizeof(job->host));
  strlcpy(job->token, backend.token, sizeof(job->token));
  strlcpy(job->id, activeId, sizeof(job->id));
  strlcpy(job->handle, handle, sizeof(job->handle));
  // O handshake mbedTLS com a CA instalada excede a pilha de 12 KiB.
  if (xTaskCreate(work, "device-rest", 24576, job, 1, nullptr) != pdPASS) {
    delete job;
    return false;
  }
  if (type != Request::Cancel) pending = true;
  return true;
}
void applyProfile(const char *json) {
  StaticJsonDocument<2048> d;
  if (deserializeJson(d, json)) return;
  bond = d["bond"] | 0u;
  auto p = d["preferences"];
  profileTextOnly = !strcmp(p["voice"] | "", "text");
  if (p.isNull() || (p["version"] | 0) != 1) return;
  if (!overrideMascot) for (unsigned i = 0; i < 4; ++i)
    if (!strcmp(p["mascot"] | "", ids[i])) mascot = i;
  const char *scenes[] = {"studio", "valley", "lagoon", "orbit"};
  for (unsigned i = 0; i < 4; ++i) if (!strcmp(p["scene"] | "", scenes[i])) scene = i;
  intensity = p["intensity"].is<unsigned>() ? std::min(3u, p["intensity"].as<unsigned>()) : 2;
  frequency = p["frequency"].is<unsigned>() ? std::min(3u, p["frequency"].as<unsigned>()) : 2;
  strlcpy(name, p["name"] | "", sizeof(name));
}
void service(uint32_t now) {
  if (scanning || connecting || pending || cancellation)
    minNetHeap = std::min(minNetHeap, ESP.getFreeHeap());
  Result result{};
  if (results && xQueueReceive(results, &result, 0) == pdTRUE) {
    minRestStack = std::min(minRestStack, result.stackFreeBytes);
    ++restJobs;
    if (result.kind == Request::Turn || result.kind == Request::Voice) {
      minTurnStack = std::min(minTurnStack, result.stackFreeBytes);
      ++restTurns;
    }
    if (result.kind == Request::Cancel) {
      cancellation = false;
      notice = result.ok ? "Cancelamento solicitado" : "Cancelamento local";
    } else {
      pending = false;
      if (result.kind == Request::Hello) {
        ready = result.ok && WiFi.status() == WL_CONNECTED;
        voiceReady = ready && result.voiceReady;
        paidProvider = ready && result.paid;
        if (ready) {
          notice = "";  // Não exibir aviso anterior depois de reconectar.
          serviceRetry.reset(now);
          profileAt = now;
          state(Mood::Idle, now);
        } else serviceRetry.failed(now);
      } else if (result.kind == Request::Profile) {
        if (result.ok) {
          applyProfile(result.profile);
          if (storage && (!nvs.isKey("profile") ||
              nvs.getString("profile") != result.profile))
            nvs.putString("profile", result.profile);
        } else { ready = false; serviceRetry.failed(now); state(Mood::Offline, now); }
      } else if (result.kind == Request::Speech) {
        if (result.ok && !cancelled && !muted && volume && !profileTextOnly && voice.start(true)) {
          voicePcm = result.pcm;
          result.pcm = nullptr;
          voiceFrames = result.bytes / 2;
          playOffset = 0;
          playTail = 0;
          voiceProgress = now;
          playing = true;
          state(Mood::Reply, now);
        } else if (!cancelled) {
          notice = "Resposta em texto; voz indisponivel";
          state(Mood::Reply, now);
        }
        clearAudio(result.pcm, result.bytes);
      } else if (!cancelled) {
        if (result.ok) {
          notice = "";
          strlcpy(handle, result.handle, sizeof(handle));
          strlcpy(reply, result.speech, sizeof(reply));
          state(result.celebrate ? Mood::Celebrate : Mood::Reply, now);
          profileAt = now + 2000;
          if (result.kind == Request::Voice && VoiceHardware::speakerEnabled() && !muted &&
              volume && !profileTextOnly &&
              dispatch(Request::Speech)) state(Mood::Think, now);
        } else if (result.pilotLimit) {
          notice = "Limite do piloto pago atingido";
          state(Mood::Error, now);
        } else if (result.conversationGone) {
          // O serviço responde; só o cursor expirou. O usuário decide gravar de novo.
          handle[0] = 0;
          notice = "Conversa encerrada. Envie de novo";
          state(Mood::Error, now);
        } else {
          ready = false;
          // Resultado desconhecido: nunca repetir esse POST.
          notice = "Envio falhou ou expirou";
          state(Mood::Error, now);
          serviceRetry.failed(now);
        }
      }
    }
    dirty = true;
  }
  if (recording || playing || pending || cancellation || WiFi.status() != WL_CONNECTED) return;
  if (!ready && serviceRetry.due(now) && !dispatch(Request::Hello)) serviceRetry.failed(now);
  if (ready && static_cast<int32_t>(now - profileAt) >= 0 && dispatch(Request::Profile))
    profileAt = now + 30000;
}
void discardVoice() {
  voice.stop();
  clearAudio(voicePcm, recording ? pcmCapacity : voiceFrames * 2);
  voicePcm = nullptr;
  recording = playing = false;
}
void finishVoice(uint32_t now) {
  voice.stop();
  // Somente medidas; nenhuma amostra ou transcrição vai para a serial.
  Serial.printf("captura: audio_ms=%u relogio_ms=%lu heap=%u psram_free=%u\n",
      unsigned(voiceFrames / 16), static_cast<unsigned long>(now - voiceStarted),
      ESP.getFreeHeap(), ESP.getFreePsram());
  uuid(activeId);
  cancelled = false;
  reply[0] = 0;
  if (ready && voiceFrames >= 1600 && dispatch(Request::Voice, voicePcm, voiceFrames * 2)) {
    voicePcm = nullptr; // A tarefa REST passa a ser dona do buffer.
    recording = false;
    state(Mood::Think, now);
  } else {
    discardVoice();
    notice = "Gravacao curta ou backend indisponivel";
    state(Mood::Error, now);
  }
}
void tickVoice(uint32_t now) {
  if (recording) {
    for (int batch = 0; batch < 8 && voiceFrames < pcmCapacity / 2; ++batch) {
      const auto read = voice.capture(voicePcm + voiceFrames, pcmCapacity / 2 - voiceFrames);
      if (!read) break;
      voiceFrames += read;
      voiceProgress = now;
    }
    if (now - voiceStarted >= 30000 || voiceFrames == pcmCapacity / 2) finishVoice(now);
    else if (now - voiceProgress >= 750) {
      discardVoice(); notice = "Sem dados do microfone"; state(Mood::Error, now);
    }
  } else if (playing) {
    for (int batch = 0; batch < 8 && playOffset < voiceFrames; ++batch) {
      const auto written = voice.play(voicePcm + playOffset, voiceFrames - playOffset, volume);
      if (!written) break;
      playOffset += written;
      voiceProgress = now;
    }
    if (playOffset == voiceFrames && !playTail) playTail = now + 150;
    if ((playTail && static_cast<int32_t>(now - playTail) >= 0) || now - voiceProgress >= 750) {
      discardVoice();
      state(Mood::Reply, now);
    }
  }
}
void startWifi(const Network &selected, uint32_t now) {
  WiFi.mode(WIFI_STA);
  wifiReason.store(0);
  wifiAssociated.store(false);
  WiFi.begin(selected.ssid, selected.password);
  joinedAt = now;
  connecting = true;
  ready = false;
  notice = "Conectando";
  dirty = true;
}
const char *wifiFailure(wl_status_t status, unsigned reason, bool associated) {
  if (reason == WIFI_REASON_AUTH_FAIL || reason == WIFI_REASON_4WAY_HANDSHAKE_TIMEOUT ||
      reason == WIFI_REASON_HANDSHAKE_TIMEOUT || status == WL_CONNECT_FAILED)
    return "Autenticacao falhou: confira a senha";
  if (reason == WIFI_REASON_NO_AP_FOUND) return "Rede 2.4 GHz nao encontrada";
  if (associated) return "Wi-Fi associou, sem endereco IP";
  return "Tempo de Wi-Fi esgotado";
}
void radio(uint32_t now) {
  if (scanning) {
    const auto found = WiFi.scanComplete();
    if (found != WIFI_SCAN_RUNNING || now - scanAt >= 12000) {
      scanning = false;
      networks = found > 0 ? found : 0;
      if (!networks) { WiFi.scanDelete(); notice = "Sem redes ou tempo esgotado"; }
      dirty = true;
    }
    return;
  }
  auto status = WiFi.status();
  if (connecting && status == WL_CONNECTED &&
      WiFi.SSID() == (joining ? candidate.ssid : network.ssid)) {
    connecting = false;
    wifiRetry.reset(now);
    serviceRetry.reset(now);
    if (joining) {
      eraseNetwork(network);
      network = candidate;
      eraseNetwork(candidate);
      joining = false;
      notice = storage && nvs.putBytes("wifi", &network, sizeof(network)) == sizeof(network)
          ? "Wi-Fi conectado" : "Wi-Fi conectado sem salvar";
    } else notice = "Wi-Fi conectado";
    Serial.printf("WiFi conectado: heap=%u psram_free=%u\n",
        ESP.getFreeHeap(), ESP.getFreePsram());
    dirty = true;
  } else if (connecting && (status == WL_CONNECT_FAILED || now - joinedAt >= 15000)) {
    connecting = false;
    const auto reason = wifiReason.load();
    const bool associated = wifiAssociated.load();
    Serial.printf("WiFi falhou: status=%u motivo=%u associado=%u\n",
        unsigned(status), reason, unsigned(associated));
    WiFi.disconnect();
    eraseNetwork(candidate);
    joining = false;
    wifiRetry.failed(now);
    notice = wifiFailure(status, reason, associated);
    dirty = true;
  } else if (!connecting && status != WL_CONNECTED && network.ssid[0] && wifiRetry.due(now)) {
    startWifi(network, now);
  }
  const bool online = status == WL_CONNECTED;
  if (online != knownOnline) {
    knownOnline = online;
    if (!online) { ready = false; state(Mood::Offline, now); }
    dirty = true;
  }
}
void scan(uint32_t now) {
  if (scanning || connecting) return;
  WiFi.mode(WIFI_STA);
  WiFi.scanDelete();
  auto result = WiFi.scanNetworks(true, false, true, 250);
  scanning = result == WIFI_SCAN_RUNNING;
  networks = result > 0 ? result : 0;
  scanAt = now;
  offset = 0;
  notice = scanning ? "Buscando redes" : "Redes locais";
  go(View::Networks);
}
void edit(Field what) {
  field = what;
  keyboard.clear();
  keyboard.limit = field == Field::Password ? 63 : field == Field::Token ? 96 : 120;
  keyboard.page = Page::Lower;
  editError = false;
  go(View::Edit);
}
bool validToken(const char *token) {
  if (strlen(token) < 32) return false;
  for (; *token; ++token)
    if (!isalnum(static_cast<unsigned char>(*token)) && *token != '_' && *token != '-') return false;
  return true;
}
void accept(uint32_t now) {
  if (field == Field::Password) {
    if (!validPassword(keyboard.length)) { editError = true; return; }
    strlcpy(candidate.password, keyboard.value, sizeof(candidate.password));
    joining = true;
    startWifi(candidate, now);
  } else {
    if (pending || cancellation || (field == Field::Host ? !goodHost(keyboard.value) :
        !validToken(keyboard.value))) { editError = true; return; }
    if (field == Field::Host) strlcpy(backend.host, keyboard.value, sizeof(backend.host));
    else strlcpy(backend.token, keyboard.value, sizeof(backend.token));
    if (storage) nvs.putBytes("backend", &backend, sizeof(backend));
    handle[0] = 0;
    ready = false;
    serviceRetry.reset(now);
  }
  keyboard.clear();
  go(View::Settings);
}
void tap(int x, int y, uint32_t now) {
  dirty = true;
  if (view == View::Edit) {
    if (y >= 56 && y < 200) keyboard.key((y - 56) / 36, x / 32);
    else if (y >= 200) {
      if (x < 80) keyboard.next();
      else if (x < 160) keyboard.erase();
      else if (x < 240) accept(now);
      else { keyboard.clear(); eraseNetwork(candidate); go(View::Settings); }
    }
    return;
  }
  if (view == View::Networks) {
    if (y >= 204) {
      if (x < 106) offset = std::max(0, offset - 4);
      else if (x < 212) { if (offset + 4 < networks) offset += 4; }
      else go(View::Settings);
    } else if (y >= 36 && y < 196 && !connecting) {
      const int i = offset + (y - 36) / 40;
      if (i < networks) {
        eraseNetwork(candidate);
        strlcpy(candidate.ssid, WiFi.SSID(i).c_str(), sizeof(candidate.ssid));
        if (candidate.ssid[0]) edit(Field::Password);
      }
    }
    return;
  }
  if (view == View::Settings) {
    if (y >= 200) { go(View::Home); return; }
    if (y < 39) return;
    switch ((y - 39) / 31) {
      case 0: scan(now); break;
      case 1:
        if (pending || cancellation) break;
        connecting = joining = ready = false;
        WiFi.disconnect(true, false);
        eraseNetwork(network); eraseNetwork(candidate);
        if (storage) nvs.remove("wifi");
        handle[0] = 0; notice = "Rede esquecida"; state(Mood::Offline, now);
        break;
      case 2: edit(Field::Host); break;
      case 3: edit(Field::Token); break;
      case 4:
        overrideMascot = false;
        if (storage) nvs.putBool("petLocal", false);
        profileAt = now;
        break;
    }
    return;
  }
  if (y < 202) return;
  switch (x / 54) {
    case 0:
      if (pending || cancellation) break;
      if (VoiceHardware::enabled()) {
        if (recording) { finishVoice(now); break; }
        if (playing) { discardVoice(); state(Mood::Idle, now); break; }
        if (!ready || !voiceReady) {
          notice = "Gateway de voz indisponivel";
          state(ready ? Mood::Error : Mood::Offline, now);
          break;
        }
        voicePcm = static_cast<int16_t *>(heap_caps_malloc(pcmCapacity, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT));
        if (!voicePcm || !voice.start(false)) {
          clearAudio(voicePcm, pcmCapacity);
          voicePcm = nullptr;
          notice = "Microfone indisponivel";
          state(Mood::Error, now);
          break;
        }
        notice = "";
        voiceFrames = 0;
        recording = true;
        voiceStarted = voiceProgress = now;
        state(Mood::Listen, now);
        break;
      }
      if (mood != Mood::Listen) { state(Mood::Listen, now); break; }
      uuid(activeId);
      cancelled = false;
      reply[0] = 0;
      if (ready && dispatch(Request::Turn)) state(Mood::Think, now);
      else { notice = "Backend indisponivel"; state(Mood::Offline, now); }
      break;
    case 1:
      mascot = (mascot + 1) % 4;
      overrideMascot = true;
      if (storage) { nvs.putUChar("pet", mascot); nvs.putBool("petLocal", true); }
      break;
    case 2: go(View::Settings); break;
    case 3:
      if (VoiceHardware::enabled()) {
        volume = (volume + 1) % 4;
        muted = volume == 0;
        if (muted && playing) { discardVoice(); state(Mood::Reply, now); }
      } else muted = !muted;
      if (storage) nvs.putBool("muted", muted);
      break;
    case 4:
      notice = WiFi.status() != WL_CONNECTED ? "Wi-Fi offline" : ready ? "HTTPS pronto" :
          !physicalCa[0] ? "HTTPS bloqueado: sem CA" : time(nullptr) < 1704067200 ?
          "HTTPS bloqueado: sem relogio" : "HTTPS indisponivel";
      break;
    case 5:
      if (recording || playing) discardVoice();
      if (pending && mood == Mood::Think) {
        cancelled = true;
        cancellation = dispatch(Request::Cancel);
        notice = "Envio descartado na tela";
      }
      state(ready ? Mood::Idle : Mood::Offline, now);
      break;
  }
}
void touch(uint32_t now) {
  if (!touchReady || now - lastPoll < 20) return;
  lastPoll = now;
  const auto start = micros();
  uint8_t data[13];
  Wire.beginTransmission(pins::touchAddress);
  Wire.write(0x02);
  if (Wire.endTransmission(false) != 0 ||
      Wire.requestFrom(pins::touchAddress, sizeof(data), true) != sizeof(data)) return;
  for (auto &b : data) b = Wire.read();
  pins::Contacts contacts;
  if (!contacts.decode(data, sizeof(data), 1)) return;
  if (contacts.count == 1 && !pushed) tap(contacts.screen[0].x, contacts.screen[0].y, now);
  pushed = contacts.count > 0;
  maxTouchUs = std::max(maxTouchUs, static_cast<uint32_t>(micros() - start));
}
void label(int x, int y, const char *text, unsigned size = 1) {
  screen.setCursor(x, y); screen.setTextSize(size); screen.setTextColor(cream);
  screen.print(text);
}
void button(int x, int y, int w, int h, const char *text) {
  screen.fillRoundRect(x + 1, y + 1, w - 2, h - 2, 5, buttonColor);
  label(x + 5, y + (h - 8) / 2, text);
}
void draw(uint32_t now) {
  if (dirty) {
    dirty = false;
    screen.fillScreen(background);
    if (view == View::Home) {
      label(8, 5, names[mascot], 2);
      label(136, 5, name);
      const char *levels[] = {"Mudo", "Vol 1", "Vol 2", "Vol 3"};
      const char *first = VoiceHardware::enabled() ? recording ? "Parar" : playing ? "Parar" :
          "Gravar" : mood == Mood::Listen ? "Enviar" : "Teste";
      const char *actions[] = {first, "Mascote", "Ajustes",
                              VoiceHardware::enabled() && !VoiceHardware::speakerEnabled() ? "Sem som" :
                              VoiceHardware::enabled() ? muted ? "Mudo" : levels[volume] :
                              muted ? "Mudo" : "Texto", "Rede", "Cancelar"};
      for (int i = 0; i < 6; ++i) button(i * 54, 202, i == 5 ? 50 : 54, 37, actions[i]);
      screen.setCursor(8, 173); screen.setTextSize(1); screen.setTextColor(cream);
      screen.printf("Vinculo %u | %s\n", bond, ready ? paidProvider ? "OpenAI PAGO" : "HTTPS" : "Offline");
      if (recording) screen.print("Gravando. Parar envia; Cancelar descarta.");
      else if (mood == Mood::Listen) screen.print("Mensagem de teste: cuidar de uma planta.");
      else if (mood == Mood::Think) screen.print("Processando...");
      else if (reply[0] && (mood == Mood::Reply || mood == Mood::Celebrate)) {
        screen.write(reinterpret_cast<const uint8_t *>(reply), std::min(strlen(reply), size_t(100)));
      } else screen.print(notice);
    } else if (view == View::Settings) {
      label(8, 7, "Ajustes", 2); label(8, 26, notice);
      const char *actions[] = {"Buscar Wi-Fi", "Esquecer a rede", "Endereco do backend",
                              "Credencial do dispositivo", "Usar mascote do painel"};
      for (int i = 0; i < 5; ++i) button(3, 39 + i * 31, 314, 29, actions[i]);
      button(3, 204, 314, 34, "Voltar");
    } else if (view == View::Networks) {
      label(8, 8, scanning ? "Buscando..." : "Escolha a rede", 2);
      for (int row = 0; row < 4 && offset + row < networks; ++row)
        button(4, 36 + row * 40, 312, 38, WiFi.SSID(offset + row).c_str());
      button(0, 204, 106, 35, "Anterior"); button(106, 204, 106, 35, "Proxima");
      button(212, 204, 108, 35, "Voltar");
    } else {
      label(8, 7, field == Field::Password ? "Senha Wi-Fi" : field == Field::Host ?
          "Host HTTPS" : "Token do dispositivo", 2);
      if (field == Field::Host) label(8, 28, keyboard.value);
      else for (size_t i = 0; i < std::min(keyboard.length, size_t(50)); ++i) label(8 + 6 * i, 28, "*");
      if (editError) label(8, 43, "Valor invalido ou operacao em andamento");
      const char *layout = keys[static_cast<unsigned>(keyboard.page)];
      for (size_t i = 0; i < strlen(layout); ++i) {
        char keyName[] = {layout[i], 0};
        button((i % 10) * 32, 56 + (i / 10) * 36, 32, 36, layout[i] == ' ' ? "ESP" : keyName);
      }
      const char *actions[] = {"ABC/#+", "Apagar", "OK", "Voltar"};
      for (int i = 0; i < 4; ++i) button(i * 80, 200, 80, 40, actions[i]);
    }
  }
  if (view != View::Home || !art.pixels || now - frameAt < 78) return;
  frameAt = now;
  const auto start = micros();
  auto current = mood;
  if (current == Mood::Idle && frequency && now - stateAt > 180000) current = Mood::Rest;
  render(art, mascot, scene, current, pose(now, current, intensity), now);
  screen.drawRGBBitmap(56, 23, art.pixels, artWidth, artHeight);
  ++frames;
  maxFrameUs = std::max(maxFrameUs, static_cast<uint32_t>(micros() - start));
}
void console() {
  static char line[36];
  static unsigned n = 0;
  while (Serial.available()) {
    const auto c = Serial.read();
    if (c != '\r' && c != '\n') { if (n < sizeof(line) - 1) line[n++] = c; continue; }
    line[n] = 0;
    if (!strcmp(line, "metrics")) {
      Serial.printf("uptime_ms=%lu frames=%lu heap=%u psram_free=%u art_bytes=%u max_frame_us=%lu max_touch_us=%lu wifi=%u net_min_heap=",
          millis(), static_cast<unsigned long>(frames), ESP.getFreeHeap(), ESP.getFreePsram(),
          unsigned(art.pixels ? artWidth * artHeight * 2 : 0), static_cast<unsigned long>(maxFrameUs),
          static_cast<unsigned long>(maxTouchUs), WiFi.status() == WL_CONNECTED);
      if (minNetHeap == UINT32_MAX) Serial.println("n/a");
      else Serial.println(minNetHeap);
      if (restJobs) Serial.printf("rest_jobs=%lu rest_stack_min_bytes=%lu\n",
          static_cast<unsigned long>(restJobs), static_cast<unsigned long>(minRestStack));
      if (restTurns) Serial.printf("rest_turns=%lu rest_turn_stack_min_bytes=%lu\n",
          static_cast<unsigned long>(restTurns), static_cast<unsigned long>(minTurnStack));
    } else if (!strncmp(line, "clock ", 6)) {
      char *end = nullptr;
      const auto epoch = strtoull(line + 6, &end, 10);
      if (!*end && epoch >= 1704067200ULL && epoch <= 2147483647ULL) {
        timeval now{static_cast<time_t>(epoch), 0};
        settimeofday(&now, nullptr);
        serviceRetry.reset(millis());
        Serial.println("Relogio UTC configurado");
      }
    }
    n = 0;
  }
}
} // namespace pet::physical

void setup() {
  using namespace pet::physical;
  Serial.begin(115200);
  SPI.begin(pins::clockPin, pins::miso, pins::mosi, pins::cs);
  screen.begin(8000000);
  screen.invertDisplay(true);
  screen.setRotation(1);
  ledcSetup(0, 5000, 8);
  ledcAttachPin(pins::light, 0);
  ledcWrite(0, 96);
  voice.holdAmplifierOff();
  touchReady = Wire.begin(pins::sda, pins::scl, 100000);
  Wire.setTimeOut(10);
  storage = nvs.begin("eipet-physical");
  if (storage) {
    if (nvs.isKey("wifi") && nvs.getBytesLength("wifi") == sizeof(network))
      nvs.getBytes("wifi", &network, sizeof(network));
    if (nvs.isKey("backend") && nvs.getBytesLength("backend") == sizeof(backend))
      nvs.getBytes("backend", &backend, sizeof(backend));
    network.ssid[32] = network.password[63] = backend.host[128] = backend.token[96] = 0;
    overrideMascot = nvs.getBool("petLocal");
    mascot = nvs.getUChar("pet", 0) % 4;
    muted = nvs.getBool("muted");
    if (nvs.isKey("profile")) applyProfile(nvs.getString("profile").c_str());
  }
  const bool buffer = art.begin();
  results = xQueueCreate(3, sizeof(Result));
  WiFi.persistent(false);
  WiFi.setAutoReconnect(false);
  WiFi.onEvent([](arduino_event_id_t event, arduino_event_info_t info) {
    if (event == ARDUINO_EVENT_WIFI_STA_CONNECTED) wifiAssociated.store(true);
    if (event == ARDUINO_EVENT_WIFI_STA_DISCONNECTED) {
      if (info.wifi_sta_disconnected.reason != WIFI_REASON_ASSOC_LEAVE)
        wifiReason.store(info.wifi_sta_disconnected.reason);
      wifiAssociated.store(false);
    }
  });
  const auto now = millis();
  wifiRetry.reset(now);
  serviceRetry.reset(now);
  if (!buffer) notice = "PSRAM indisponivel";
  Serial.printf("ES3C28P physical | LCD 320x240 | FT6336G=%u | CA=%u\n", touchReady, !!physicalCa[0]);
}
void loop() {
  using namespace pet::physical;
  const auto now = millis();
  console();
  radio(now);
  touch(now);
  tickVoice(now);
  service(now);
  if (!playing && (mood == Mood::Reply || mood == Mood::Celebrate || mood == Mood::Error) &&
      now - stateAt > 8000) state(ready ? Mood::Idle : Mood::Offline, now);
  draw(now);
  delay(5);
}
