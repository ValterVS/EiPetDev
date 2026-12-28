#pragma once
#include <cstddef>
#include <cstdint>
#include <cstring>

// Texto em pt-BR na fonte 5x7 do Adafruit GFX, que só cobre ASCII com segurança:
// a letra base é desenhada e o acento é acrescentado por pixels.
namespace pet::physical {
enum class Mark : uint8_t { None, Acute, Grave, Circumflex, Tilde, Diaeresis, Cedilla };
struct Glyph { char base; Mark mark; };
struct Line { uint16_t start, length; };

// Consome um ponto de código. Byte inválido vira um único '?'.
inline uint32_t nextPoint(const char *&s) {
  const auto first = static_cast<uint8_t>(*s++);
  if (first < 0x80) return first;
  const int extra = first >= 0xf0 && first < 0xf5 ? 3 : first >= 0xe0 && first < 0xf0 ? 2 :
      first >= 0xc2 && first < 0xe0 ? 1 : 0;
  if (!extra) return '?';
  uint32_t point = first & (0x3f >> extra);
  for (int i = 0; i < extra; ++i) {
    const auto next = static_cast<uint8_t>(*s);
    if ((next & 0xc0) != 0x80) return '?';
    point = point << 6 | (next & 0x3f);
    ++s;
  }
  return point;
}

inline Glyph glyph(uint32_t point) {
  if (point == '\n' || (point >= 32 && point < 127)) return {char(point), Mark::None};
  if (point >= 0xc0 && point <= 0xff) {
    // U+00C0..U+00FF, na ordem do bloco Latin-1.
    constexpr char base[] = "AAAAAAACEEEEIIIIDNOOOOOxOUUUUYPsaaaaaaaceeeeiiiidnooooo/ouuuuypy";
    // g=grave a=agudo c=circunflexo t=til r=trema n=sem acento (o cedilha é tratado à parte).
    constexpr char marks[] =
        "gactrnnngacrgacrntgactrnngacrann"
        "gactrnnngacrgacrntgactrnngacranr";
    static_assert(sizeof(base) == 65 && sizeof(marks) == 65);
    const auto at = point - 0xc0;
    const char m = marks[at];
    return {base[at], m == 'g' ? Mark::Grave : m == 'a' ? Mark::Acute : m == 'c' ? Mark::Circumflex :
        m == 't' ? Mark::Tilde : m == 'r' ? Mark::Diaeresis : Mark::None};
  }
  switch (point) {
    case 0xa0: case '\t': return {' ', Mark::None};
    case 0x2018: case 0x2019: return {'\'', Mark::None};
    case 0x201c: case 0x201d: case 0xab: case 0xbb: return {'"', Mark::None};
    case 0x2010: case 0x2011: case 0x2012: case 0x2013: case 0x2014: return {'-', Mark::None};
    case 0x2022: case 0xb7: return {'*', Mark::None};
    case 0x2026: return {'.', Mark::None};
    case 0xba: case 0xb0: return {'o', Mark::None};
    case 0xaa: return {'a', Mark::None};
    default: return {'?', Mark::None};
  }
}

template <size_t N> struct Document {
  Glyph glyphs[N];
  Line lines[N];
  size_t size = 0, count = 0;

  void clear() {
    volatile char *p = reinterpret_cast<volatile char *>(glyphs);
    for (size_t i = 0; i < sizeof(glyphs); ++i) p[i] = 0;
    size = count = 0;
  }
  void add(const char *text) {
    while (*text && size < N) {
      const auto point = nextPoint(text);
      if (point == '\r') continue;
      // Reticências ocupam três células.
      for (int i = 0; i < (point == 0x2026 ? 3 : 1) && size < N; ++i) {
        auto g = glyph(point);
        if (point == 0xe7 || point == 0xc7) g.mark = Mark::Cedilla;
        glyphs[size++] = g;
      }
    }
  }
  // Quebra em espaços; só divide palavras maiores que a linha.
  void wrap(size_t columns) {
    count = 0;
    size_t at = 0;
    while (at < size && count < N) {
      size_t end = at, space = 0;
      while (end < size && glyphs[end].base != '\n' && end - at < columns) {
        if (glyphs[end].base == ' ') space = end;
        ++end;
      }
      size_t next = end;
      if (end < size && (glyphs[end].base == '\n' || glyphs[end].base == ' ')) next = end + 1;
      else if (end < size && space > at) { end = space; next = space + 1; }
      lines[count++] = {uint16_t(at), uint16_t(end - at)};
      at = next;
    }
  }
};

// g precisa de drawChar, drawPixel e fillRect, como Adafruit_GFX.
template <class G>
void drawGlyph(G &g, int x, int y, Glyph c, unsigned size, uint16_t color, uint16_t background) {
  g.drawChar(x, y, static_cast<unsigned char>(c.base), color, background, size);
  if (c.mark == Mark::None) return;
  const bool upper = c.base >= 'A' && c.base <= 'Z';
  const int top = c.mark == Mark::Cedilla ? 7 : upper ? -2 : 0;
  if (c.base == 'i') g.fillRect(x, y, 5 * size, 2 * size, background);
  auto dot = [&](int column, int row) {
    g.fillRect(x + column * int(size), y + (top + row) * int(size), size, size, color);
  };
  switch (c.mark) {
    case Mark::Acute: dot(3, 0); dot(2, 1); break;
    case Mark::Grave: dot(1, 0); dot(2, 1); break;
    case Mark::Circumflex: dot(2, 0); dot(1, 1); dot(3, 1); break;
    case Mark::Tilde: dot(1, 0); dot(2, 0); dot(4, 0); dot(0, 1); dot(2, 1); dot(3, 1); break;
    case Mark::Diaeresis: dot(1, 1); dot(3, 1); break;
    case Mark::Cedilla: dot(2, 0); dot(1, 0); break;
    default: break;
  }
}

// Desenha uma linha; "clipped" troca o final por reticências.
template <class G, size_t N>
void drawLine(G &g, const Document<N> &d, size_t line, int x, int y, unsigned size,
              uint16_t color, uint16_t background, bool clipped = false, size_t columns = 0) {
  if (line >= d.count) return;
  size_t length = d.lines[line].length;
  if (clipped && columns >= 3 && length > columns - 3) length = columns - 3;
  for (size_t i = 0; i < length; ++i)
    drawGlyph(g, x + int(i * 6 * size), y, d.glyphs[d.lines[line].start + i], size, color, background);
  if (clipped)
    for (size_t i = 0; i < 3; ++i)
      drawGlyph(g, x + int((length + i) * 6 * size), y, {'.', Mark::None}, size, color, background);
}
} // namespace pet::physical
