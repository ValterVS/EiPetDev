#pragma once
#include "device.hpp"

// LCDWIKI CR2025-MI6872 V1.0, §4.2. Somente os sinais do laboratório.
// O reset do LCD é CHIP_PU, nunca um GPIO. Não inicializar áudio nem cartão.
namespace pet::lab {
constexpr int cs = 10, dc = 46, clockPin = 12, mosi = 11, miso = 13, light = 45;
constexpr int sda = 16, scl = 15, interruptPin = 17, touchReset = 18;
constexpr uint8_t touchAddress = 0x38;
constexpr int nativeWidth = 240, nativeHeight = 320;
static_assert(width == nativeHeight && height == nativeWidth);

struct Avatar {
  Mascot id;
  uint16_t coat, accent; // RGB565
  enum Detail : uint8_t { Antenna, Leaf, Headset, Ears } detail;
};
constexpr Avatar subjects[] = {
    {Mascot::Rebim, 0xefbf, 0xfc2b, Avatar::Antenna},  // Debug
    {Mascot::Tamu, 0xfd8a, 0x4652, Avatar::Leaf},     // Mouse
    {Mascot::Ziper, 0xb76e, 0x9c3f, Avatar::Headset}, // Code
    {Mascot::Fagulha, 0xfca9, 0x7fbd, Avatar::Ears},  // Fox
};
static_assert(sizeof(subjects) <= 32);

// O diagnóstico descreve o perfil documental. Não atesta a placa ligada.
inline std::string capabilities() {
  StaticJsonDocument<448> doc;
  doc["profile"] = "LCDWIKI ES3C28P";
  doc["source"] = "CR2025-MI6872";
  doc["pcbRevision"] = nullptr;
  doc["verifiedOnBoard"] = false;
  doc["upload"] = false;
  doc["lcd"] = "ILI9341V";
  doc["touch"] = "FT6336G";
  doc["width"] = width;
  doc["height"] = height;
  doc["wifi"] = "passive";
  doc["audio"] = false;
  std::string json;
  if (!doc.overflowed())
    serializeJson(doc, json);
  return json;
}

struct Point { int x, y; };
constexpr Point targets[] = {{22, 22}, {297, 22}, {297, 217}, {22, 217}};
constexpr bool back(Point p) {
  return p.x >= 104 && p.x < 216 && p.y >= 178 && p.y < 226;
}
constexpr bool near(Point p, Point q) {
  return p.x >= q.x - 16 && p.x <= q.x + 16 && p.y >= q.y - 16 && p.y <= q.y + 16;
}
// Rotação lógica do driver. Conferir a montagem com os quatro alvos antes do uso.
inline bool landscape(Point raw, int rotation, Point &p) {
  if (raw.x < 0 || raw.x >= nativeWidth || raw.y < 0 || raw.y >= nativeHeight)
    return false;
  if (rotation == 1)
    p = {raw.y, nativeWidth - 1 - raw.x};
  else if (rotation == 3)
    p = {nativeHeight - 1 - raw.y, raw.x};
  else
    return false;
  return true;
}

struct Contacts {
  Point raw[2]{}, screen[2]{};
  unsigned count = 0;
  // TD_STATUS e dois registros a partir de 0x02. Ignora evento UP.
  bool decode(const uint8_t *bytes, size_t length, int rotation) {
    count = 0;
    if (!bytes || !length || bytes[0] > 2 || length < 1u + 6u * bytes[0])
      return false;
    for (unsigned i = 0; i < bytes[0]; ++i) {
      const auto *r = bytes + 1 + 6 * i;
      if (r[0] >> 6 == 1)
        continue;
      raw[count] = {((r[0] & 15) << 8) | r[1], ((r[2] & 15) << 8) | r[3]};
      if (r[0] >> 6 == 3 || !landscape(raw[count], rotation, screen[count])) {
        count = 0;
        return false;
      }
      ++count;
    }
    return true;
  }
};
} // namespace pet::lab
