#pragma once
#include "device.hpp"
#include <array>

namespace pet {
struct Sim : Clock,
             Storage,
             Network,
             Display,
             Touch,
             Microphone,
             Speaker,
             Transport {
  uint32_t time = 0, id = 0;
  unsigned attempts = 0, cancels = 0;
  bool configuredFlag = true, link = true, capturing = false, playing = false,
       fixture = false;
  std::array<uint8_t, chunkSize * 5> pcm{};
  std::string body;
  Frame last{};
  Personality preferences = catalog[1];
  uint32_t confirmed = 0;
  Personality petProfile() const override { return preferences; }
  uint32_t savedTurns() const override { return confirmed; }
  Request kind = Request::Hello;
  Action tap = Action::None;
  Hardware hardware() {
    return {Profile::Simulated,
            *this,
            *this,
            *this,
            *this,
            *this,
            *this,
            *this,
            *this};
  }
  uint32_t now() const override { return time; }
  bool configured() const override { return configuredFlag; }
  void forget() override { configuredFlag = false; }
  void connect() override { attempts++; }
  bool online() const override { return link; }
  void disconnect() override { link = false; }
  void draw(const Frame &f) override { last = f; }
  Action poll() override {
    auto a = tap;
    tap = Action::None;
    return a;
  }
  bool start() override {
    capturing = true;
    return true;
  }
  size_t finishCapture() override {
    if (!capturing)
      return 0;
    capturing = false;
    // Bloco de ensaio PCM local de 100 ms, sem microfone real.
    pcm.fill(0);
    pcm[1600] = 1;
    return pcm.size();
  }
  void discard() override {
    capturing = false;
    pcm.fill(0);
  }
  // Consumo de uma amostra de ensaio em blocos de 20 ms.
  size_t remaining = 0;
  std::array<uint8_t, chunkSize * 5> playback{};
  uint32_t sampleSum = 0;
  void playChunk() {
    if (remaining >= chunkSize) {
      for (size_t i = 0; i < chunkSize; ++i)
        sampleSum += playback[playback.size() - remaining + i];
      remaining -= chunkSize;
    }
    playing = remaining != 0;
  }
  bool play(const std::string &) override {
    playback.fill(0);
    if (fixture)
      playback[1600] = 1;
    sampleSum = 0;
    remaining = fixture ? playback.size() : 0;
    playing = remaining != 0;
    return playing;
  }
  bool busy() const override { return playing; }
  void stop() override {
    remaining = 0;
    playing = false;
  }
  void send(Request r, uint32_t n, const std::string &data) override {
    kind = r;
    id = n;
    body = data;
    if (r == Request::Cancel)
      cancels++;
  }
};
} // namespace pet
