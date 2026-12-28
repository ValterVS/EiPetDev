#include "physical_text.hpp"
#include <cassert>
#include <memory>
#include <string>

using namespace pet::physical;

template <size_t N> std::string rebuild(const Document<N> &d) {
  std::string out;
  for (size_t i = 0; i < d.count; ++i)
    for (size_t j = 0; j < d.lines[i].length; ++j) out += d.glyphs[d.lines[i].start + j].base;
  return out;
}
std::string letters(std::string s) {
  std::string out;
  for (char c : s) if (c != ' ' && c != '\n') out += c;
  return out;
}

int main() {
  auto doc = std::make_unique<Document<1200>>();
  doc->add("ÀÁÂÃÇÉÊÍÓÔÕÚ àáâãçéêíóôõúü “aspas” — fim…");
  std::string bases;
  for (size_t i = 0; i < doc->size; ++i) bases += doc->glyphs[i].base;
  assert(bases == "AAAACEEIOOOU aaaaceeiooouu \"aspas\" - fim...");
  const Mark expected[] = {Mark::Grave, Mark::Acute, Mark::Circumflex, Mark::Tilde, Mark::Cedilla,
      Mark::Acute, Mark::Circumflex, Mark::Acute, Mark::Acute, Mark::Circumflex, Mark::Tilde, Mark::Acute};
  for (size_t i = 0; i < 12; ++i) {
    assert(doc->glyphs[i].mark == expected[i]);
    assert(doc->glyphs[13 + i].mark == expected[i]);
  }
  assert(doc->glyphs[25].mark == Mark::Diaeresis);

  // Resposta no limite do contrato: nada se perde na quebra de linhas.
  doc->clear();
  std::string longText;
  for (int i = 0; i < 90; ++i) longText += "ação já ";
  longText += "Não atrase a rega.";
  doc->add(longText.c_str());
  for (size_t columns : {26u, 52u}) {
    doc->wrap(columns);
    for (size_t i = 0; i < doc->count; ++i) assert(doc->lines[i].length <= columns);
    std::string bare = rebuild(*doc);
    assert(letters(bare).size() == 90 * 6 + std::string("Naoatrasearega.").size());
    assert(letters(bare).substr(90 * 6) == "Naoatrasearega.");
  }
  // Palavra maior que a linha e parágrafos.
  doc->clear();
  doc->add((std::string(60, 'x') + "\n\nfim").c_str());
  doc->wrap(26);
  assert(doc->count == 5 && doc->lines[2].length == 8 && doc->lines[3].length == 0);
  // Capacidade e bytes inválidos não ultrapassam o buffer.
  Document<8> small;
  small.add("\xc3\xff abcdefghijk\xe2\x80");
  assert(small.size == 8);
  small.wrap(26);
  assert(small.count == 1);
}
