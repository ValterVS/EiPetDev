import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import Panel from "../app/page";

const fetchMock = vi.fn();
const phase = () => screen.getByRole("status").textContent;
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    fetchMock.mockReset().mockResolvedValueOnce(Response.json({ status: "UP" })),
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
  click("Falar");
  expect(phase()).toBe("Ouvindo");
  expect(document.activeElement).toBe(screen.getByRole("textbox"));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Olá" } });
  click("Enviar");
  expect(phase()).toBe("Pensando");
}

it("exibe a resposta contratada e volta à espera", async () => {
  fetchMock.mockResolvedValueOnce(
    Response.json({
      title: "Oi",
      speech: "Tudo bem?",
      emotion: "happy",
      reaction: "bounce",
      nextState: "idle",
    }),
  );
  await submit();
  await advance(650);
  expect(phase()).toBe("Falando");
  expect(screen.getByText("Tudo bem?")).toBeTruthy();
  await advance(1700);
  expect(phase()).toBe("Em espera");
  expect(fetchMock.mock.calls[1][1].body).toBe(JSON.stringify({ text: "Olá" }));
});
it.each(["rede", "contrato"])("mostra erro em falha de %s", async (type) => {
  if (type === "rede") fetchMock.mockRejectedValueOnce(new Error("offline"));
  else fetchMock.mockResolvedValueOnce(Response.json({ speech: "incompleto" }));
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
  await advance(11000);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it("cancela o pedido e apaga a frase durante reinício", async () => {
  fetchMock.mockResolvedValueOnce(Response.json({}));
  await submit();
  click("Reiniciar");
  expect(fetchMock.mock.calls[1][1].signal.aborted).toBe(true);
  await advance(1000);
  expect(phase()).toBe("Em espera");
  expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("");
});
