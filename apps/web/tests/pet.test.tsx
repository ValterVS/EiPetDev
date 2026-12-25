import { act, cleanup, renderHook } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import type { Phase } from "../app/machine";
import { profiles } from "../app/mascotes/profiles";
import { sample } from "../app/motion";
import { palettes } from "../app/newcomers";
import {
  catalog,
  currentPet,
  defaults,
  idlePose,
  type Mascot,
  mascots,
  type Pose,
  phaseState,
  pose,
  quartet,
  stage,
  states,
  traits,
  validPet,
} from "../app/pet";
import { Scene } from "../app/scene";
import { usePose } from "../app/use-pet";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const ids = Object.keys(catalog) as Mascot[];
it("serializa os doze perfis com o esquema v1", () => {
  expect(ids).toHaveLength(12);
  for (const id of ids) {
    const p = defaults(id);
    expect(validPet(JSON.parse(JSON.stringify(p)))).toBe(true);
    expect(p.mascot).toBe(id);
  }
});
it("rejeita campos inesperados, versões, cenas e estilos fora do catálogo", () => {
  for (const fields of [
    { version: 2 },
    { name: " " },
    { name: "X".repeat(21) },
    { name: "<img>" },
    { scene: "network" },
    { style: "photo" },
    { sound: "url" },
    { mascot: "__proto__" },
  ])
    expect(validPet({ ...defaults(), ...fields })).toBe(false);
  for (const k of Object.keys(traits))
    for (const n of [-1, 0.1, 4, "1", null])
      expect(validPet({ ...defaults(), [k]: n })).toBe(false);
});
it.each(ids)("renderiza perfis atuais e legados em cartoon de %s em todos os estados", (id) => {
  for (const state of Object.keys(states) as Pose["state"][]) {
    const renders = ["pixel", "cartoon"].map((style) => {
      const p = { ...defaults(id), style: style as "pixel" | "cartoon" };
      return renderToStaticMarkup(<Scene pet={p} look={pose(p, state)} />);
    });
    expect(renders[0]).toContain("geometricPrecision");
    expect(renders[0]).not.toContain("crispEdges");
    expect(renders[1]).toContain("geometricPrecision");
    for (const svg of renders) {
      expect(svg).toContain(`data-state="${state}"`);
      expect(svg).not.toMatch(/<script|<image|href=/);
    }
  }
});
it("aplica limites de ousadia e fallback de emoção e reação", () => {
  const p = defaults("lumia");
  expect(pose(p, "talk", { emotion: "<svg>", reaction: "constructor" })).toMatchObject({
    face: "calm",
    motion: "nod",
  });
  const answer = { emotion: "happy", reaction: "sparkle" };
  expect(pose(p, "talk", answer).motion).toBe("sparkle");
  expect(pose({ ...p, boldness: 0 }, "talk", answer).motion).toBe("nod");
  expect(pose({ ...p, intensity: 0 }, "talk", answer).motion).toBe("still");
  expect(phaseState).toMatchObject({
    recording: "listen",
    review: "listen",
    transcribing: "think",
    error: "error",
    offline: "offline",
    preparing: "talk",
    booting: "sleep",
  });
});
it("muda de fase só nos marcos explicados", () => {
  expect([0, 9, 10, 39, 40, 99, 100, 500].map(stage)).toEqual([
    "Primeiro encontro",
    "Primeiro encontro",
    "Companhia",
    "Companhia",
    "Parceria",
    "Parceria",
    "Dupla criativa",
    "Dupla criativa",
  ]);
});
it("respeita o intervalo, a desativação e a redução de movimento", () => {
  const p = defaults();
  expect(idlePose(p, 29999, false)).toEqual(pose(p, "idle"));
  expect(idlePose(p, 30000, false).face).toBe("side");
  expect(idlePose(p, 30900, false)).toEqual(pose(p, "idle"));
  expect(idlePose(p, 180000, false).state).toBe("sleep");
  expect(idlePose(p, 180000, true).state).toBe("idle");
  expect(idlePose({ ...p, frequency: 0 }, 180000, false).state).toBe("idle");
});
it("em repouso não acessa rede, alto-falante ou reservas e cede à operação ativa", () => {
  vi.useFakeTimers();
  const network = vi.fn(),
    speak = vi.fn();
  vi.stubGlobal("fetch", network);
  vi.stubGlobal("speechSynthesis", { speak });
  const p = defaults("ziper");
  const hook = renderHook((phase: Phase) => usePose(p, { phase, draft: "" }, false, true, false), {
    initialProps: "idle" as Phase,
  });
  act(() => vi.advanceTimersByTime(15000));
  expect(hook.result.current.face).toBe("closed");
  act(() => vi.advanceTimersByTime(165000));
  expect(hook.result.current.state).toBe("sleep");
  for (const phase of ["recording", "thinking", "speaking", "offline"] as const) {
    hook.rerender(phase);
    act(() => vi.advanceTimersByTime(90000));
    expect(hook.result.current.state).toBe(phaseState[phase]);
  }
  expect(network).not.toHaveBeenCalled();
  expect(speak).not.toHaveBeenCalled();
});

