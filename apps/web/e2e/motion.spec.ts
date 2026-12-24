import { expect, type Locator, test } from "@playwright/test";

const transform = (actor: Locator) => actor.evaluate((el) => getComputedStyle(el).transform);
const elapsed = (actor: Locator) =>
  actor.evaluate((el) => Number(el.getAnimations()[0]?.currentTime));
test.use({ reducedMotion: "no-preference" });

test("abre animado sem clique e continua depois de um ciclo, sem API nem lançamento", async ({
  page,
  request,
}) => {
  const ledger = async () => {
    const response = await request.get("http://127.0.0.1:8090/api/v3/accounting");
    expect(response.ok()).toBeTruthy();
    return response.json();
  };
  const before = await ledger();
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") || new URL(r.url()).hostname !== "127.0.0.1") calls.push(r.url());
  });
  await page.goto("/mascotes");
  await expect(page.getByText("Em movimento", { exact: true })).toBeVisible();
  const scenes = page.locator("figure .scene");
  await expect(scenes).toHaveCount(2);
  for (const scene of await scenes.all()) {
    const actor = scene.locator(".actor");
    await expect(actor).toHaveCSS("animation-play-state", "running");
    await expect(scene.locator(".eyes")).toHaveCSS("animation-name", "pet-blink");
    const start = await transform(actor);
    await expect.poll(() => transform(actor)).not.toBe(start);
  }
  const actor = scenes.last().locator(".actor");
  await expect
    .poll(() =>
      actor.evaluate((el) => el.getAnimations()[0]?.effect?.getComputedTiming().currentIteration),
    )
    .toBeGreaterThanOrEqual(1);
  const start = await transform(actor);
  await expect.poll(() => transform(actor)).not.toBe(start);
  expect(calls).toEqual([]);
  expect(await ledger()).toEqual(before);
});

test("altera o ritmo, congela os quadros, reinicia e respeita os modos estáticos", async ({
  page,
}) => {
  await page.goto("/mascotes");
  const scene = page.locator("figure .scene").last();
  const actor = scene.locator(".actor");
  const duration = () =>
    actor.evaluate((el) => Number(el.getAnimations()[0]?.effect?.getTiming().duration));
  const normal = await duration();
  expect(normal).toBeGreaterThan(0);
  await page.getByRole("slider", { name: "Velocidade" }).press("End");
  await expect.poll(duration).toBeCloseTo(normal / 2);
  await page.getByRole("button", { name: "Pausar animação" }).click();
  await expect
    .poll(() =>
      scene.evaluate((el) =>
        el.getAnimations({ subtree: true }).every((a) => a.playState === "paused" && !a.pending),
      ),
    )
    .toBe(true);
  const frozen = await elapsed(actor);
  expect(frozen).toBeGreaterThan(0);
  await page.waitForTimeout(230);
  expect(await elapsed(actor)).toBe(frozen);
  await page.getByRole("button", { name: "Reiniciar animação" }).click();
  await expect.poll(() => elapsed(actor)).toBe(0);
  await page.getByRole("button", { name: "Retomar animação" }).click();
  await expect.poll(() => elapsed(actor)).toBeGreaterThan(0);
  const intensity = page.getByRole("slider", { name: "Intensidade da animação" });
  const count = () => scene.evaluate((el) => el.getAnimations({ subtree: true }).length);
  await intensity.press("Home");
  await expect.poll(count).toBe(0);
  await intensity.press("End");
  await expect.poll(count).toBeGreaterThan(0);
  await expect(scene).toHaveCSS("--lift", "-6px");
  const motion = page.getByRole("combobox", { name: "Animação", exact: true });
  await motion.selectOption("still");
  await expect.poll(count).toBe(0);
  await motion.selectOption("auto");
  await expect.poll(count).toBeGreaterThan(0);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(count).toBe(0);
  await expect(page.getByText("Movimento reduzido")).toBeVisible();
});

test("anima as partes em cada estado e transita para erro, offline e repouso", async ({ page }) => {
  await page.goto("/mascotes");
  const scenes = page.locator("figure .scene");
  for (const [label, part, name] of [
    ["Escutando", ".cue", "pet-waves"],
    ["Processando", ".dot", "pet-dots"],
    ["Respondendo", ".mouth", "pet-mouth"],
    ["Comemorando", ".actor", "pet-nod"],
    ["Erro", ".actor", "pet-shake"],
    ["Offline", ".actor", "pet-dim"],
    ["Repouso", ".actor", "pet-sleep"],
  ]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    for (const scene of await scenes.all()) {
      await expect(scene.locator(part).first()).toHaveCSS("animation-name", name);
      await expect(scene.locator(".stance")).toHaveCSS("transition-duration", "0.32s");
    }
  }
});

test("compara duas fichas e mantém só os favoritos locais após recarregar", async ({ page }) => {
  await page.goto("/mascotes");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Comparar mascotes").click();
  await expect(button("Editar B · Zíper")).toHaveAttribute("aria-pressed", "true");
  await button("Brotim").press("Enter");
  await button("Editar A · Rebim").press("Space");
  await button("Marola").press("Enter");
  await page.getByLabel("Estilo").selectOption("pixel");
  await expect(page.locator("figure [data-style=pixel]")).toHaveCount(2);
  await expect(page.locator(".sheet h2")).toHaveText([/Marola/, /Brotim/]);
  await expect(page.locator("figure .scene").first()).toHaveAttribute("data-id", "marola");
  await button("Favoritar Marola").press("Space");
  await page.reload();
  await button("Favoritos (1)").click();
  await expect(page.locator(".choose")).toHaveText(["Marola"]);
  await button("Favoritar Marola").click();
  await expect(page.locator(".choose")).toHaveCount(0);
  await button("Favoritos (0)").click();
  await expect(page.locator(".choose")).toHaveCount(12);
  await page.setViewportSize({ width: 320, height: 640 });
  await button("Comparar mascotes").click();
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(320);
});

test("mantém a comparação acessível com armazenamento bloqueado", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new Error("indisponível");
      },
    }),
  );
  await page.goto("/mascotes");
  await expect(page.getByText(/Favoritos apenas nesta aba/)).toBeVisible();
  await page.getByRole("button", { name: "Favoritar Malha" }).click();
  await page.getByRole("button", { name: "Favoritos (1)" }).click();
  await expect(page.locator(".choose")).toHaveText(["Malha"]);
});
