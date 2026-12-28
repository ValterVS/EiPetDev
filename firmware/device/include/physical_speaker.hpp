#pragma once
#include <cstddef>
#include <cstdint>

// Ensaio de alto-falante sem ficha técnica. Dois limites independentes, sem ajuste em execução:
// o volume do codec e a amplitude das amostras. Ver docs/hardware/etapa-06.md.
namespace pet::physical {
constexpr uint8_t benchDacVolume = 0x97;  // 0,5 dB por passo, 0xBF = 0 dB: -20 dB
constexpr int benchPeak = 4096;           // -18 dBFS
constexpr uint32_t benchDeadlineMs = 5000;
constexpr size_t benchMaxFrames = 16000 * 3;
constexpr int16_t benchSample(int16_t sample) { return int16_t(sample / 8); }
static_assert(benchSample(-32768) == -benchPeak && benchSample(32767) < benchPeak);
} // namespace pet::physical
