import { expect, it } from "vitest";
import type { Reply } from "../app/api";
import { type Device, initial, transition } from "../app/machine";

const idle = transition(initial, { type: "ready" });
const reply: Reply = {
  speech: "Oi!",
  title: "Olá",
  emotion: "happy",
  reaction: "bounce",
  nextState: "idle",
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
  const speaking = transition(thinking, { type: "received", reply });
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
  expect(transition(idle, { type: "edit", text: "🐈".repeat(281) }).draft).toBe("🐈".repeat(280));
});
