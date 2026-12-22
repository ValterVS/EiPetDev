import type { Metrics, Reply } from "./api";
export const labels = {
  booting: "Iniciando",
  offline: "Offline",
  idle: "Em espera",
  listening: "Ouvindo",
  requesting: "Permissão",
  recording: "Gravando",
  transcribing: "Transcrevendo",
  review: "Revisar",
  thinking: "Avaliando",
  preparing: "Preparando voz",
  speaking: "Falando",
  error: "Erro",
} as const;
export type Phase = keyof typeof labels;
export type Device = {
  phase: Phase;
  draft: string;
  voice?: boolean;
  audio?: Blob;
  reply?: Reply;
  metrics?: Metrics;
  error?: string;
  notice?: string;
};
export const initial: Device = { phase: "booting", draft: "" };
export type Event =
  | {
      type:
        | "restart"
        | "ready"
        | "talk"
        | "submit"
        | "play"
        | "offline"
        | "online"
        | "simulate"
        | "record"
        | "authorized"
        | "cancel";
    }
  | { type: "edit" | "transcribed"; text: string }
  | { type: "recorded"; audio: Blob }
  | { type: "received"; reply: Reply; metrics?: Metrics }
  | { type: "failed" | "finish"; message?: string };

export function transition(state: Device, event: Event): Device {
  const { phase, draft, voice } = state;
  const editable = ["idle", "listening", "review", "error"].includes(phase);
  switch (event.type) {
    case "restart":
      return { ...initial };
    case "offline":
      return { phase: "offline", draft, voice };
    case "online":
      return phase === "offline" ? { phase: "booting", draft, voice } : state;
    case "simulate":
      return phase === "offline"
        ? state
        : { phase: "error", draft, voice, error: "Erro simulado. Tente novamente." };
    case "ready":
      return phase === "booting" ? { phase: "idle", draft, voice } : state;
    case "cancel":
      return phase === "offline" ? state : { phase: "idle", draft, voice };
    case "talk":
    case "edit":
      return editable
        ? {
            phase: voice ? "review" : "listening",
            voice,
            draft: event.type === "edit" ? Array.from(event.text).slice(0, 1000).join("") : draft,
          }
        : state;
    case "record":
      return editable ? { phase: "requesting", draft, voice } : state;
    case "authorized":
      return phase === "requesting" ? { ...state, phase: "recording" } : state;
    case "recorded":
      return phase === "recording" ? { phase: "transcribing", audio: event.audio, draft } : state;
    case "transcribed":
      return phase === "transcribing" ? { phase: "review", draft: event.text, voice: true } : state;
    case "submit":
      return (phase === "listening" || phase === "review") && draft.trim()
        ? { phase: "thinking", draft, voice }
        : state;
    case "received":
      return phase === "thinking"
        ? { phase: "preparing", draft: "", reply: event.reply, metrics: event.metrics }
        : state;
    case "play":
      return phase === "preparing" ? { ...state, phase: "speaking" } : state;
    case "finish":
      return phase === "speaking" || phase === "preparing"
        ? { ...state, phase: "idle", notice: event.message }
        : state;
    case "failed":
      return ["thinking", "transcribing", "recording", "requesting"].includes(phase)
        ? {
            phase: "error",
            draft,
            voice,
            error: event.message ?? "Falha na comunicação. Verifique a API e tente novamente.",
          }
        : state;
  }
}
