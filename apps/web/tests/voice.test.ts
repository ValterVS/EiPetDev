import { afterEach, expect, it, vi } from "vitest";
import { capture } from "../app/voice";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
function setup(getUserMedia: () => Promise<unknown>) {
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia } });
  vi.stubGlobal(
    "MediaRecorder",
    class {
      static isTypeSupported() {
        return true;
      }
      state = "inactive";
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
      }
    },
  );
}
it.each([
  ["NotAllowedError", "negada"],
  ["NotFoundError", "não encontrado"],
])("trata %s", async (name, text) => {
  const send = vi.fn();
  setup(async () => {
    throw new DOMException("", name);
  });
  capture(send);
  await Promise.resolve();
  expect(send).toHaveBeenCalledWith({ type: "failed", message: expect.stringContaining(text) });
});
it("fecha o microfone mesmo com autorização tardia", async () => {
  const stop = vi.fn();
  const send = vi.fn();
  setup(async () => ({ getTracks: () => [{ stop }] }));
  capture(send).cancel();
  await Promise.resolve();
  expect(stop).toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});
it("desliga a captura antes de 30 segundos", async () => {
  vi.useFakeTimers();
  const stop = vi.fn();
  const send = vi.fn();
  setup(async () => ({ getTracks: () => [{ stop }] }));
  capture(send);
  await vi.advanceTimersByTimeAsync(30000);
  expect(stop).toHaveBeenCalled();
  expect(send).toHaveBeenCalledWith({ type: "authorized" });
});
