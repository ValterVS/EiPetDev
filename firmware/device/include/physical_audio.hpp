#pragma once
#include <Arduino.h>
#include <Wire.h>
#include <driver/i2s.h>
#include <esp_heap_caps.h>
#ifdef EIPET_SPEAKER_TEST
#include <esp_timer.h>
#include "physical_speaker.hpp"
#endif

namespace pet::physical {
constexpr size_t pcmCapacity = 16000 * 2 * 30;  // captura
constexpr size_t speechCapacity = 16000 * 2 * 120;  // resposta falada, em PSRAM
struct VoicePins {
  bool verified;
  int mclk, bclk, ws, espTx, espRx, amp;
  bool ampActiveLow, digitalMic;
  int channel;
  // Trava separada: a captura pode ser liberada sem o amplificador.
  bool speakerVerified;
};
#if __has_include("physical_audio.local.hpp")
#include "physical_audio.local.hpp"
#else
inline constexpr VoicePins voicePins{false, -1, -1, -1, -1, -1, -1, false, false, 0, false};
#endif
inline void clearAudio(void *data, size_t size) {
  if (!data) return;
  auto *p = static_cast<volatile uint8_t *>(data);
  while (size--) *p++ = 0;
  heap_caps_free(data);
}

class VoiceHardware {
  static constexpr i2s_port_t port = I2S_NUM_0;
  bool running = false;
#ifdef EIPET_SPEAKER_TEST
  bool bench = false;  // Só durante um ensaio pedido pela serial.
  esp_timer_handle_t deadline = nullptr;
  char state[128]{};  // Registradores e GPIO lidos com o amplificador ligado.
  size_t sentFrames = 0;
  int sentPeak = 0;
  // Desliga mesmo se a escrita de áudio travar.
  static void cutAmplifier(void *) { digitalWrite(voicePins.amp, voicePins.ampActiveLow); }
  bool write(const int16_t *source, size_t frames) {
    int16_t block[512];
    for (size_t at = 0; at < frames; at += 256) {
      const size_t count = std::min(frames - at, size_t(256));
      for (size_t i = 0; i < count; ++i) {
        block[i * 2] = block[i * 2 + 1] = source ? benchSample(source[at + i]) : 0;
        sentPeak = std::max(sentPeak, abs(int(block[i * 2])));
      }
      size_t bytes = 0;
      if (i2s_write(port, block, count * 4, &bytes, pdMS_TO_TICKS(200)) != ESP_OK ||
          bytes != count * 4) return false;
      sentFrames += source ? count : 0;
    }
    return true;
  }
  const char *benchPlay(const int16_t *phrase, size_t frames) {
    if (!start(true)) return "codec nao iniciou";
    if (!reg(0x31, 0x60) || !reg(0x32, benchDacVolume) || readReg(0x32) != benchDacVolume)
      return "volume do codec nao confirmado";
    if (!write(nullptr, 2048) || !reg(0x31, 0x00)) return "saida de audio falhou";
    if (esp_timer_start_once(deadline, benchDeadlineMs * 1000ULL) != ESP_OK)
      return "sem temporizador";
    digitalWrite(voicePins.amp, !voicePins.ampActiveLow);  // Único ponto que liga.
    // 300 ms de silêncio cobrem a ativação (100 ms) e a carga do BYPASS; depois, esvazia o DMA.
    if (!write(nullptr, 4800)) return "reproducao interrompida";
    snprintf(state, sizeof(state),
        "00=%02x 01=%02x 09=%02x 0d=%02x 12=%02x 13=%02x 31=%02x 32=%02x 37=%02x gpio_amp=%d",
        readReg(0x00), readReg(0x01), readReg(0x09), readReg(0x0d), readReg(0x12),
        readReg(0x13), readReg(0x31), readReg(0x32), readReg(0x37), digitalRead(voicePins.amp));
    if (!write(phrase, frames) || !write(nullptr, 4096))
      return "reproducao interrompida";
    return nullptr;
  }
#endif
  void amplifier(bool on) {
    digitalWrite(voicePins.amp, (on && voicePins.speakerVerified) != voicePins.ampActiveLow);
  }
  bool reg(uint8_t address, uint8_t value) {
    Wire.beginTransmission(0x18);
    Wire.write(address);
    Wire.write(value);
    return Wire.endTransmission() == 0;
  }
  int readReg(uint8_t address) {
    Wire.beginTransmission(0x18);
    Wire.write(address);
    if (Wire.endTransmission(false) != 0 || Wire.requestFrom(uint8_t(0x18), size_t(1), true) != 1)
      return -1;
    return Wire.read();
  }
 public:
#ifdef EIPET_SPEAKER_TEST
  // Uma reprodução por comando. Retorna nullptr ao concluir; o amplificador sempre é desligado.
  const char *speakerTest(const int16_t *phrase, size_t frames) {
    if (!enabled() || running || !frames || frames > benchMaxFrames) return "bloqueado ou ocupado";
    if (!deadline) {
      esp_timer_create_args_t args{};
      args.callback = cutAmplifier;
      args.name = "amp-off";
      if (esp_timer_create(&args, &deadline) != ESP_OK) return "sem temporizador";
    }
    bench = true;
    state[0] = 0;
    sentFrames = 0;
    sentPeak = 0;
    const char *failure = benchPlay(phrase, frames);
    stop();  // Desliga o amplificador, silencia o codec e remove o I2S.
    holdAmplifierOff();
    esp_timer_stop(deadline);
    bench = false;
    return failure;
  }
  const char *benchState() const { return state; }
  size_t benchFrames() const { return sentFrames; }
  int benchSentPeak() const { return sentPeak; }
  bool amplifierOff() const { return digitalRead(voicePins.amp) == voicePins.ampActiveLow; }
#endif
  static constexpr bool enabled() {
    return voicePins.verified && voicePins.mclk == 4 && voicePins.bclk == 5 &&
        voicePins.ws == 7 && voicePins.amp == 1 && voicePins.ampActiveLow &&
        ((voicePins.espTx == 6 && voicePins.espRx == 8) ||
         (voicePins.espTx == 8 && voicePins.espRx == 6)) &&
        (voicePins.channel == 0 || voicePins.channel == 1);
  }
  static constexpr bool speakerEnabled() { return enabled() && voicePins.speakerVerified; }
  void holdAmplifierOff() {
    if (!enabled()) return;
    amplifier(false);
    pinMode(voicePins.amp, OUTPUT);
    amplifier(false);
  }
  bool start(bool playback) {
#ifdef EIPET_SPEAKER_TEST
    const bool allowed = speakerEnabled() || bench;
#else
    const bool allowed = speakerEnabled();
#endif
    if (!enabled() || (playback && !allowed) || running || readReg(0xfd) != 0x83 || readReg(0xfe) != 0x11)
      return false;
    holdAmplifierOff();
    i2s_config_t config{};
    config.mode = static_cast<i2s_mode_t>(I2S_MODE_MASTER | (playback ? I2S_MODE_TX : I2S_MODE_RX));
    config.sample_rate = 16000;
    config.bits_per_sample = I2S_BITS_PER_SAMPLE_16BIT;
    config.channel_format = I2S_CHANNEL_FMT_RIGHT_LEFT;
    config.communication_format = I2S_COMM_FORMAT_STAND_I2S;
    config.dma_buf_count = 8;
    config.dma_buf_len = 256;
    config.tx_desc_auto_clear = true;
    config.mclk_multiple = I2S_MCLK_MULTIPLE_256;
    if (i2s_driver_install(port, &config, 0, nullptr) != ESP_OK) return false;
    running = true;
    i2s_pin_config_t pins{};
    pins.mck_io_num = voicePins.mclk;
    pins.bck_io_num = voicePins.bclk;
    pins.ws_io_num = voicePins.ws;
    pins.data_out_num = playback ? voicePins.espTx : I2S_PIN_NO_CHANGE;
    pins.data_in_num = playback ? I2S_PIN_NO_CHANGE : voicePins.espRx;
    if (i2s_set_pin(port, &pins) != ESP_OK || !reg(0x00, 0x1f)) { stop(); return false; }
    delay(20);
    // ES8311 slave I²S de 16 bits, MCLK 4,096 MHz para 16 kHz, conforme ESP-BSP.
    const uint8_t setup[][2] = {
      {0x00,0x00},{0x00,0x80},{0x01,0x3f},{0x02,0x00},{0x03,0x10},{0x04,0x10},
      {0x05,0x00},{0x06,0x03},{0x07,0x00},{0x08,0xff},{0x09,0x0c},{0x0a,0x0c},
      {0x0d,0x01},{0x0e,0x02},{0x12,0x00},{0x13,0x10},{0x1c,0x6a},{0x37,0x08},
      // Ganhos de microfone da referência ESP-BSP (PGA 0x14 e ADC 0x17).
      {0x14,uint8_t(voicePins.digitalMic ? 0x5a : 0x1a)},{0x17,0xc8},
      {0x31,0x60},{0x32,0x40},
    };
    for (auto &pair : setup) if (!reg(pair[0],pair[1])) { stop(); return false; }
    if (!playback) {
      // Diagnóstico do microfone: somente registradores, nenhuma amostra.
      Serial.print("es8311:");
      for (int r = 0; r <= 0x1c; ++r) Serial.printf(" %02x=%02x", r, readReg(r) & 0xff);
      Serial.printf(" 44=%02x 45=%02x\n", readReg(0x44) & 0xff, readReg(0x45) & 0xff);
    }
    if (playback) {
      if (i2s_zero_dma_buffer(port) != ESP_OK || !reg(0x31, 0x00)) { stop(); return false; }
      amplifier(true);
    }
    return true;
  }
  size_t capture(int16_t *destination, size_t frames) {
    int16_t block[512];
    size_t count = 0;
    if (i2s_read(port, block, std::min(frames, size_t(256)) * 4, &count, 0) != ESP_OK)
      return 0;
    for (size_t i = 0; i < count / 4; ++i) destination[i] = block[i * 2 + voicePins.channel];
    memset(block, 0, sizeof(block));
    return count / 4;
  }
  size_t play(const int16_t *source, size_t frames, unsigned volume) {
    int16_t block[512];
    const auto limit = std::min(frames, size_t(256));
    // Três níveis de bancada; mesmo o máximo entrega só 1/8 da amplitude PCM.
    const int gain = std::min(volume, 3u);
    for (size_t i = 0; i < limit; ++i)
      block[i * 2] = block[i * 2 + 1] = int(source[i]) * gain / 24;
    size_t bytes = 0;
    if (i2s_write(port, block, limit * 4, &bytes, 0) != ESP_OK) return 0;
    return bytes / 4;
  }
  void stop() {
    if (!running) return;
    amplifier(false);
    reg(0x31, 0x60);
    i2s_driver_uninstall(port);
    running = false;
  }
};
} // namespace pet::physical
