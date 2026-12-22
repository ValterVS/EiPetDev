import { expect, it } from "vitest";
import type { Reply } from "../app/api";
import { type Device, initial, transition } from "../app/machine";

const idle = transition(initial, { type: "ready" });
const reply: Reply = {
  speech: "Oi!",
  title: "Olá",
  emotion: "happy",
  reaction: "bounce",
  summary: "Resumo",
  assessment: "Avaliação",
  strengths: ["Teste"],
  risks: ["Risco"],
  hypotheses: ["Hipótese"],
  nextAction: "Tente",
  question: null,
};
const listening = transition(idle, { type: "edit", text: "oi" });
const thinking = transition(listening, { type: "submit" });

it("percorre o ciclo e mantém a última resposta em espera", () => {
  expect([initial.phase, idle.phase, listening.phase, thinking.phase]).toEqual([
    "booting",
    "idle",
    "listening",
    "thinking",
  ]);
  const preparing = transition(thinking, { type: "received", reply });
  expect(preparing.phase).toBe("preparing");
  const speaking = transition(preparing, { type: "play" });
  expect(speaking.phase).toBe("speaking");
  expect(transition(speaking, { type: "finish" })).toEqual({ ...idle, reply });
});
it("ignora envio vazio e envio duplicado", () => {
  const empty = transition(idle, { type: "edit", text: "  " });
  expect(transition(empty, { type: "submit" })).toBe(empty);
  expect(transition(thinking, { type: "submit" })).toBe(thinking);
});
it.each(["restart", "offline", "simulate"] as const)("ignora resposta atrasada após %s", (type) => {
  const device: Device = transition(thinking, { type });
  expect(transition(device, { type: "received", reply })).toBe(device);
});
it("não escuta offline e reinicializa ao conectar", () => {
  const offline = transition(idle, { type: "offline" });
  expect(transition(offline, { type: "talk" })).toBe(offline);
  expect(transition(offline, { type: "online" })).toEqual(initial);
});
it("preserva a frase na falha e aceita nova tentativa", () => {
  const failure = transition(thinking, { type: "failed" });
  expect(failure.phase).toBe("error");
  expect(transition(failure, { type: "talk" })).toEqual(listening);
});
it("limita por pontos de código", () => {
  expect(transition(idle, { type: "edit", text: "🐈".repeat(1001) }).draft).toBe("🐈".repeat(1000));
});

it("não avalia transcrição sem revisão explícita", () => {
  const pending = transition(idle, { type: "record" });
  const recording = transition(pending, { type: "authorized" });
  const transcribing = transition(recording, { type: "recorded", audio: new Blob() });
  const review = transition(transcribing, { type: "transcribed", text: "oi" });
  expect(review.phase).toBe("review");
  expect(review.audio).toBeUndefined();
  expect(transition(review, { type: "edit", text: "outra ideia" }).phase).toBe("review");
  expect(transition(review, { type: "submit" }).phase).toBe("thinking");
});
