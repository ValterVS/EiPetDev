import { act, cleanup, renderHook } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import type { Phase } from "../app/machine";
import {
  catalog,
  defaults,
  idlePose,
  type Mascot,
  type Pose,
  phaseState,
  pose,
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
it("serializa os quatro perfis com o esquema v1", () => {
  expect(ids).toHaveLength(4);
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
it.each(ids)("renderiza ambas as versões de %s em todos os estados", (id) => {
  for (const state of Object.keys(states) as Pose["state"][]) {
    const renders = ["pixel", "cartoon"].map((style) => {
      const p = { ...defaults(id), style: style as "pixel" | "cartoon" };
      return renderToStaticMarkup(<Scene pet={p} look={pose(p, state)} />);
    });
    expect(renders[0]).toContain("crispEdges");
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
