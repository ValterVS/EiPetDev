#pragma once
#include <cstdint>

namespace pet {
enum class Mascot : uint8_t {
  Rebim,
  Tamu,
  Lumia,
  Ziper,
  Brotim,
  Fagulha,
  Quina,
  Molin,
  Marola,
  Pirua,
  Malha,
  Dobra,
  Count
};
enum class Art : uint8_t { Pixel, Cartoon };
enum class Scene : uint8_t { Studio, Valley, Lagoon, Orbit };
enum class Face : uint8_t {
  Calm,
  Curious,
  Happy,
  Thoughtful,
  Oops,
  Closed,
  Side,
  Wink
};
enum class Motion : uint8_t { Still, Float, Nod, Bounce, Sparkle };
enum class Bond : uint8_t { First, Companion, Partner, Duo };
constexpr Bond stage(uint32_t count) {
  return count >= 100  ? Bond::Duo
         : count >= 40 ? Bond::Partner
         : count >= 10 ? Bond::Companion
                       : Bond::First;
}
// Projeção compacta do perfil, sem strings ou ponteiros vindos da rede.
struct Personality {
  Mascot mascot;
  Scene scene;
  Motion celebration;
  uint8_t energy, curiosity, humor, focus, warmth, boldness, frequency,
      intensity;
  Art art = Art::Cartoon;
  bool textOnly = false, reduced = false;
  uint8_t version = 1;
  bool valid() const {
    return version == 1 && mascot < Mascot::Count && scene <= Scene::Orbit &&
           art <= Art::Cartoon && celebration >= Motion::Nod &&
           celebration <= Motion::Sparkle && energy <= 3 && curiosity <= 3 &&
           humor <= 3 && focus <= 3 && warmth <= 3 && boldness <= 3 &&
           frequency <= 3 && intensity <= 3;
  }
  uint32_t interval() const {
    return frequency > 0 && frequency <= 3 ? 60000u >> (frequency - 1) : 0;
  }
  bool spontaneous() const { return interval() && !reduced && intensity; }
};
constexpr Personality catalog[] = {
    {Mascot::Rebim, Scene::Studio, Motion::Nod, 1, 2, 0, 3, 1, 1, 1, 1},
    {Mascot::Tamu, Scene::Valley, Motion::Bounce, 2, 3, 1, 1, 3, 1, 2, 2},
    {Mascot::Lumia, Scene::Lagoon, Motion::Sparkle, 2, 3, 2, 1, 2, 3, 2, 3},
    {Mascot::Ziper, Scene::Orbit, Motion::Bounce, 3, 1, 3, 2, 1, 3, 3, 3},
    {Mascot::Brotim, Scene::Valley, Motion::Nod, 1, 3, 1, 1, 3, 1, 1, 2},
    {Mascot::Fagulha, Scene::Studio, Motion::Bounce, 3, 3, 1, 3, 1, 3, 2, 3},
    {Mascot::Quina, Scene::Orbit, Motion::Sparkle, 2, 3, 2, 1, 2, 3, 2, 2},
    {Mascot::Molin, Scene::Studio, Motion::Bounce, 2, 2, 1, 3, 2, 2, 1, 2},
    {Mascot::Marola, Scene::Lagoon, Motion::Sparkle, 1, 3, 1, 1, 3, 2, 2, 2},
    {Mascot::Pirua, Scene::Valley, Motion::Bounce, 3, 2, 2, 2, 2, 3, 3, 3},
    {Mascot::Malha, Scene::Orbit, Motion::Sparkle, 1, 2, 0, 3, 1, 2, 1, 1},
    {Mascot::Dobra, Scene::Valley, Motion::Nod, 1, 1, 0, 3, 2, 1, 1, 1},
};
static_assert(sizeof(catalog) <= 192, "Orcamento do catalogo");
static_assert(sizeof(catalog) / sizeof(Personality) ==
              static_cast<unsigned>(Mascot::Count));
static_assert(sizeof(Personality) <= 16, "Limite da personalidade");
struct Look {
  Face face = Face::Calm;
  Motion motion = Motion::Still;
  bool asleep = false;
};
inline Look idleLook(const Personality &p, uint32_t elapsed, bool celebrate) {
  Look rest{p.humor == 3 ? Face::Wink : Face::Calm};
  if (!p.spontaneous())
    return rest;
  if (celebrate && elapsed < 1400)
    return {Face::Happy, p.celebration};
  if (elapsed >= 180000)
    return {Face::Closed, Motion::Still, true};
  const auto interval = p.interval();
  if (elapsed < interval || elapsed % interval >= 900)
    return rest;
  if ((elapsed / interval) % 2)
    return {p.curiosity >= 2 ? Face::Side : Face::Closed};
  return {p.humor >= 2 ? Face::Wink : Face::Curious, Motion::Nod};
}
} // namespace pet
