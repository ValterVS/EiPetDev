#pragma once
#include "device.hpp"
#include <cstring>

namespace pet {
// Somente RAM. Um provisionador confiável poderá injetar a rede após o
// bring-up.
class StationSettings : public Storage {
  char ssid[33]{}, pass[64]{};
  static void wipe(volatile char *p, size_t n) {
    while (n--)
      *p++ = 0;
  }

public:
  StationSettings() = default;
  StationSettings(const StationSettings &) = delete;
  StationSettings &operator=(const StationSettings &) = delete;
  ~StationSettings() { forget(); }
  bool configure(const char *name, const char *password) {
    if (!name || !password || !*name || strlen(name) > 32 ||
        strlen(password) < 8 || strlen(password) > 63)
      return false;
    forget();
    memcpy(ssid, name, strlen(name));
    memcpy(pass, password, strlen(password));
    return true;
  }
  bool configured() const override { return ssid[0] != 0; }
  void forget() override {
    wipe(ssid, sizeof ssid);
    wipe(pass, sizeof pass);
  }
  template <class Radio> void begin(Radio &radio) const {
    if (!configured())
      return;
    radio.persistent(false);
    radio.setAutoReconnect(false);
    radio.begin(ssid, pass);
  }
};
} // namespace pet
