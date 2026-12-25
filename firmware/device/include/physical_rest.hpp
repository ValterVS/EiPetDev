#pragma once
#include <ArduinoJson.h>
#include <HTTPClient.h>
#include <WiFiClientSecure.h>
#include <esp_system.h>
#include <ctime>

#if __has_include("physical_ca.local.hpp")
#include "physical_ca.local.hpp"
#else
inline constexpr char physicalCa[] = "";
#endif

namespace pet::physical {
enum class Request : uint8_t { Hello, Profile, Turn, Cancel };
struct Job {
  Request kind;
  char host[129], token[97], id[37], handle[37];
};
struct Result {
  Request kind;
  uint32_t stackFreeBytes = 0;
  bool ok = false;
  char handle[37]{}, speech[481]{}, profile[1024]{};
  bool celebrate = false;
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
  char body[4097]{};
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

inline Result request(const Job &job) {
  Result result{job.kind};
  if (!physicalCa[0] || time(nullptr) < 1704067200 || !goodHost(job.host) ||
      strlen(job.token) < 32) return result;
  WiFiClientSecure tls;
  tls.setCACert(physicalCa);
  tls.setHandshakeTimeout(5);
  HTTPClient http;
  http.setConnectTimeout(3500);
  http.setTimeout(8500);
  http.setFollowRedirects(HTTPC_DISABLE_FOLLOW_REDIRECTS);
  const String root = String("https://") + job.host + ":8443/api/device/v1";
  const String suffix = job.kind == Request::Hello ? "/hello" :
      job.kind == Request::Profile ? "/profile" : job.kind == Request::Turn ?
      "/turns" : String("/operations/") + job.id;
  if (!http.begin(tls, root + suffix)) return result;
  http.addHeader("Authorization", String("Bearer ") + job.token);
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
  } else if (job.kind == Request::Cancel) {
    status = http.sendRequest("DELETE");
  } else {
    status = http.GET();
  }
  if (job.kind == Request::Cancel) { result.ok = status == 204; return result; }
  if (status != 200 || http.getSize() > 4096) return result;
  ResponseBuffer response;
  if (http.writeToStream(&response) < 0 || response.overflow) return result;
  StaticJsonDocument<3072> doc;
  if (deserializeJson(doc, response.body, response.size, DeserializationOption::NestingLimit(6)) ||
      !doc.is<JsonObject>()) return result;
  if (job.kind == Request::Hello) {
    result.ok = doc["version"].is<int>() && doc["version"].as<int>() == 1 &&
        !strcmp(doc["provider"] | "", "simulated");
  } else if (job.kind == Request::Profile) {
    if (!doc["bond"].is<unsigned>() ||
        (!doc["preferences"].isNull() && !doc["preferences"].is<JsonObject>()) ||
        measureJson(doc) >= sizeof(result.profile)) return result;
    serializeJson(doc, result.profile, sizeof(result.profile));
    result.ok = true;
  } else {
    const char *handle = doc["handle"] | "";
    const char *speech = doc["speech"] | "";
    if (!uuidValid(handle) || !*speech || strlen(speech) >= sizeof(result.speech) ||
        strcmp(doc["provider"] | "", "simulated") || !doc["turns"].is<unsigned>() ||
        !doc["temporary"].is<bool>()) return result;
    strlcpy(result.handle, handle, sizeof(result.handle));
    strlcpy(result.speech, speech, sizeof(result.speech));
    result.celebrate = !strcmp(doc["reaction"] | "", "sparkle") ||
        !strcmp(doc["reaction"] | "", "bounce");
    result.ok = true;
  }
  return result;
}
} // namespace pet::physical
