import type { Reply } from "./api";

export const labels = {
  booting: "Iniciando",
  offline: "Offline",
  idle: "Em espera",
  listening: "Ouvindo",
  thinking: "Pensando",
  speaking: "Falando",
  error: "Erro",
} as const;

export type Phase = keyof typeof labels;
export type Device = {
  phase: Phase;
  draft: string;
  reply?: Reply;
  error?: string;
};
export const initial: Device = { phase: "booting", draft: "" };
export type Event =
  | {
      type:
        | "restart"
        | "ready"
        | "talk"
        | "submit"
        | "finish"
        | "offline"
        | "online"
        | "simulate"
        | "failed";
    }
  | { type: "edit"; text: string }
  | { type: "received"; reply: Reply };

export function transition(state: Device, event: Event): Device {
  const { phase, draft } = state;
  switch (event.type) {
    case "restart":
      return { ...initial };
    case "offline":
      return { phase: "offline", draft };
    case "online":
      return phase === "offline" ? { phase: "booting", draft } : state;
    case "simulate":
      return phase === "offline"
        ? state
        : { phase: "error", draft, error: "Erro simulado. Tente falar novamente." };
    case "ready":
      return phase === "booting" ? { phase: "idle", draft } : state;
    case "talk":
    case "edit":
      if (!["idle", "listening", "error"].includes(phase)) return state;
      return {
        phase: "listening",
        draft: event.type === "edit" ? Array.from(event.text).slice(0, 280).join("") : draft,
      };
    case "submit":
      return phase === "listening" && draft.trim() ? { phase: "thinking", draft } : state;
    case "received":
      return phase === "thinking" ? { phase: "speaking", draft: "", reply: event.reply } : state;
    case "failed":
      return phase === "thinking"
        ? {
            phase: "error",
            draft,
            error: "Falha na comunicação. Verifique a API e tente novamente.",
          }
        : state;
    case "finish":
      return phase === "speaking" && state.reply
        ? { ...state, phase: state.reply.nextState }
        : state;
  }
}
