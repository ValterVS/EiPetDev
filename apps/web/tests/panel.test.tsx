import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Consumption } from "../app/history";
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
const id = "39179c87-f479-458e-bb29-901139dc3400";
const createdAt = "2026-12-23T12:00:00Z";
const idea = {
  id,
  version: 1,
  turns: 1,
  stage: "new",
  title: "Oi",
  original: "Olá",
  createdAt,
  updatedAt: createdAt,
  memory: {
    goal: "Olá",
    audience: "",
    problem: "",
    solution: "",
    differences: "",
    risks: "",
    hypotheses: "",
    decisions: "",
    pending: "",
    next: "Tente",
  },
};
const turn = {
  idea,
  item: {
    id,
    createdAt,
    source: "text",
    mode: "idea",
    text: "Olá",
    analysis: reply.value,
    metrics: reply.metrics,
  },
};
const accounting = {
  limitMicroUsd: 0,
  availableMicroUsd: 0,
  committedMicroUsd: 0,
  completedMicroUsd: 0,
  reservedMicroUsd: 0,
  uncertainMicroUsd: 0,
  evaluationCap: 0,
  transcriptionCap: 0,
  groups: [],
  operations: [],
};
const speak = vi.fn();
beforeEach(() => {
  vi.useFakeTimers();
  speak.mockReset();
  evaluate.mockReset().mockImplementation(() => Promise.resolve(Response.json(turn)));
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
      if (path === "turns") return evaluate(init);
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
      if (path === "ideas") return Response.json([]);
      if (path === "accounting") return Response.json(accounting);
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
  expect(screen.getAllByText("Tudo bem?")).toHaveLength(2);
  act(() => utterance.onend());
  expect(phase()).toBe("Em espera");
  expect(evaluate.mock.calls[0][0].body).toBe(
    JSON.stringify({
      text: "Olá",
      source: "text",
      ideaId: null,
      version: 0,
      temporary: false,
      session: null,
    }),
  );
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
  expect(screen.getAllByText("Tudo bem?")).toHaveLength(2);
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

it("continua a ideia sem reenviar todo o histórico e aceita fala longa", async () => {
  await submit();
  await advance(600);
  click("Interromper fala");
  const speech = "Vamos investigar os riscos. ".repeat(25);
  evaluate.mockResolvedValueOnce(
    Response.json({
      idea: { ...idea, version: 2, turns: 2 },
      item: { ...turn.item, id: crypto.randomUUID(), analysis: { ...reply.value, speech } },
    }),
  );
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Detalhe" } });
  click("Avaliar");
  await advance(600);
  expect(JSON.parse(evaluate.mock.calls[1][0].body)).toMatchObject({
    ideaId: id,
    version: 1,
    session: null,
  });
  expect(screen.getAllByRole("article")).toHaveLength(2);
  const utterance = speak.mock.calls[1][0];
  act(() => utterance.onstart());
  await advance(46000);
  expect(phase()).toBe("Falando");
  click("Interromper fala");
  expect(phase()).toBe("Em espera");
});
it("mudo mantém o diálogo em texto", async () => {
  fireEvent.click(screen.getByRole("switch", { name: "Silenciar" }));
  await submit();
  await advance(600);
  expect(speak).not.toHaveBeenCalled();
  expect(screen.getByRole("article")).toBeTruthy();
});
it("pesquisa e filtra a biblioteca", async () => {
  await advance(600);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "jardim" } });
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "archived" } });
  await advance(10);
  expect(fetchMock.mock.calls.some(([url]) => url.includes("q=jardim&stage=archived"))).toBe(true);
});
it.each([50, 80, 100])("alerta ao atingir %i por cento do orçamento", async (percent) => {
  await advance(600);
  render(
    <Consumption
      data={{
        ...accounting,
        limitMicroUsd: 1000000,
        committedMicroUsd: percent * 10000,
        availableMicroUsd: 1000000 - percent * 10000,
      }}
    />,
  );
  expect(screen.getByRole("alert").textContent).toContain(`${percent}%`);
});
