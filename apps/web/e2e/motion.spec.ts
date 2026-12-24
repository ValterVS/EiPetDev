import { expect, type Locator, test } from "@playwright/test";

test.use({ reducedMotion: "no-preference" });
const transform = (node: Locator) => node.getAttribute("transform");
const clock = (scene: Locator) => scene.evaluate((el) => Number(el.getAttribute("data-time")));

async function observe(scenes: Locator) {
  // Mede geometria desenhada e matrizes reais. A presença de classes não basta.
  const stats = await scenes.evaluateAll(async (nodes) => {
    const begin = performance.now();
    const data = nodes.map(() => ({
      tops: [] as number[],
      heights: [] as number[],
      breaths: new Set<string>(),
      gazes: new Set<string>(),
    }));
    const windows = nodes.map(() => Array.from({ length: 5 }, () => new Set<string>()));
    while (performance.now() - begin < 15400) {
      await new Promise(requestAnimationFrame);
      nodes.forEach((node, i) => {
        const actor = node.querySelector(".actor");
        const item = data[i];
        item.tops.push(actor?.getBoundingClientRect().top ?? 0);
        item.heights.push(node.querySelector(".eyes")?.getBoundingClientRect().height ?? 0);
        item.breaths.add(node.querySelector(".pulse")?.getAttribute("transform") ?? "");
        item.gazes.add(node.querySelector(".gaze")?.getAttribute("transform") ?? "");
        windows[i][Math.min(4, Math.floor((performance.now() - begin) / 3000))].add(
          actor?.getAttribute("transform") ?? "",
        );
      });
    }
    return data.map((item, i) => ({
      travel: Math.max(...item.tops) - Math.min(...item.tops),
      blink: Math.min(...item.heights) / Math.max(...item.heights),
      breaths: item.breaths.size,
      gazes: item.gazes.size,
      changes: windows[i].map((s) => s.size),
    }));
  });
  expect(stats).toHaveLength(2);
  for (const item of stats) {
    expect(item.travel).toBeGreaterThan(10);
    expect(item.blink).toBeLessThan(0.6);
    expect(item.breaths).toBeGreaterThan(15);
    expect(item.gazes).toBeGreaterThan(20);
    expect(Math.min(...item.changes)).toBeGreaterThan(12);
  }
}
test("abre animado sem clique por mais de 15 segundos, sem API nem lançamento", async ({
  page,
  request,
}) => {
  const ledger = async () => {
    const r = await request.get("http://127.0.0.1:8090/api/v3/accounting");
    expect(r.ok()).toBeTruthy();
    return r.json();
  };
  const before = await ledger();
  const calls: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/") || new URL(r.url()).hostname !== "127.0.0.1") calls.push(r.url());
  });
  await page.goto("/mascotes");
  await expect(page.getByText("Em movimento", { exact: true })).toBeVisible();
  const scenes = page.locator("figure .scene");
  await observe(scenes);
  const initial = await scenes.first().screenshot();
  await expect.poll(async () => !(await scenes.first().screenshot()).equals(initial)).toBe(true);
  expect(calls).toEqual([]);
  expect(await ledger()).toEqual(before);
});
test("Mouse e Fox mantêm a animação da espera em cinco janelas consecutivas", async ({ page }) => {
  await page.goto("/mascotes");
  await page.getByRole("button", { name: "Mouse", exact: true }).click();
  await page.getByRole("button", { name: "Editar B · Code" }).click();
  await page.getByRole("button", { name: "Fox", exact: true }).click();
  await observe(page.locator("figure .scene"));
});
test("movimenta a boca dos quatro personagens durante a fala", async ({ page }) => {
  await page.goto("/mascotes");
  await page.getByRole("button", { name: "Individual" }).click();
  await page.getByRole("button", { name: "Respondendo" }).click();
  for (const name of ["Debug", "Mouse", "Code", "Fox"]) {
    await page.getByRole("button", { name, exact: true }).click();
    const mouth = page.locator("figure .mouth");
    const range = await mouth.evaluate(async (node) => {
      const heights: number[] = [];
      const start = performance.now();
      while (performance.now() - start < 950) {
        await new Promise(requestAnimationFrame);
        heights.push(node.getBoundingClientRect().height);
      }
      return Math.max(...heights) - Math.min(...heights);
    });
    expect(range).toBeGreaterThan(5);
  }
});
test("altera o ritmo, congela os quadros, reinicia e respeita os modos estáticos", async ({
  page,
}) => {
  await page.goto("/mascotes");
  const scene = page.locator("figure .scene").last();
  const actor = scene.locator(".actor");
  await expect.poll(() => clock(scene)).toBeGreaterThan(0.1);
  const slider = page.getByRole("slider", { name: "Velocidade" });
  for (const [key, speed] of [
    ["Home", 0.5],
    ["End", 2],
    ["Home", 0.5],
  ] as const) {
    await slider.press(key);
    await expect(slider).toHaveValue(String(speed));
    const ratio = await scene.evaluate(async (el) => {
      await new Promise(requestAnimationFrame);
      const start = performance.now(),
        time = Number(el.getAttribute("data-time"));
      while (performance.now() - start < 650) await new Promise(requestAnimationFrame);
      return ((Number(el.getAttribute("data-time")) - time) * 1000) / (performance.now() - start);
    });
    expect(ratio).toBeGreaterThan(speed * 0.65);
    expect(ratio).toBeLessThan(speed * 1.25);
  }
  await page.getByRole("button", { name: "Pausar animação" }).click();
  await expect(page.getByText("Em pausa")).toBeVisible();
  const frozen = await scene.innerHTML();
  await page.waitForTimeout(240);
  expect(await scene.innerHTML()).toBe(frozen);
  await page.getByRole("button", { name: "Reiniciar animação" }).click();
  await expect.poll(() => clock(scene)).toBe(0);
  await page.getByRole("button", { name: "Retomar animação" }).click();
  await expect.poll(() => clock(scene)).toBeGreaterThan(0);
  const intensity = page.getByRole("slider", { name: "Intensidade da animação" });
  await intensity.press("Home");
  await expect.poll(() => transform(actor)).toBeNull();
  for (const key of ["ArrowRight", "ArrowRight", "End"]) {
    await intensity.press(key);
    const start = await transform(actor);
    await expect.poll(() => transform(actor)).not.toBe(start);
  }
  const motion = page.getByRole("combobox", { name: "Animação", exact: true });
  await motion.selectOption("still");
  await expect.poll(() => transform(actor)).toBeNull();
  await motion.selectOption("auto");
  await expect.poll(() => transform(actor)).not.toBeNull();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect.poll(() => transform(actor)).toBeNull();
  await expect(page.getByText("Movimento reduzido")).toBeVisible();
});
test("anima as partes em cada estado e transita para erro, offline e repouso", async ({ page }) => {
  await page.goto("/mascotes");
  const scenes = page.locator("figure .scene");
  for (const [label, part] of [
    ["Escutando", ".cue"],
    ["Processando", ".dot"],
    ["Respondendo", ".mouth"],
    ["Comemorando", ".actor"],
    ["Erro", ".actor"],
    ["Offline", ".actor"],
    ["Repouso", ".actor"],
  ]) {
    await page.getByRole("button", { name: label, exact: true }).click();
    for (const scene of await scenes.all()) {
      const node = scene.locator(part).first();
      await expect(node).toHaveAttribute("transform", /.+/);
      const initial = await transform(node);
      await expect.poll(() => transform(node)).not.toBe(initial);
      await expect(scene.locator(".stance")).toHaveCSS("transition-duration", "0.32s");
    }
  }
});
test("compara duas fichas e mantém só os favoritos locais após recarregar", async ({ page }) => {
  await page.goto("/mascotes");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("Comparar mascotes").click();
  await expect(button("Editar B · Code")).toHaveAttribute("aria-pressed", "true");
  await button("Ver todos (12)").click();
  await button("Brotim").press("Enter");
  await button("Editar A · Debug").press("Space");
  await button("Marola").press("Enter");
  await expect(page.getByLabel("Estilo")).toHaveCount(0);
  await expect(page.locator("figure [data-style=cartoon]")).toHaveCount(2);
  await expect(page.locator(".sheet h2")).toHaveText([/Marola/, /Brotim/]);
  await expect(page.locator("figure .scene").first()).toHaveAttribute("data-id", "marola");
  await button("Favoritar Marola").press("Space");
  await page.reload();
  await button("Favoritos (1)").click();
  await expect(page.locator(".choose")).toHaveText(["Marola"]);
  await button("Favoritar Marola").click();
  await expect(page.locator(".choose")).toHaveCount(0);
  await button("Favoritos (0)").click();
  await expect(page.locator(".choose")).toHaveCount(4);
  await button("Ver todos (12)").click();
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
  await page.getByRole("button", { name: "Ver todos (12)" }).click();
  await page.getByRole("button", { name: "Favoritar Malha" }).click();
  await page.getByRole("button", { name: "Favoritos (1)" }).click();
  await expect(page.locator(".choose")).toHaveText(["Malha"]);
});

test.describe("sem JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("entrega pose vetorial estática sem alegar reprodução", async ({ page }) => {
    await page.goto("/mascotes");
    await expect(page.getByText("Pose estática")).toBeVisible();
    await expect(page.locator("figure .scene .eyes")).toHaveCount(2);
    await expect(page.locator("figure .scene[data-time]")).toHaveCount(0);
    await expect(page.locator("figure .scene .actor[transform]")).toHaveCount(0);
  });
});
