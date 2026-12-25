#pragma once
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>

namespace pet::physical {
enum class Mood { Idle, Rest, Listen, Think, Reply, Celebrate, Error, Offline };
enum class Page : uint8_t { Lower, Upper, Symbols, More };
constexpr const char *keys[] = {
    "1234567890qwertyuiopasdfghjkl zxcvbnm.,",
    "1234567890QWERTYUIOPASDFGHJKL ZXCVBNM.,",
    "!@#$%^&*()_+-=[]{};':,./?<>|~ `\\\"012345",
    "6789!@#$%^&*()_+-=[]{};':,./?<>|~ `\\\" "};

struct Keyboard {
  char value[129]{};
  size_t length = 0, limit = 63;
  Page page = Page::Lower;
  void clear() {
    // Limpa todos os bytes, inclusive os apagados durante a edição.
    volatile char *p = value;
    for (size_t i = 0; i < sizeof(value); ++i) p[i] = 0;
    length = 0;
  }
  bool key(int row, int col) {
    if (row < 0 || row >= 4 || col < 0 || col >= 10 || length >= limit ||
        length >= sizeof(value) - 1) return false;
    auto layout = keys[static_cast<unsigned>(page)];
    auto at = static_cast<size_t>(row * 10 + col);
    if (at >= strlen(layout)) return false;
    value[length++] = layout[at];
    value[length] = 0;
    return true;
  }
  void erase() { if (length) value[--length] = 0; }
  void next() { page = static_cast<Page>((static_cast<unsigned>(page) + 1) % 4); }
};

struct Retry {
  uint32_t next = 0, delay = 1000;
  bool due(uint32_t now) const { return static_cast<int32_t>(now - next) >= 0; }
  void failed(uint32_t now) {
    next = now + delay;
    delay = delay < 16000 ? delay * 2 : 30000;
  }
  void reset(uint32_t now) { next = now; delay = 1000; }
};

struct Pose { int x, y, accessory, breath, mouth; bool blink; };
inline Pose pose(uint32_t now, Mood mood, unsigned intensity) {
  const unsigned strength = intensity > 3 ? 3 : intensity;
  const auto phase = now % 4800;
  const double wave = std::sin(phase * 0.001309);
  const double quick = std::sin((now % 600) * 0.010472);
  return {static_cast<int>(std::sin(phase * 0.002618) * (1 + strength)),
          static_cast<int>(wave * (2 + strength) +
              (mood == Mood::Celebrate ? quick * 6 : 0)),
          static_cast<int>(quick * (2 + strength)),
          static_cast<int>(wave * (2 + strength)),
          mood == Mood::Reply ? 2 + static_cast<int>((1 + quick) * 3) : 2,
          mood == Mood::Rest || phase > 4620};
}
constexpr bool validPassword(size_t length) { return length == 0 || (length >= 8 && length <= 63); }
} // namespace pet::physical