it("distingue 12 identidades, 36 alternativas e 12 paletas", () => {
  const names = Object.values(mascots) as string[];
  expect(Object.keys(profiles)).toEqual(ids);
  for (const id of ids) {
    const p = profiles[id];
    expect(p.alternatives).toHaveLength(3);
    names.push(...p.alternatives);
    expect(p.say).toMatch(/[A-ZÁÍÚ]/);
    for (const color of palettes[id]) expect(color).toMatch(/^#[a-f0-9]{6}$/);
  }
  expect(new Set(names).size).toBe(48);
  expect(new Set(Object.values(palettes).map((p) => p.join())).size).toBe(12);
});
it("oferece pose estática para cada candidato mesmo em prévia automática", () => {
  for (const id of ids) {
    const pet = { ...defaults(id), intensity: 0 };
    for (const state of Object.keys(states) as Pose["state"][]) {
      const svg = renderToStaticMarkup(<Scene pet={pet} look={pose(pet, state)} automatic />);
      expect(svg).toContain('data-motion="still"');
    }
  }
});

it("mantém IDs, apelidos e perfis legados, exibindo apenas cartoon", () => {
  expect(quartet.map((id) => mascots[id])).toEqual(["Debug", "Mouse", "Code", "Fox"]);
  for (const [i, id] of quartet.entries()) {
    const old = {
      ...defaults(id),
      style: "pixel" as const,
      name: ["Rebim", "Tamu", "Zíper", "Fagulha"][i],
    };
    expect(validPet(old)).toBe(true);
    expect(currentPet(old)).toMatchObject({ mascot: id, name: mascots[id], style: "cartoon" });
    expect(currentPet({ ...old, name: "Mimo" }).name).toBe("Mimo");
    expect(old.style).toBe("pixel");
  }
});
it.each(quartet)("respira, pisca e articula com amplitude crescente em %s", (id) => {
  const energy = defaults(id).energy;
  let previous = 0;
  for (const intensity of [1, 2, 3]) {
    const samples = Array.from({ length: 500 }, (_, i) =>
      sample(i / 60, "breathe", energy, intensity),
    );
    const range = (k: "y" | "mouth" | "blink" | "breath" | "gaze") =>
      Math.max(...samples.map((f) => f[k])) - Math.min(...samples.map((f) => f[k]));
    expect(range("y")).toBeGreaterThan(previous + 1);
    previous = range("y");
    expect(range("blink")).toBeGreaterThan(0.85);
    expect(range("mouth")).toBeGreaterThan(0.8);
    expect(range("breath")).toBeGreaterThan(0.04);
    expect(range("gaze")).toBeGreaterThan(2);
  }
});
