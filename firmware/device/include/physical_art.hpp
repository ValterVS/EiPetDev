#pragma once
#include <Adafruit_GFX.h>
#include <esp_heap_caps.h>
#include "physical_state.hpp"

namespace pet::physical {
constexpr int artWidth = 208, artHeight = 146;
constexpr uint16_t rgb(unsigned r, unsigned g, unsigned b) {
  return ((r & 248) << 8) | ((g & 252) << 3) | (b >> 3);
}
constexpr auto ink = rgb(32, 32, 60), cream = rgb(255, 240, 217);
constexpr auto gold = rgb(255, 190, 58), mint = rgb(102, 233, 189);
constexpr const char *names[] = {"Debug", "Mouse", "Code", "Fox"};
constexpr const char *ids[] = {"rebim", "tamu", "ziper", "fagulha"};

class Art : public Adafruit_GFX {
 public:
  uint16_t *pixels = nullptr;
  Art() : Adafruit_GFX(artWidth, artHeight) {}
  bool begin() {
    pixels = static_cast<uint16_t *>(heap_caps_malloc(
        artWidth * artHeight * sizeof(uint16_t), MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT));
    return pixels != nullptr;
  }
  void drawPixel(int16_t x, int16_t y, uint16_t color) override {
    if (x >= 0 && x < artWidth && y >= 0 && y < artHeight)
      pixels[y * artWidth + x] = color;
  }
  void writeFastHLine(int16_t x, int16_t y, int16_t w, uint16_t color) override {
    if (y < 0 || y >= artHeight || w <= 0 || x >= artWidth || x + w <= 0) return;
    auto first = std::max(0, int(x)), last = std::min(artWidth, x + w);
    std::fill(pixels + y * artWidth + first, pixels + y * artWidth + last, color);
  }
  void fillScreen(uint16_t color) override { std::fill_n(pixels, artWidth * artHeight, color); }
};

inline void render(Art &g, unsigned mascot, unsigned scene, Mood mood, Pose p, uint32_t now) {
  const uint16_t sky[] = {rgb(56, 59, 99), rgb(182, 167, 234), rgb(48, 104, 145), rgb(30, 38, 78)};
  const uint16_t ground[] = {rgb(78, 85, 132), rgb(111, 171, 126), rgb(66, 162, 172), rgb(65, 69, 119)};
  g.fillScreen(sky[scene]);
  if (scene == 0) {
    g.drawRoundRect(8, 9, 190, 104, 13, ground[scene]);
    for (int i = 0; i < 4; ++i) g.fillCircle(18 + i * 10, 19, 2, i == 0 ? gold : mint);
  } else {
    g.fillCircle(168, 33, 16, scene == 1 ? gold : cream);
    for (int i = 0; i < 5; ++i) g.fillCircle(12 + i * 28, 35 + i % 3 * 11, 2, cream);
    g.fillTriangle(0, 115, 50, 66, 120, 115, ground[scene]);
    g.fillTriangle(65, 115, 156, 74, 208, 115, ground[scene]);
  }
  g.fillRect(0, 115, artWidth, 31, ground[scene]);
  const int x = 104 + p.x, y = 76 + p.y, a = p.accessory;
  g.fillRoundRect(x - 37, 123, 74, 8, 4, ink);
  auto circle = [&](int dx, int dy, int r, uint16_t c) { g.fillCircle(x + dx, y + dy, r, c); };
  auto rect = [&](int dx, int dy, int w, int h, int r, uint16_t c) {
    g.fillRoundRect(x + dx, y + dy, w, h, r, c);
  };
  auto triangle = [&](int x1, int y1, int x2, int y2, int x3, int y3, uint16_t c) {
    g.fillTriangle(x + x1, y + y1, x + x2, y + y2, x + x3, y + y3, c);
  };
  uint16_t eyes = ink;
  if (mascot == 0) {
    auto coat = rgb(232, 246, 255), ring = rgb(137, 173, 217);
    rect(-26, 9, 52, 35 + p.breath, 15, ring);
    rect(-34, -37, 68, 53, 17, coat);
    rect(-27, -27, 54, 32, 10, ink);
    rect(-43, -22, 13, 23, 5, ring);
    rect(30, -22, 13, 23, 5, ring);
    g.drawLine(x, y - 35, x + a * 2, y - 52, ink);
    circle(a * 2, -54, 6, rgb(255, 134, 89));
    for (int i = 0; i < 3; ++i) circle(i * 10 - 10, 27, 3, i == 1 ? gold : mint);
    eyes = mint;
  } else if (mascot == 1) {
    auto coat = rgb(255, 176, 87), pink = rgb(255, 131, 124);
    circle(31 + a, 24, 16, pink); circle(33 + a, 20, 12, ground[scene]);
    circle(0, 22, 25 + p.breath / 2, coat); circle(0, 26, 15, cream);
    for (int s : {-1, 1}) {
      circle(s * 28, -30 + a, 20, ink);
      circle(s * 28, -30 + a, 17, coat); circle(s * 28, -30 + a, 11, pink);
      circle(s * 15, 42, 9, coat);
    }
    circle(0, -10, 34, coat); rect(-25, -2, 50, 17, 7, cream);
    triangle(-5,-34, 11 + a,-57, 24,-51, rgb(66, 202, 147));
    for (int s : {-1, 1}) for (int j = 0; j < 3; ++j)
      g.drawLine(x + s * 22, y + 1 + j * 3, x + s * 45, y - 4 + j * 8, ink);
  } else if (mascot == 2) {
    auto coat = rgb(176, 237, 112), violet = rgb(154, 135, 255);
    circle(0, -15 + a, 37, violet); circle(0, -15 + a, 32, ink);
    rect(-33, -38, 66, 72 + p.breath, 27, coat);
    for (int j = -2; j <= 2; ++j)
      circle(j * 13, 28 + (j % 2) * a, 10, coat);
    rect(-43, -21 + a, 14, 27, 7, violet); rect(29, -21 - a, 14, 27, 7, violet);
    triangle(5,-43, 17,-48, 10,-32, gold);
    g.drawLine(x - 10, y + 23, x - 3, y + 28, ink);
    g.drawLine(x - 10, y + 33, x - 3, y + 28, ink);
    g.fillRect(x + 4, y + 31, 9 + a, 2, ink);
  } else {
    auto coat = rgb(255, 148, 72), shade = rgb(183, 64, 65);
    triangle(18,41, 55,38, 55 + a,10, shade);
    triangle(46,32, 57,35, 55 + a,10, cream);
    rect(-19, 5, 38, 41 + p.breath, 11, coat);
    triangle(-14,8, 14,8, 0,39, cream);
    for (int s : {-1, 1}) {
      triangle(s * 7,-24, s * 34,-24, s * (31 + a),-56, coat);
      triangle(s * 17,-27, s * 30,-29, s * (29 + a),-45, ink);
      triangle(s * 40,-1, s * 24,-27, 0,16, coat);
      triangle(s * 36,0, s * 17,-5, 0,16, cream);
      g.drawLine(x + s * 28, y - 4, x + s * 19, y - 10, rgb(121, 245, 239));
    }
    circle(0, -16, 25, coat); triangle(-18,-1, 18,-1, 0,15, cream);
  }
  int gaze = p.x / 2;
  for (int s : {-1, 1}) {
    if (p.blink) g.drawFastHLine(x + s * 13 - 4, y - 14, 9, eyes);
    else circle(s * 13 + gaze, -14, mood == Mood::Listen ? 5 : 4, eyes);
  }
  if (mood == Mood::Error) g.drawFastHLine(x - 5, y + 3, 10, eyes);
  else rect(-5, 0, 10, p.mouth + 1, 3, eyes);
  if (mood == Mood::Think || mood == Mood::Celebrate)
    for (int j = 0; j < 3; ++j)
      g.fillCircle(162 + j * 10, 60 + ((now / 80 + j * 3) % 14), 2 + j, gold);
}
} // namespace pet::physical
