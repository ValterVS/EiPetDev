import Ajv from "ajv/dist/2020";
import schema from "../../../packages/contracts/openapi.v3.json";
import type { Phase } from "./machine";

export const traits = {
  energy: "Energia",
  curiosity: "Curiosidade",
  humor: "Humor",
  focus: "Objetividade",
  warmth: "Acolhimento",
  boldness: "Ousadia",
  frequency: "Frequência de reações",
  intensity: "Intensidade da animação",
};
export const scenes = {
  valley: "Vale florido",
  studio: "Oficina",
  orbit: "Órbita",
  lagoon: "Lagoa lunar",
};

export const celebrations = { nod: "Aceno", bounce: "Salto", sparkle: "Brilho" };
export const voices = { auto: "Voz do navegador", text: "Somente texto" };
export const mascots = {
  rebim: "Debug",
  tamu: "Mouse",
  lumia: "Lúmia",
  ziper: "Code",
  brotim: "Brotim",
  fagulha: "Fox",
  quina: "Quina",
  molin: "Molin",
  marola: "Marola",
  pirua: "Piruá",
  malha: "Malha",
  dobra: "Dobra",
};
export type Mascot = keyof typeof mascots;
export type Preferences = Record<keyof typeof traits, number> & {
  version: 1;
  name: string;
  mascot: Mascot;
  style: "cartoon" | "pixel"; // leitura de perfis v1 antigos
  scene: keyof typeof scenes;
  voice: keyof typeof voices;
  celebration: keyof typeof celebrations;
};
export const quartet: Mascot[] = ["rebim", "tamu", "ziper", "fagulha"];
export const displayOrder = [
  ...quartet,
  ...(Object.keys(mascots) as Mascot[]).filter((id) => !quartet.includes(id)),
];
export function currentPet(p?: Preferences | null): Preferences {
  if (!p) return defaults();
  const old: Partial<Record<Mascot, string>> = {
    rebim: "Rebim",
    tamu: "Tamu",
    ziper: "Zíper",
    fagulha: "Fagulha",
  };
  return { ...p, style: "cartoon", name: p.name === old[p.mascot] ? mascots[p.mascot] : p.name };
}
export const validPet = new Ajv().compile<Preferences>(schema.components.schemas.PetPreferences);
export const catalog = {
  rebim: {
    description: "Robô metódico, organiza uma peça por vez.",
    tone: "Direto e preciso",
    scene: "studio",
    celebration: "nod",
    energy: 1,
    curiosity: 2,
    humor: 0,
    focus: 3,
    warmth: 1,
    boldness: 1,
    frequency: 1,
    intensity: 1,
  },
  tamu: {
    description: "Ratinho do campo, escuta de orelhas abertas.",
    tone: "Curioso e gentil",
    scene: "valley",
    celebration: "bounce",
    energy: 2,
    curiosity: 3,
    humor: 1,
    focus: 1,
    warmth: 3,
    boldness: 1,
    frequency: 2,
    intensity: 2,
  },
  lumia: {
    description: "Dragão de maré, procura caminhos improváveis.",
    tone: "Imaginativo e confiante",
    scene: "lagoon",
    celebration: "sparkle",
    energy: 2,
    curiosity: 3,
    humor: 2,
    focus: 1,
    warmth: 2,
    boldness: 3,
    frequency: 2,
    intensity: 3,
  },
  ziper: {
    description: "Fantasma de terminal, improvisa no ritmo do código.",
    tone: "Breve e bem-humorado",
    scene: "orbit",
    celebration: "bounce",
    energy: 3,
    curiosity: 1,
    humor: 3,
    focus: 2,
    warmth: 1,
    boldness: 3,
    frequency: 3,
    intensity: 3,
  },
  brotim: {
    description: "Broto de bancada, cultiva propostas pequenas.",
    tone: "Paciente e otimista",
    scene: "valley",
    celebration: "nod",
    energy: 1,
    curiosity: 3,
    humor: 1,
    focus: 1,
    warmth: 3,
    boldness: 1,
    frequency: 1,
    intensity: 2,
  },
  fagulha: {
    description: "Raposa de circuito, fareja riscos cedo.",
    tone: "Ágil e crítica",
    scene: "studio",
    celebration: "bounce",
    energy: 3,
    curiosity: 3,
    humor: 1,
    focus: 3,
    warmth: 1,
    boldness: 3,
    frequency: 2,
    intensity: 3,
  },
  quina: {
    description: "Estrela viajante, aproxima ideias distantes.",
    tone: "Sonhadora e expansiva",
    scene: "orbit",
    celebration: "sparkle",
    energy: 2,
    curiosity: 3,
    humor: 2,
    focus: 1,
    warmth: 2,
    boldness: 3,
    frequency: 2,
    intensity: 2,
  },
  molin: {
    description: "Mecanismo de corda, testa uma hipótese por vez.",
    tone: "Prático e perseverante",
    scene: "studio",
    celebration: "bounce",
    energy: 2,
    curiosity: 2,
    humor: 1,
    focus: 3,
    warmth: 2,
    boldness: 2,
    frequency: 1,
    intensity: 2,
  },
  marola: {
    description: "Polvo de recife, explora vários caminhos.",
    tone: "Flexível e acolhedora",
    scene: "lagoon",
    celebration: "sparkle",
    energy: 1,
    curiosity: 3,
    humor: 1,
    focus: 1,
    warmth: 3,
    boldness: 2,
    frequency: 2,
    intensity: 2,
  },
  pirua: {
    description: "Ave de topete, avista o próximo passo.",
    tone: "Atento e animado",
    scene: "valley",
    celebration: "bounce",
    energy: 3,
    curiosity: 2,
    humor: 2,
    focus: 2,
    warmth: 2,
    boldness: 3,
    frequency: 3,
    intensity: 3,
  },
  malha: {
    description: "Rede de dados, conecta causas e efeitos.",
    tone: "Analítica e reservada",
    scene: "orbit",
    celebration: "sparkle",
    energy: 1,
    curiosity: 2,
    humor: 0,
    focus: 3,
    warmth: 1,
    boldness: 2,
    frequency: 1,
    intensity: 1,
  },
  dobra: {
    description: "Bilhete de papel, resume o essencial.",
    tone: "Serena e concisa",
    scene: "valley",
    celebration: "nod",
    energy: 1,
    curiosity: 1,
    humor: 0,
    focus: 3,
    warmth: 2,
    boldness: 1,
    frequency: 1,
    intensity: 1,
  },
} as const;
export function defaults(mascot: Mascot = "tamu"): Preferences {
  const { tone, description, ...values } = catalog[mascot];
  return { ...values, version: 1, name: mascots[mascot], mascot, style: "cartoon", voice: "auto" };
}
export const stages = ["Primeiro encontro", "Companhia", "Parceria", "Dupla criativa"];
export function stage(count: number) {
  return stages[Number(count >= 10) + Number(count >= 40) + Number(count >= 100)];
}
export const states = {
  idle: "Em espera",
  listen: "Escutando",
  think: "Processando",
  talk: "Respondendo",
  celebrate: "Comemorando",
  error: "Erro",
  offline: "Offline",
  sleep: "Repouso",
};
export const faces = {
  calm: "Tranquilo",
  curious: "Curioso",
  happy: "Feliz",
  thoughtful: "Concentrado",
  oops: "Surpreso",
  closed: "Olhos fechados",
  side: "Olhar de lado",
  wink: "Piscadela",
};
export const motions = { still: "Parado", float: "Flutuar", ...celebrations };
export type Pose = {
  state: keyof typeof states;
  face: keyof typeof faces;
  motion: keyof typeof motions;
};
export const sounds = ["silent"] as const;
export const phaseState: Record<Phase, Pose["state"]> = {
  booting: "sleep",
  idle: "idle",
  listening: "listen",
  recording: "listen",
  requesting: "listen",
  transcribing: "think",
  review: "listen",
  thinking: "think",
  preparing: "talk",
  speaking: "talk",
  offline: "offline",
  error: "error",
};
export function pose(
  p: Preferences,
  state: Pose["state"],
  answer?: { emotion: string; reaction: string },
): Pose {
  const base: Record<Pose["state"], Pose["face"]> = {
    idle: p.humor === 3 ? "wink" : "calm",
    listen: p.curiosity >= 2 ? "curious" : "calm",
    think: p.focus >= 2 ? "thoughtful" : "side",
    talk: p.warmth >= 2 ? "happy" : "calm",
    celebrate: "happy",
    error: "oops",
    offline: "closed",
    sleep: "closed",
  };
  let face = base[state];
  let motion: Pose["motion"] =
    state === "celebrate"
      ? p.celebration
      : state === "listen"
        ? "float"
        : state === "think"
          ? "nod"
          : state === "talk"
            ? "bounce"
            : "still";
  if (answer && state === "talk") {
    const { emotion, reaction } = answer;
    face =
      emotion === "happy" || emotion === "thoughtful" || emotion === "curious" ? emotion : "calm";
    motion =
      Object.hasOwn(celebrations, reaction) && p.boldness >= 2
        ? (reaction as Preferences["celebration"])
        : "nod";
  }
  return { state, face, motion: p.intensity === 0 ? "still" : motion };
}
export const cooldown = [0, 60000, 30000, 15000];
export function idlePose(p: Preferences, elapsed: number, reduced: boolean): Pose {
  const normal = pose(p, "idle");
  const interval = cooldown[p.frequency];
  if (!interval || reduced || !p.intensity) return normal;
  if (elapsed >= 180000) return pose(p, "sleep");
  const index = Math.floor(elapsed / interval);
  if (!index || elapsed % interval >= 900) return normal;
  const face =
    index % 2 === 1 ? (p.curiosity >= 2 ? "side" : "closed") : p.humor >= 2 ? "wink" : "curious";
  return { ...normal, face, motion: index % 2 === 0 ? "nod" : "still" };
}
