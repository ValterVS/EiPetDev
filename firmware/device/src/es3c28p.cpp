#ifdef EIPET_PHYSICAL
#include "physical_app.hpp"
#else
// Laboratório USB local. Sem serviço REST, credenciais, gravação ou teste automático.
#include "es3c28p.hpp"
#include <Adafruit_ILI9341.h>
#include <WiFi.h>
#include <Wire.h>
#include <esp_wifi.h>

namespace board = pet::lab;
namespace {
Adafruit_ILI9341 lcd(&SPI, board::dc, board::cs, -1);
bool displayOn = false, initialized = false, scanning = false, touching = false;
uint32_t started = 0, lastRead = 0;
uint8_t rotation = 1, visited = 0;
bool pressed = false;

void info() {
  Serial.println(board::capabilities().c_str());
  Serial.printf("SoC=%s rev=%u cores=%u flash=%u PSRAM=%u heap=%u\n",
                ESP.getChipModel(), unsigned(ESP.getChipRevision()),
                unsigned(ESP.getChipCores()), unsigned(ESP.getFlashChipSize()),
                unsigned(ESP.getPsramSize()), unsigned(ESP.getFreeHeap()));
  Serial.println("info | lcd | rgb | rotate | dim | bright | touch | wifi | back | off");
}
void stopTests() {
  if (scanning) {
    esp_wifi_scan_stop();
    WiFi.scanDelete();
    WiFi.mode(WIFI_OFF);
    scanning = false;
  }
  if (touching) {
    Wire.end();
    touching = false;
  }
}
void standby() {
  stopTests();
  if (displayOn)
    ledcWrite(0, 0);
  displayOn = false;
  Serial.println("Espera. Testes encerrados.");
}
void label(int x, int y, const char *s, uint16_t color = ILI9341_WHITE) {
  lcd.setCursor(x, y);
  lcd.setTextColor(color);
  lcd.print(s);
}
void fail(const char *reason) {
  stopTests();
  Serial.println(reason);
  if (displayOn) {
    lcd.fillScreen(ILI9341_BLACK);
    label(16, 45, "Teste interrompido", ILI9341_RED);
    label(16, 92, reason);
    label(16, 161, "Serial: back / off");
  }
}
void home() {
  stopTests();
  if (!displayOn) {
    info();
    return;
  }
  lcd.fillScreen(ILI9341_BLACK);
  lcd.drawRect(0, 0, 320, 240, ILI9341_WHITE);
  lcd.setTextSize(2);
  label(8, 8, "1");
  label(298, 8, "2");
  label(298, 216, "3");
  label(8, 216, "4");
  label(56, 36, "ES3C28P  320x240", ILI9341_CYAN);
  label(104, 73, "^ TOPO ^");
  label(50, 111, "rgb  dim  bright");
  label(50, 143, "rotate  touch");
  label(50, 175, "back  off");
}
void displayTest() {
  if (!initialized) {
    SPI.begin(board::clockPin, board::miso, board::mosi, board::cs);
    lcd.begin(8000000); // frequência inicial de ensaio, sem reset externo
    lcd.invertDisplay(true); // INVON compensa a inversão de cores observada no painel.
    if (!ledcSetup(0, 5000, 8))
      return fail("Falha PWM");
    ledcWrite(0, 0);
    ledcAttachPin(board::light, 0);
    initialized = true;
  }
  lcd.setRotation(rotation);
  if (lcd.width() != pet::width || lcd.height() != pet::height)
    return fail("Geometria invalida");
  displayOn = true;
  home();
  ledcWrite(0, 96);
}
void colors() {
  const uint16_t bars[] = {ILI9341_RED, ILI9341_GREEN, ILI9341_BLUE,
                           ILI9341_WHITE, ILI9341_BLACK};
  for (int i = 0; i < 5; ++i)
    lcd.fillRect(i * 64, 0, 64, 240, bars[i]);
  lcd.drawRect(0, 0, 320, 240, ILI9341_YELLOW);
  lcd.fillRect(24, 101, 272, 38, ILI9341_BLACK);
  label(32, 112, "R   G    B    W    K");
}
void startTouch() {
  // Barramento compartilhado com ES8311. Sem varredura nem reset de periféricos.
  if (!Wire.begin(board::sda, board::scl, 100000))
    return fail("Falha I2C");
  touching = true;
  Wire.setTimeOut(40);
  pressed = false;
  visited = 0;
  Serial.println("Toque 1..4 em ordem. back encerra. Coordenadas brutas -> paisagem.");
  if (displayOn) {
    lcd.fillScreen(ILI9341_BLACK);
    for (int i = 0; i < 4; ++i) {
      auto p = board::targets[i];
      lcd.drawRect(p.x - 16, p.y - 16, 33, 33, ILI9341_CYAN);
      lcd.setCursor(p.x - 5, p.y - 7);
      lcd.print(i + 1);
    }
    lcd.drawRect(104, 178, 112, 48, ILI9341_WHITE);
    label(124, 194, "VOLTAR");
  }
}
void readTouch() {
  uint8_t data[13];
  Wire.beginTransmission(board::touchAddress);
  Wire.write(0x02);
  if (Wire.endTransmission(false) != 0 ||
      Wire.requestFrom(board::touchAddress, sizeof(data), true) != sizeof(data))
    return fail("FT6336G sem resposta");
  for (auto &b : data)
    b = Wire.read();
  board::Contacts points;
  if (!points.decode(data, sizeof(data), rotation))
    return fail("Toque fora de faixa");
  if (!points.count) {
    pressed = false;
    return;
  }
  if (displayOn)
    lcd.fillRect(8, 65, 304, 64, ILI9341_BLACK);
  for (unsigned i = 0; i < points.count; ++i) {
    auto raw = points.raw[i], p = points.screen[i];
    char line[28];
    snprintf(line, sizeof(line), "%d,%d -> %d,%d", raw.x, raw.y, p.x, p.y);
    Serial.println(line);
    if (displayOn)
      label(18, 72 + 28 * i, line);
    if (!pressed && points.count == 1) {
      if (displayOn && board::back(p))
        return home();
      if (visited < 4 && board::near(p, board::targets[visited])) {
        const auto hit = board::targets[visited++];
        if (displayOn)
          lcd.drawRect(hit.x - 16, hit.y - 16, 33, 33, ILI9341_GREEN);
        if (visited == 4) {
          Serial.println("4/4 alvos OK");
          if (displayOn)
            label(72, 143, "4/4 alvos OK", ILI9341_GREEN);
        }
      }
    }
  }
  pressed = true;
}
void command(const char *cmd) {
  if (!strcmp(cmd, "info"))
    return info();
  if (!strcmp(cmd, "off"))
    return standby();
  if (!strcmp(cmd, "back"))
    return home();
  if (scanning || touching) {
    Serial.println("Encerre o teste com back ou off.");
    return;
  }
  started = millis();
  if (!strcmp(cmd, "lcd"))
    return displayTest();
  if (!strcmp(cmd, "touch"))
    return startTouch();
  if (!strcmp(cmd, "wifi")) {
    WiFi.persistent(false);
    WiFi.setAutoReconnect(false);
    scanning = true;
    if (!WiFi.mode(WIFI_STA) || WiFi.scanNetworks(true, false, true) != WIFI_SCAN_RUNNING)
      fail("Falha Wi-Fi");
    return;
  }
  if (!displayOn) {
    Serial.println("Inicie o LCD com lcd.");
    return;
  }
  if (!strcmp(cmd, "rgb"))
    colors();
  else if (!strcmp(cmd, "rotate")) {
    rotation = rotation == 1 ? 3 : 1;
    displayTest();
  } else if (!strcmp(cmd, "dim"))
    ledcWrite(0, 32);
  else if (!strcmp(cmd, "bright"))
    ledcWrite(0, 160);
  else
    Serial.println("Comando invalido");
}
} // namespace

void setup() {
  Serial.begin(115200);
  info();
}
void loop() {
  static char line[16];
  static unsigned used = 0;
  if (Serial.available()) {
    const int c = Serial.read();
    if (c == '\r' || c == '\n') {
      if (used && used < sizeof(line)) {
        line[used] = 0;
        command(line);
      }
      used = 0;
    } else if (c < 32 || c > 126)
      used = sizeof(line);
    else if (used < sizeof(line))
      line[used++] = char(c);
  }
  const uint32_t now = millis();
  if ((displayOn || touching || scanning) && now - started >= 60000)
    standby();
  if (scanning) {
    const int result = WiFi.scanComplete();
    if (result >= 0) {
      Serial.printf("Redes detectadas: %d\n", result);
      stopTests();
    } else if (result != WIFI_SCAN_RUNNING || now - started >= 12000)
      fail("Wi-Fi sem resultado");
  }
  if (touching && now - lastRead >= 60) {
    lastRead = now;
    readTouch();
  }
  delay(1);
}
#endif
