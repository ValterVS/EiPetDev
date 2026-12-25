#include "physical_state.hpp"
#include <cassert>
#include <set>

int main() {
  using namespace pet::physical;
  Keyboard keyboard;
  std::set<char> alphabet;
  for (const auto *page : keys) {
    assert(strlen(page) <= 40);
    alphabet.insert(page, page + strlen(page));
  }
  for (int i = 32; i <= 126; ++i) assert(alphabet.count(static_cast<char>(i)));
  assert(keyboard.key(1, 0) && keyboard.value[0] == 'q');
  keyboard.next();
  assert(keyboard.key(1, 0) && keyboard.value[1] == 'Q');
  keyboard.erase();
  assert(keyboard.length == 1 && !keyboard.value[1]);
  keyboard.limit = 1;
  assert(!keyboard.key(1, 0));
  keyboard.clear();
  assert(!keyboard.length && !keyboard.value[0]);
  assert(validPassword(0) && validPassword(8) && validPassword(63));
  assert(!validPassword(7) && !validPassword(64));
  Retry retry;
  retry.reset(UINT32_MAX - 100);
  retry.failed(UINT32_MAX - 100);
  assert(!retry.due(500) && retry.due(899));
  for (int i = 0; i < 10; ++i) retry.failed(5000);
  assert(retry.delay == 30000);
  assert(pose(850, Mood::Idle, 3).y != pose(0, Mood::Idle, 3).y);
  assert(pose(150, Mood::Reply, 2).mouth > pose(0, Mood::Idle, 2).mouth);
  assert(pose(4650, Mood::Offline, 2).blink && pose(0, Mood::Rest, 2).blink);
}
