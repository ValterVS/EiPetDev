#include "simulated.hpp"
#include <iostream>
#include <sstream>
using namespace pet;
// Ponte de teste por pipes privados. Uma linha JSON de saída por evento.
int main() {
  Sim sim;
  Device d(sim.hardware());
  std::string line;
  while (std::getline(std::cin, line)) {
    auto id = sim.id, cancels = sim.cancels;
    if (line == "boot") {
      d.reset();
      d.tick();
      d.tick();
    } else if (line == "new")
      d.newIdea();
    else if (line.rfind("touch ", 0) == 0) {
      int x, y;
      std::istringstream in(line.substr(6));
      if (!(in >> x >> y))
        return 2;
      sim.tap = Frame::hit(x, y);
      d.tick();
    } else if (line == "record" || line == "stop")
      d.act(Action::Primary);
    else if (line == "cancel")
      d.act(Action::Cancel);
    else if (line == "loss") {
      sim.link = false;
      d.tick();
    } else if (line == "online") {
      sim.time += 30000;
      d.tick();
      sim.link = true;
      d.tick();
    } else if (line == "timeout") {
      sim.time += 42000;
      d.tick();
    } else if (line.rfind("text ", 0) == 0)
      d.text(line.substr(5));
    else if (line.rfind("reply ", 0) == 0) {
      std::istringstream in(line.substr(6));
      unsigned n;
      if (!(in >> n))
        return 2;
      std::string json;
      std::getline(in, json);
      d.complete(n, json);
    } else
      return 2;
    DynamicJsonDocument out(32768);
    out["primary"] = d.view().primary();
    out["wifi"] = d.view().wifi;
    out["muted"] = d.view().muted;
    out["state"] = d.view().label();
    out["reaction"] = d.view().reaction;
    out["emotion"] = d.view().emotion;
    constexpr const char *faces[] = {"calm", "curious", "happy", "thoughtful",
                                     "oops", "closed",  "side",  "wink"};
    constexpr const char *motions[] = {"still", "float", "nod", "bounce",
                                       "sparkle"};
    constexpr const char *mascots[] = {"rebim",  "tamu",    "lumia", "ziper",
                                       "brotim", "fagulha", "quina", "molin",
                                       "marola", "pirua",   "malha", "dobra"};
    static_assert(sizeof(mascots) / sizeof(*mascots) ==
                  static_cast<unsigned>(Mascot::Count));
    out["face"] = faces[static_cast<unsigned>(d.view().look.face)];
    out["motion"] = motions[static_cast<unsigned>(d.view().look.motion)];
    out["mascot"] = mascots[static_cast<unsigned>(d.view().personality.mascot)];
    out["id"] = sim.id;
    if (cancels != sim.cancels)
      out["request"] = "cancel";
    else if (sim.id != id) {
      if (sim.kind == Request::Hello)
        out["request"] = "hello";
      if (sim.kind == Request::Text) {
        out["request"] = "turns";
        out["body"] = sim.body;
      }
      if (sim.kind == Request::Audio) {
        out["request"] = "audio";
        std::string hex;
        const char *digits = "0123456789abcdef";
        for (auto byte : sim.pcm) {
          hex += digits[byte >> 4];
          hex += digits[byte & 15];
        }
        out["body"] = hex;
      }
    }
    serializeJson(out, std::cout);
    std::cout << std::endl;
  }
}
