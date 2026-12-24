#include "station.hpp"
#include <Arduino.h>
#include <WiFi.h>
using namespace pet;

// Nenhum periférico específico da placa é inicializado neste alvo.
struct CompileBoard : Clock,
                      Network,
                      Display,
                      Touch,
                      Microphone,
                      Speaker,
                      Transport {
  uint32_t now() const override { return millis(); }
  StationSettings settings;
  void connect() override { settings.begin(WiFi); }
  void disconnect() override {
    if (settings.configured())
      WiFi.disconnect(true, false);
  }
  bool online() const override { return WiFi.status() == WL_CONNECTED; }
  void draw(const Frame &f) override { Serial.println(f.label()); }
  Action poll() override { return Action::None; }
  bool start() override { return false; }
  size_t finishCapture() override { return 0; }
  void discard() override {}
  bool play(const std::string &) override { return false; }
  bool busy() const override { return false; }
  void stop() override {}
  void send(Request, uint32_t, const std::string &) override {}
} board;
Device device({Profile::CompileOnlyS3, board, board.settings, board, board,
               board, board, board, board});
void setup() {
  Serial.begin(115200);
  Serial.println("EiPet S3 - perfil de compilacao, sem drivers");
  device.reset();
}
void loop() {
  device.tick();
  yield();
}
