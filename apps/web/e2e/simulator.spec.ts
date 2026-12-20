import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("status")).toHaveText("Em espera");
  await expect(page.getByText("API conectada")).toBeVisible();
});
test("usa a API local e mostra os estados até retornar à espera", async ({ page }) => {
  const status = page.getByRole("status");
  await page.getByRole("button", { name: "Falar" }).click();
  await expect(status).toHaveText("Ouvindo");
  await page.getByLabel("Transcrição simulada").fill("Tenho uma ideia");
  const response = page.waitForResponse(
    (r) => r.url().endsWith("/api/v1/interactions") && r.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Enviar" }).click();
  await expect(status).toHaveText("Pensando");
  const result = await response;
  expect(result.status()).toBe(200);
  const reply = await result.json();
  expect(reply.emotion).toBe("curious");
  await expect(status).toHaveText("Falando");
  await expect(page.getByText(reply.speech, { exact: true })).toBeVisible();
  await expect(status).toHaveText("Em espera");
  await expect(page.getByRole("listitem")).toHaveCount(5);
});
test("API indisponível e recuperação por reinício", async ({ page }) => {
  await page.route("**/api/v1/interactions", (route) => route.abort());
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
  expect(box.width / box.height).toBeCloseTo(1.5, 2);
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
