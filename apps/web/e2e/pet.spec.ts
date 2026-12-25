import { expect, test } from "@playwright/test";

test("compara os 12 personagens nos dois lados por teclado, sem API, em desktop e celular", async ({
  page,
}) => {
  const api: string[] = [];
  await page.route("**/api/**", (r) => {
    api.push(r.request().url());
    return r.abort();
  });
  await page.goto("/mascotes");
  await expect(page.getByRole("heading", { name: "Estúdio de mascotes" })).toBeVisible();
  const frames = page.locator("figure .scene");
  await expect(frames).toHaveCount(2);
  const box = await frames.first().boundingBox();
  expect([box?.width, box?.height]).toEqual([320, 240]);
  await expect(page.locator(".choose")).toHaveText(["Debug", "Mouse", "Code", "Fox"]);
  await page.getByRole("button", { name: "Ver todos (12)" }).click();
  for (const side of ["A", "B"]) {
    await page.getByRole("button", { name: new RegExp(`Editar ${side}`) }).click();
    for (const [n, id] of [
      "rebim",
      "tamu",
      "ziper",
      "fagulha",
      "lumia",
      "brotim",
      "quina",
      "molin",
      "marola",
      "pirua",
      "malha",
      "dobra",
    ].entries()) {
      const b = page.locator(".choose").nth(n);
      await b.focus();
      await page.keyboard.press("Enter");
      await expect(b).toHaveAttribute("aria-pressed", "true");
      await expect(frames.nth(side === "A" ? 0 : 1)).toHaveAttribute("data-id", id);
    }
  }
  await page.getByRole("button", { name: "Escutando" }).click();
  await page.getByLabel("Cenário").selectOption("lagoon");
  await page.getByLabel("Expressão").selectOption("curious");
  await page.getByRole("combobox", { name: "Animação", exact: true }).selectOption("bounce");
  await expect(frames.first()).toHaveAttribute("data-face", "curious");
  await expect(frames.last()).toHaveAttribute("data-scene", "lagoon");
  await expect(frames.first()).toHaveAttribute("data-motion", "bounce");
  await page.getByRole("button", { name: "Pausar animação" }).click();
  await expect(page.getByText("Em pausa")).toBeVisible();
  await page.getByRole("button", { name: "Individual" }).click();
  await expect(frames).toHaveCount(1);
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.getByRole("button", { name: "Retomar animação" }).click();
  await expect(frames.locator(".actor")).not.toHaveAttribute("transform", /.+/);
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360);
  expect(api).toEqual([]);
});

test("personalização sem backend continua na aba", async ({ page }) => {
  await page.route("**/api/**", (r) => r.abort());
  await page.goto("/");
  await expect(page.getByText("API indisponível")).toBeVisible();
  await page.getByRole("button", { name: /Personalizar/ }).click();
  await page.locator(".cast button").first().click();
  await expect(page.locator(".screen .scene")).toHaveAttribute("data-id", "rebim");
  await page.locator(".cast button").filter({ hasText: "Marola" }).click();
  await expect(page.locator(".screen .scene")).toHaveAttribute("data-id", "marola");
  await expect(page.getByRole("button", { name: "Salvar preferências" })).toBeDisabled();
});

test("salva e apaga perfil e vínculo separadamente, respeita o histórico", async ({
  page,
  request,
}) => {
  const path = "http://127.0.0.1:8090/api/v3/pet";
  await request.delete(`${path}/bond`);
  await page.goto("/");
  const prefs = page.locator("#mascote");
  await expect(prefs).toContainText("0 pontos");
  await prefs.getByRole("button", { name: /Personalizar/ }).click();
  await prefs.locator(".cast button").nth(2).click();
  await prefs.getByLabel("Nome do mascote").fill("Luz");
  await expect(prefs.getByLabel("Estilo")).toHaveCount(0);
  await prefs.getByRole("combobox", { name: "Fala", exact: true }).selectOption("text");
  await prefs.locator("summary").click();
  await prefs.getByRole("slider", { name: "Energia" }).press("Home");
  await prefs.getByRole("button", { name: "Salvar preferências" }).click();
  await expect(prefs).toContainText("Preferências salvas.");
  expect((await (await request.get(path)).json()).preferences.energy).toBe(0);
  await prefs.screenshot({ path: "test-results/personalizar.png" });
  await page.reload();
  await expect(prefs).toContainText("Luz");
  await expect(page.locator(".screen .scene")).toHaveAttribute("data-style", "cartoon");
  const saved = page.getByLabel("Salvar histórico neste computador");
  await expect(saved).toBeChecked();
  async function submit() {
    await page.getByLabel("Texto da ideia").fill("Um laboratório para trocar ideias");
    await page.getByRole("button", { name: "Avaliar" }).click();
    await expect(page.getByRole("status")).toHaveText("Avaliando");
    await expect(page.getByRole("status")).toHaveText("Em espera");
  }
  await submit();
  await expect(prefs).toContainText("1 ponto");
  await saved.click();
  await expect(saved).not.toBeChecked();
  await submit();
  expect((await (await request.get(path)).json()).bond).toBe(1);
  await saved.click();
  await expect(saved).toBeChecked();
  await prefs.getByRole("button", { name: /Personalizar/ }).click();
  page.on("dialog", (d) => d.accept());
  await prefs.getByRole("button", { name: "Zerar vínculo" }).click();
  await expect(prefs).toContainText("0 pontos");
  await expect(prefs).toContainText("Luz");
  await prefs.getByRole("button", { name: "Excluir personalização" }).click();
  await expect(prefs).toContainText("Personalização excluída.");
  await page.reload();
  await expect(prefs).toContainText("Mouse");
  expect((await (await request.get(path)).json()).preferences).toBeNull();
});
