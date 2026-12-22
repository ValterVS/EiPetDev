import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    let current: SpeechSynthesisUtterance | undefined;
    Object.defineProperty(window, "speechSynthesis", {
      value: {
        getVoices: () => [],
        cancel: () => {
          current = undefined;
        },
        speak: (item: SpeechSynthesisUtterance) => {
          current = item;
          item.onstart?.(new Event("start") as SpeechSynthesisEvent);
        },
      },
    });
    Object.assign(window, {
      completeSpeech: () => current?.onend?.(new Event("end") as SpeechSynthesisEvent),
    });
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: async () => {
          const context = new AudioContext();
          const oscillator = context.createOscillator();
          const sink = context.createMediaStreamDestination();
          oscillator.connect(sink);
          oscillator.start();
          await context.resume();
          return sink.stream;
        },
      },
    });
    const original = MediaRecorder.prototype.start;
    MediaRecorder.prototype.start = function (interval) {
      this.addEventListener("dataavailable", (event) => {
        if (event.data.size > 0) document.body.dataset.chunk = "received";
      });
      original.call(this, interval);
    };
  });
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Em espera");
  await expect(page.getByText("API conectada")).toBeVisible();
});
test("usa a API local e mostra os estados até retornar à espera", async ({ page }) => {
  const status = page.getByRole("status");
  await page.getByRole("button", { name: "Escrever" }).click();
  await expect(status).toHaveText("Ouvindo");
  await page.getByLabel("Texto da ideia").fill("Tenho uma ideia");
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/v2/evaluations") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Avaliar" }).click();
  await expect(status).toHaveText("Avaliando");
  const result = await response;
  expect(result.status()).toBe(200);
  const { value: reply, metrics } = await result.json();
  expect(metrics.provider).toBe("simulated");
  expect(reply.emotion).toBe("curious");
  await expect(status).toHaveText("Falando");
  await expect(page.getByText(reply.speech, { exact: true })).toBeVisible();
  await page.evaluate(() => Reflect.get(window, "completeSpeech")());
  await expect(status).toHaveText("Em espera");
  await expect(page.locator(".history ol li")).toHaveCount(6);
});
test("API indisponível e recuperação por reinício", async ({ page }) => {
  await page.route("**/api/v2/evaluations", (route) => route.abort());
  await page.getByRole("textbox").fill("Olá");
  await page.getByRole("textbox").press("Enter");
  await expect(page.getByRole("status")).toHaveText("Erro");
  await expect(page.getByText("API indisponível")).toBeVisible();
  await page.getByRole("button", { name: "Reiniciar" }).click();
  await expect(page.getByRole("status")).toHaveText("Em espera");
});
test("tela móvel, preferências e falhas simuladas", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  const screen = page.locator(".screen");
  const box = await screen.boundingBox();
  if (!box) throw new Error("Tela ausente");
  expect(box.width / box.height).toBeCloseTo(4 / 3, 2);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375);
  await expect(page.locator(".app")).toHaveCSS("color-scheme", "dark");
  await expect(page.locator(".eyes")).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.getByRole("switch", { name: "Reduzir movimento" }).click();
  await expect(page.locator(".eyes")).toHaveCSS("animation-name", "none");
  await page.getByRole("switch", { name: "Modo offline" }).click();
  await expect(page.getByRole("status")).toHaveText("Offline");
  await expect(page.getByRole("textbox")).toBeDisabled();
  await page.getByRole("switch", { name: "Modo offline" }).click();
  await page.getByRole("button", { name: "Simular erro" }).click();
  await expect(page.getByRole("status")).toHaveText("Erro");
});

test("grava sinal sintético, revisa e envia só após confirmação", async ({ page }) => {
  await expect(page.getByText(/Simulado · idea-v2/)).toBeVisible();
  const requests: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "POST") requests.push(request.url());
  });
  await page.getByRole("button", { name: "Gravar" }).click();
  await expect(page.getByRole("status")).toHaveText("Gravando");
  await expect(page.locator("body")).toHaveAttribute("data-chunk", "received");
  await page.getByRole("button", { name: "Parar" }).click();
  await expect(page.getByRole("status")).toHaveText("Transcrevendo");
  await expect(page.getByRole("status")).toHaveText("Revisar");
  await expect(page.getByRole("textbox")).toHaveValue(/regar minhas plantas/);
  expect(requests).toHaveLength(1);
  await page.getByRole("textbox").fill("Lembrar da água");
  await page.getByRole("button", { name: "Avaliar" }).click();
  await expect(page.getByRole("status")).toHaveText("Falando");
  await page.getByRole("button", { name: "Interromper fala" }).click();
  await expect(page.getByRole("status")).toHaveText("Em espera");
  expect(requests).toHaveLength(2);
});
test("salva, reabre detalhes, desativa e apaga com confirmação", async ({ page }) => {
  const saved = page.locator(".saved");
  const enabled = page.getByLabel("Salvar histórico neste computador");
  await expect(enabled).toBeChecked();
  await page.getByRole("switch", { name: "Silenciar" }).click();
  async function submit(text: string) {
    await page.getByRole("textbox").fill(text);
    await page.getByRole("button", { name: "Avaliar" }).click();
    await expect(page.getByRole("status")).toHaveText("Avaliando");
    await expect(page.getByRole("status")).toHaveText("Em espera");
  }
  await submit("Teste de persistência");
  await page.reload();
  await saved.getByText("Teste de persistência", { exact: true }).click();
  await expect(saved.getByText("Próximo passo")).toBeVisible();
  await enabled.click();
  await expect(enabled).not.toBeChecked();
  await page.getByRole("switch", { name: "Silenciar" }).click();
  await submit("Ideia privada");
  await page.reload();
  await expect(saved.getByText(/Novas avaliações não serão salvas/)).toBeVisible();
  await expect(saved.getByText("Ideia privada")).toHaveCount(0);
  await enabled.click();
  await expect(enabled).toBeChecked();
  await saved.getByRole("button", { name: "Excluir ideia" }).first().click();
  await expect(saved.getByRole("button", { name: "Teste de persistência" })).toHaveCount(0);
  await page.getByRole("switch", { name: "Silenciar" }).click();
  await submit("Excluir esta");
  await expect(saved.getByText("Excluir esta")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await saved.getByRole("button", { name: "Excluir tudo" }).click();
  await expect(saved.getByText("Nenhuma ideia nesta página.")).toBeVisible();
});
test("resolução lógica e teclado", async ({ page }) => {
  await page.getByRole("button", { name: "Escala 1:1" }).click();
  const screen = page.locator(".screen");
  const box = await screen.boundingBox();
  expect([box?.width, box?.height]).toEqual([320, 240]);
  await expect(page.getByRole("status")).toHaveCSS("font-size", "12px");
  if (!box) throw new Error("Tela ausente");
  await page.screenshot({
    path: "test-results/display.png",
    clip: { x: Math.round(box.x), y: Math.round(box.y), width: box.width, height: box.height },
  });
  await page.screenshot({ path: "test-results/panel.png", fullPage: true });
  await page.getByRole("button", { name: "Escrever" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("textbox")).toBeFocused();
});
