import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Panel from "../app/page";

const fetchMock = vi.fn();
const evaluate = vi.fn();
const phase = () => screen.getByRole("status").textContent;
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const reply = {
  value: {
    title: "Oi",
    summary: "Resumo",
    assessment: "Boa pergunta",
    strengths: ["Teste"],
    risks: ["Risco"],
    hypotheses: ["Hipótese"],
    nextAction: "Tente",
    question: null,
    speech: "Tudo bem?",
    emotion: "happy",
    reaction: "bounce",
  },
  metrics: {
    provider: "simulated",
    model: "sample",
    latencyMs: 1,
    inputTokens: null,
    outputTokens: null,
    costMicroUsd: 0,
  },
};
const speak = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  speak.mockReset();
  evaluate.mockReset().mockResolvedValue(Response.json(reply));
  vi.stubGlobal("SpeechSynthesisUtterance", class {});
  vi.stubGlobal("speechSynthesis", {
    getVoices: () => [{ lang: "pt-BR", localService: true }],
    speak,
    cancel: vi.fn(),
  });
  vi.stubGlobal(
    "fetch",
    fetchMock.mockReset().mockImplementation(async (url: string, init: RequestInit) => {
      const path = new URL(url).pathname.split("/").at(-1);
      if (path === "evaluations") return evaluate(init);
      if (path === "capabilities")
        return Response.json({
          provider: "simulated",
          external: false,
          evaluation: "idea",
          transcription: "mock",
          serverSpeech: false,
          evaluationReserve: 0,
          transcriptionReserve: 0,
        });
      if (path === "settings") return Response.json({ historyEnabled: true });
      if (path === "history") return Response.json([]);
      if (path === "usage")
        return Response.json({ limitMicroUsd: 0, uncertainMicroUsd: 0, committedMicroUsd: 0 });
      return Response.json({ status: "UP" });
    }),
  );
  render(<Panel />);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
async function submit() {
  expect(phase()).toBe("Iniciando");
  await advance(550);
  expect(phase()).toBe("Em espera");
  click("Escrever");
  expect(phase()).toBe("Ouvindo");
  expect(document.activeElement).toBe(screen.getByRole("textbox"));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Olá" } });
  click("Avaliar");
  expect(phase()).toBe("Avaliando");
}
it("sincroniza com eventos reais da interface de síntese", async () => {
  await submit();
  await advance(550);
  expect(phase()).toBe("Preparando voz");
  const utterance = speak.mock.calls[0][0];
  expect(utterance.voice.lang).toBe("pt-BR");
  act(() => utterance.onstart());
  await advance(2300);
  expect(phase()).toBe("Falando");
  expect(screen.getByText("Tudo bem?")).toBeTruthy();
  act(() => utterance.onend());
  expect(phase()).toBe("Em espera");
  expect(evaluate.mock.calls[0][0].body).toBe(JSON.stringify({ text: "Olá", source: "text" }));
});
it.each(["rede", "contrato"])("mostra erro em falha de %s", async (type) => {
  if (type === "rede") evaluate.mockRejectedValueOnce(new Error("offline"));
  else evaluate.mockResolvedValueOnce(Response.json({ value: "incompleto" }));
  await submit();
  await advance(650);
  expect(phase()).toBe("Erro");
  expect(screen.getByText("API indisponível")).toBeTruthy();
});
it("bloqueia a interação e suspende sondagens offline", async () => {
  await advance(550);
  fireEvent.click(screen.getByRole("switch", { name: "Modo offline" }));
  expect(phase()).toBe("Offline");
  expect(screen.getByRole("textbox").hasAttribute("disabled")).toBe(true);
  const count = fetchMock.mock.calls.length;
  await advance(11000);
  expect(fetchMock).toHaveBeenCalledTimes(count);
});
it("cancela o pedido e apaga a frase durante reinício", async () => {
  evaluate.mockReturnValueOnce(new Promise(() => {}));
  await submit();
  click("Reiniciar");
  expect(evaluate.mock.calls[0][0].signal.aborted).toBe(true);
  await advance(1000);
  expect(phase()).toBe("Em espera");
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("");
});
it("degrada para texto sem suporte a voz", async () => {
  vi.stubGlobal("speechSynthesis", undefined);
  await submit();
  await advance(600);
  expect(screen.getByText(/Voz sintetizada indisponível/)).toBeTruthy();
  expect(screen.getByText("Tudo bem?")).toBeTruthy();
  expect(phase()).toBe("Em espera");
});
it("interrompe fala e descarta eventos tardios", async () => {
  await submit();
  await advance(600);
  const utterance = speak.mock.calls[0][0];
  act(() => utterance.onstart());
  click("Interromper fala");
  act(() => utterance.onstart());
  expect(phase()).toBe("Em espera");
  expect(window.speechSynthesis.cancel).toHaveBeenCalled();
});
