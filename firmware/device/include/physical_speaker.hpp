#pragma once
#include <cstddef>
#include <cstdint>

// Ensaio de alto-falante sem ficha técnica. Dois limites independentes, sem ajuste em execução:
// o volume do codec e a amplitude das amostras. Ver docs/hardware/etapa-06.md.
namespace pet::physical {
// Segundo ensaio: +12 dB sobre o primeiro (0x97), que não foi audível. Teto de cerca de 10 mW.
constexpr uint8_t benchDacVolume = 0xaf;  // 0,5 dB por passo, 0xBF = 0 dB: -8 dB
constexpr int benchPeak = 4096;           // -18 dBFS
constexpr uint32_t benchDeadlineMs = 5000;
constexpr size_t benchMaxFrames = 16000 * 3;
constexpr int16_t benchSample(int16_t sample) { return int16_t(sample / 8); }
static_assert(benchSample(-32768) == -benchPeak && benchSample(32767) < benchPeak);
} // namespace pet::physical
