#pragma once
#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <esp_system.h>
#include <ctime>
#include <memory>
#include <new>
#include "physical_audio.hpp"

#if __has_include("physical_ca.local.hpp")
#include "physical_ca.local.hpp"
#else
inline constexpr char physicalCa[] = "";
#endif

namespace pet::physical {
enum class Request : uint8_t { Hello, Profile, Turn, Cancel, Voice, Speech };
struct Job {
  Request kind;
  char host[129], token[97], id[37], handle[37];
  int16_t *pcm = nullptr;
  size_t bytes = 0;
  bool speak = false;
};
// Capacidades em bytes UTF-8 para os limites do contrato (900, 300 e 180 caracteres).
struct ReplyText { char speech[3601]{}, summary[1201]{}, caution[721]{}; };
inline void clearReplyText(ReplyText *&text) {
  clearAudio(text, sizeof(ReplyText));
  text = nullptr;
}
struct Result {
  Request kind;
  uint32_t stackFreeBytes = 0;
  bool ok = false;
  char handle[37]{}, profile[1024]{};
  ReplyText *text = nullptr;  // PSRAM; quem recebe o resultado libera.
  bool celebrate = false;
  bool voiceReady = false;
  bool conversationGone = false;
  bool paid = false, pilotLimit = false, tooLong = false;
  int16_t *pcm = nullptr;
  size_t bytes = 0;
};
inline bool goodHost(const char *s) {
  if (!*s || strlen(s) > 120) return false;
  for (; *s; ++s)
    if (!(isalnum(static_cast<unsigned char>(*s)) || *s == '-' || *s == '.')) return false;
  return true;
}
inline bool uuidValid(const char *s) {
  if (!s || strlen(s) != 36) return false;
  for (int i = 0; i < 36; ++i) {
    if ((i == 8 || i == 13 || i == 18 || i == 23) ? s[i] != '-' :
        !((s[i] >= '0' && s[i] <= '9') || (s[i] >= 'a' && s[i] <= 'f'))) return false;
  }
  return true;
}
inline void uuid(char (&out)[37]) {
  uint8_t b[16];
  esp_fill_random(b, sizeof(b));
  b[6] = (b[6] & 15) | 64;
  b[8] = (b[8] & 63) | 128;
  char *p = out;
  for (int i = 0; i < 16; ++i) {
    if (i == 4 || i == 6 || i == 8 || i == 10) *p++ = '-';
    snprintf(p, 3, "%02x", unsigned(b[i]));
    p += 2;
  }
}
class ResponseBuffer : public Stream {
 public:
  char body[8193]{};
  size_t size = 0;
  bool overflow = false;
  size_t write(uint8_t b) override { return write(&b, 1); }
  size_t write(const uint8_t *data, size_t n) override {
    if (n > sizeof(body) - 1 - size) { overflow = true; return 0; }
    memcpy(body + size, data, n);
    size += n;
    return n;
  }
  int available() override { return 0; }
  int read() override { return -1; }
  int peek() override { return -1; }
  void flush() override {}
};

class SpeechBuffer : public Stream {
 public:
  uint8_t *data;
  size_t capacity, length = 0;
  bool overflow = false;
  SpeechBuffer(uint8_t *buffer, size_t limit) : data(buffer), capacity(limit) {}
  size_t write(uint8_t b) override { return write(&b, 1); }
  size_t write(const uint8_t *p, size_t count) override {
    if (count > capacity - length) { overflow = true; return 0; }
    memcpy(data + length, p, count);
    length += count;
    return count;
  }
  int available() override { return 0; }
  int read() override { return -1; }
  int peek() override { return -1; }
  void flush() override {}
};

inline bool knownProvider(const char *name) {
  return !strcmp(name, "simulated") || !strcmp(name, "openai");
}

inline Result request(const Job &job) {
  Result result{job.kind};
  if (!physicalCa[0] || time(nullptr) < 1704067200 || !goodHost(job.host) ||
      strlen(job.token) < 32) return result;
  WiFiClientSecure tls;
  tls.setCACert(physicalCa);
  tls.setHandshakeTimeout(5);
  HTTPClient http;
  http.setConnectTimeout(3500);
  http.setTimeout(job.kind == Request::Voice ? 60000 : job.kind == Request::Speech ? 25000 : 8500);
  http.setFollowRedirects(HTTPC_DISABLE_FOLLOW_REDIRECTS);
  const String root = String("https://") + job.host + ":8443/api/device/v1";
  const String suffix = job.kind == Request::Hello ? "/hello" :
      job.kind == Request::Profile ? "/profile" : job.kind == Request::Turn ?
      "/turns" : job.kind == Request::Voice ? "/voice" : job.kind == Request::Speech ?
      String("/speech/") + job.id : String("/operations/") + job.id;
  if (!http.begin(tls, root + suffix)) return result;
  http.addHeader("Authorization", String("Bearer ") + job.token);
  const char *responseHeaders[] = {"Content-Type", "EiPet-Voice"};
  if (job.kind == Request::Speech || job.kind == Request::Hello)
    http.collectHeaders(responseHeaders, 2);
  int status;
  if (job.kind == Request::Turn) {
    StaticJsonDocument<256> input;
    input["text"] = "Mensagem de teste: uma ideia para cuidar de uma planta.";
    input["source"] = "text";
    if (job.handle[0]) input["handle"] = job.handle;
    String payload;
    serializeJson(input, payload);
    http.addHeader("Content-Type", "application/json");
    http.addHeader("Idempotency-Key", job.id);
    status = http.POST(payload);
  } else if (job.kind == Request::Voice) {
    if (!job.pcm || job.bytes < 3200 || job.bytes > pcmCapacity || job.bytes % 2) return result;
    http.addHeader("Idempotency-Key", job.id);
    http.addHeader("Content-Type", "application/octet-stream");
    if (job.handle[0]) http.addHeader("Conversation-Handle", job.handle);
    if (job.speak) http.addHeader("EiPet-Speech", "1");
    status = http.POST(reinterpret_cast<uint8_t *>(job.pcm), job.bytes);
  } else if (job.kind == Request::Cancel) {
    status = http.sendRequest("DELETE");
  } else {
    status = http.GET();
  }
  if (job.kind == Request::Cancel) { result.ok = status == 204; return result; }
  if (job.kind == Request::Speech) {
    const int size = http.getSize();
    if (status != 200 || size < 3200 || size > int(speechCapacity) || size % 2 ||
        http.header("Content-Type") != "application/octet-stream") return result;
    auto *buf = static_cast<uint8_t *>(heap_caps_malloc(size, MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT));
    if (!buf) return result;
    SpeechBuffer response(buf, size);
    if (http.writeToStream(&response) != size || response.overflow || response.length != size_t(size)) {
      clearAudio(buf, size);
      return result;
    }
    result.pcm = reinterpret_cast<int16_t *>(buf);
    result.bytes = size;
    result.ok = true;
    return result;
  }
  // 404 em um turno: a conversa do cursor não existe mais no servidor.
  result.conversationGone = status == 404 && job.handle[0] &&
      (job.kind == Request::Turn || job.kind == Request::Voice);
  result.pilotLimit = status == 429 && job.kind == Request::Voice;
  result.tooLong = status == 413 && job.kind == Request::Voice;
  if (status != 200 || http.getSize() > 8192) return result;
  std::unique_ptr<ResponseBuffer> buffer(new (std::nothrow) ResponseBuffer);
  if (!buffer) return result;
  auto &response = *buffer;
  if (http.writeToStream(&response) < 0 || response.overflow) return result;
  StaticJsonDocument<3072> doc;
  if (deserializeJson(doc, response.body, response.size, DeserializationOption::NestingLimit(6)) ||
      !doc.is<JsonObject>()) return result;
  if (job.kind == Request::Hello) {
    result.ok = doc["version"].is<int>() && doc["version"].as<int>() == 1 &&
        knownProvider(doc["provider"] | "");
    result.paid = result.ok && !strcmp(doc["provider"] | "", "openai");
    result.voiceReady = result.ok && http.header("EiPet-Voice") == "1";
  } else if (job.kind == Request::Profile) {
    if (!doc["bond"].is<unsigned>() ||
        (!doc["preferences"].isNull() && !doc["preferences"].is<JsonObject>()) ||
        measureJson(doc) >= sizeof(result.profile)) return result;
    serializeJson(doc, result.profile, sizeof(result.profile));
    result.ok = true;
  } else {
    const char *handle = doc["handle"] | "";
    const char *speech = doc["speech"] | "";
    const char *summary = doc["summary"] | "";
    const char *caution = doc["caution"] | "";
    if (!uuidValid(handle) || !*speech || strlen(speech) >= sizeof(ReplyText::speech) ||
        strlen(summary) >= sizeof(ReplyText::summary) ||
        strlen(caution) >= sizeof(ReplyText::caution) ||
        !knownProvider(doc["provider"] | "") || !doc["turns"].is<unsigned>() ||
        !doc["temporary"].is<bool>()) return result;
    strlcpy(result.handle, handle, sizeof(result.handle));
    void *memory = heap_caps_malloc(sizeof(ReplyText), MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT);
    if (!memory) return result;
    result.text = new (memory) ReplyText;
    strlcpy(result.text->speech, speech, sizeof(result.text->speech));
    strlcpy(result.text->summary, summary, sizeof(result.text->summary));
    strlcpy(result.text->caution, caution, sizeof(result.text->caution));
    result.celebrate = !strcmp(doc["reaction"] | "", "sparkle") ||
        !strcmp(doc["reaction"] | "", "bounce");
    result.ok = true;
  }
  return result;
}
} // namespace pet::physical
