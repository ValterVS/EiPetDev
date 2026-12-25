import type { Mascot } from "../pet";

type Profile = {
  kind: string;
  say: string;
  alternatives: [string, string, string];
  association: string;
  strength: string;
  limit: string;
  screen: string;
  chip: string;
};
export const profiles = {
  rebim: {
    kind: "Robô de bancada",
    say: "di-BÂG",
    alternatives: ["Lúmen", "Pistim", "Bipê"],
    association: "Debug investiga falhas e orienta a próxima verificação.",
    strength: "O visor separa bem o rosto do cenário.",
    limit: "Pode parecer um medidor de status.",
    screen: "LEDs e antena funcionam mesmo em miniatura.",
    chip: "Visor retangular favorece atualização parcial.",
  },
  tamu: {
    kind: "Rato do campo",
    say: "MÁUS",
    alternatives: ["Grão", "Fubico", "Mimo"],
    association: "Mouse combina a curiosidade do ratinho com o universo do computador.",
    strength: "Orelhas abertas e bigodes acolhedores.",
    limit: "Menor associação com programação.",
    screen: "A folha e os bigodes pedem contraste.",
    chip: "Corpo fixo e folha separável.",
  },
  lumia: {
    kind: "Dragão de maré",
    say: "LÚ-mia",
    alternatives: ["Raiola", "Alumi", "Névoa"],
    association: "Lembra luz e a estrela na testa.",
    strength: "Asas expressivas para ideias criativas.",
    limit: "Muitos detalhes nas extremidades.",
    screen: "A silhueta precisa de margem lateral.",
    chip: "Asas espelhadas permitem reutilizar quadros.",
  },
  ziper: {
    kind: "Fantasma de terminal",
    say: "CÔUD",
    alternatives: ["Pulso", "Ritmo", "Téqui"],
    association: "Code lembra o terminal e a agilidade ao programar.",
    strength: "Fones, cursor e piscadela dão identidade.",
    limit: "O cursor pode sumir em tamanho reduzido.",
    screen: "Contorno solto e verde de alto contraste.",
    chip: "Dois estados dos fones bastam para a batida.",
  },
  brotim: {
    kind: "Broto de bancada",
    say: "bro-TIM",
    alternatives: ["Trevo", "Folim", "Ramo"],
    association: "Broto lembra uma proposta em crescimento.",
    strength: "O vaso ancora a respiração das folhas.",
    limit: "Pode sugerir uma rotina de cuidados.",
    screen: "A copa dupla é fácil de reconhecer.",
    chip: "Folhas móveis sobre uma base fixa.",
  },
  fagulha: {
    kind: "Raposa de circuito",
    say: "FÓKS",
    alternatives: ["Trilha", "Zuna", "Farol"],
    association: "Fox associa a raposa à atenção aos riscos.",
    strength: "As orelhas apontam para cima ao escutar.",
    limit: "Circuitos laterais são finos.",
    screen: "O focinho claro separa a boca das bochechas.",
    chip: "Os circuitos podem piscar com troca de cor.",
  },
  quina: {
    kind: "Estrela viajante",
    say: "QUI-na",
    alternatives: ["Cintila", "Rastro", "Estela"],
    association: "As cinco pontas ajudam a lembrar o nome.",
    strength: "Contorno imediatamente reconhecível.",
    limit: "A órbita compete com o fundo espacial.",
    screen: "O amarelo pede uma borda escura.",
    chip: "Pré-calcular a órbita evita rotação em tempo real.",
  },
  molin: {
    kind: "Mecanismo de corda",
    say: "mo-LIN",
    alternatives: ["Giro", "Tique", "Manivela"],
    association: "O som elástico remete à mola.",
    strength: "A mola torna a comemoração natural.",
    limit: "Divide o tema mecânico com Debug.",
    screen: "A chave dupla diferencia o perfil.",
    chip: "Mola em poucos passos e base reaproveitável.",
  },
  marola: {
    kind: "Polvo de recife",
    say: "ma-RO-la",
    alternatives: ["Corali", "Ondim", "Espuma"],
    association: "O nome acompanha a ondulação dos braços.",
    strength: "Gestos fluidos combinam com exploração.",
    limit: "Tentáculos pequenos podem se confundir.",
    screen: "Cabeça grande deixa espaço para o olhar.",
    chip: "Espelhar os braços reduz sprites distintos.",
  },
  pirua: {
    kind: "Ave de topete",
    say: "pi-ru-Á",
    alternatives: ["Pipa", "Pení", "Trilo"],
    association: "A última sílaba sobe como o topete.",
    strength: "As asas tornam a escuta evidente.",
    limit: "O bico restringe a articulação da fala.",
    screen: "O topete permanece legível em repouso.",
    chip: "Bico e asas cabem em camadas pequenas.",
  },
  malha: {
    kind: "Rede de dados",
    say: "MA-lha",
    alternatives: ["Nóli", "Trama", "Vértice"],
    association: "A malha de nós sugere conexões.",
    strength: "Traduz relações entre ideias em uma forma.",
    limit: "Pode ser lida como ícone de rede.",
    screen: "Nós coloridos precisam de fundo simples.",
    chip: "Segmentos retos e cinco blocos reutilizáveis.",
  },
  dobra: {
    kind: "Bilhete de papel",
    say: "DO-bra",
    alternatives: ["Vinco", "Apara", "Fólio"],
    association: "A ponta dobrada explica o nome.",
    strength: "Forma econômica, ideal para síntese.",
    limit: "Menos expressivo em postura neutra.",
    screen: "Face limpa com poucos elementos.",
    chip: "Polígonos simples favorecem desenho parcial.",
  },
} as const satisfies Record<Mascot, Profile>;
