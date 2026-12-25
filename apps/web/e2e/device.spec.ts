import { spawn } from "node:child_process";
import { createInterface } from "node:readline";
import SwaggerParser from "@apidevtools/swagger-parser";
import { expect, test } from "@playwright/test";
import Ajv from "ajv/dist/2020";
import contract from "../../../packages/contracts/openapi.device.v1.json";
import panelContract from "../../../packages/contracts/openapi.v3.json";

const base = contract.servers[0].url;
const auth = { Authorization: `Bearer ${process.env.EIPET_DEVICE_TOKEN}` };
const post = (path: string, data: string | Buffer, key = crypto.randomUUID()) =>
  fetch(base + path, {
    method: "POST",
    headers: {
      ...auth,
      "Idempotency-Key": key,
      "Content-Type": typeof data === "string" ? "application/json" : "application/octet-stream",
    },
    body: typeof data === "string" ? data : new Uint8Array(data),
    redirect: "error",
  });
const ajv = new Ajv();
type Event = {
  id: number;
  request?: "hello" | "turns" | "audio" | "cancel";
  body: string;
  primary: string;
  wifi: boolean;
  muted: boolean;
  state: string;
  emotion: string;
  reaction: string;
  motion: string;
  face: string;
  mascot: string;
};

test("contrato e escopo do laboratório", async () => {
  await SwaggerParser.validate("../../packages/contracts/openapi.device.v1.json");
  for (const token of ["", "Bearer invalid"]) {
    const r = await fetch(`${base}/hello`, { headers: { Authorization: token } });
    expect(r.status).toBe(401);
    expect(ajv.validate(contract.components.schemas.Failure, await r.json())).toBe(true);
  }
  expect((await fetch(`${base}/profile`)).status).toBe(401);
  const profile = await fetch(`${base}/profile`, { headers: auth });
  expect(profile.status).toBe(200);
  const profileSchema = new Ajv();
  for (const [name, schema] of Object.entries(panelContract.components.schemas))
    profileSchema.addSchema(schema, `#/components/schemas/${name}`);
  expect(profileSchema.validate("#/components/schemas/PetProfile", await profile.json())).toBe(
    true,
  );
  for (const path of ["v3/pet", "v3/ideas", "v3/accounting", "v2/settings", "v2/history"]) {
    expect((await fetch(`http://127.0.0.1:8090/api/${path}`, { headers: auth })).status).toBe(403);
  }
  expect(
    (await fetch(`${base}/hello`, { headers: { ...auth, Origin: "http://localhost:3000" } }))
      .status,
  ).toBe(403);
  expect(
    (
      await post(
        "/turns",
        JSON.stringify({ text: "teste", source: "text", handle: crypto.randomUUID() }),
      )
    ).status,
  ).toBe(404);
  for (const n of [3198, 3201, 960002])
    expect((await post("/audio", Buffer.alloc(n))).status).toBe(422);
});
test("núcleo C++ com Spring, PCM, retomada, cancelamento e privacidade", async ({ page }) => {
  const child = spawn(
    `../../firmware/device/.pio/emulator${process.platform === "win32" ? ".exe" : ""}`,
    [],
    { env: { NODE_ENV: "test", PATH: process.env.PATH, SystemRoot: process.env.SystemRoot } },
  );
  const lines = createInterface({ input: child.stdout })[Symbol.asyncIterator]();
  async function send(event: string): Promise<Event> {
    child.stdin.write(`${event}\n`);
    const line = await lines.next();
    if (line.done) throw Error("Emulador encerrado");
    return JSON.parse(line.value);
  }
  async function exchange(e: Event) {
    const path = e.request;
    if (!path || path === "cancel") throw Error("Evento sem envio");
    const key = crypto.randomUUID();
    const data = path === "audio" ? Buffer.from(e.body, "hex") : e.body;
    if (path === "turns")
      expect(ajv.validate(contract.components.schemas.Input, JSON.parse(e.body))).toBe(true);
    const response =
      path === "hello"
        ? await fetch(`${base}/hello`, { headers: auth })
        : await post(`/${path}`, data, key);
    expect(response.status).toBe(200);
    const value = await response.json();
    expect(
      ajv.validate(
        contract.components.schemas[
          path === "hello" ? "Hello" : path === "audio" ? "Transcript" : "Reply"
        ],
        value,
      ),
    ).toBe(true);
    if (path !== "hello") expect((await post(`/${path}`, data, key)).status).toBe(409);
    return { next: await send(`reply ${e.id} ${JSON.stringify(value)}`), value };
  }
  const settings = (historyEnabled: boolean) =>
    fetch("http://127.0.0.1:8090/api/v2/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ historyEnabled }),
    });
  try {
    expect((await exchange(await send("boot"))).next.state).toBe("Em espera");
    const first = await exchange(await send("text Organizar tarefas de programadores"));
    expect(first.next.reaction).toBe(first.value.reaction);
    // Renderizador de teste: cenário SVG existente e estado vindo do processo C++.
    await page.goto("/");
    await expect(page.getByRole("status")).toHaveText("Em espera");

    const frame = await send("touch 60 210");
    expect(frame.state).toBe("Gravando");
    await page.goto("/mascotes");
    await page.getByRole("button", { name: "Mouse", exact: true }).click();
    await page.getByRole("button", { name: "Escutando" }).click();
    const screen = page.locator("figure").first();
    await expect(screen.locator(".scene")).toHaveAttribute("data-id", frame.mascot);
    await expect(screen.locator(".scene")).toHaveAttribute("data-face", frame.face);
    await expect(screen.locator(".scene")).toHaveAttribute("data-motion", frame.motion);
    await screen.evaluate((el, event) => {
      const display = document.createElement("div");
      display.id = "device-frame";
      display.style.cssText =
        "position:absolute;top:0;left:0;z-index:2;width:320px;height:240px;background:#28263c;font: bold 13px system-ui;color:white";
      const scene = el.querySelector("svg.scene")?.cloneNode(true) as SVGElement;
      scene.style.height = "176px";
      scene.setAttribute("viewBox", "0 12 120 66");
      display.appendChild(scene);
      const status = document.createElement("div");
      status.style.cssText =
        "position:absolute;top:8px;left:10px;color:#24223a;background:white;border-radius:12px;padding:4px 10px";
      status.textContent = [event.state, event.wifi ? "Wi-Fi" : "Offline"].join(" · ");
      display.appendChild(status);
      for (const [i, label] of [
        event.primary,
        "Cancelar",
        event.muted ? "Mudo" : "Som",
        "Rede",
      ].entries()) {
        const button = document.createElement("button");
        button.style.cssText = `position:absolute;top:184px;left:${[8, 120, 208, 264][i]}px;width:${[104, 80, 48, 48][i]}px;height:48px;border-radius:10px;background:${i === 0 ? "#b72f46" : "#514b72"}`;
        button.textContent = label;
        display.appendChild(button);
      }
      document.body.appendChild(display);
    }, frame);
    expect(await page.locator("#device-frame").boundingBox()).toMatchObject({
      width: 320,
      height: 240,
    });
    await page.locator("#device-frame").screenshot({ path: "test-results/device.png" });

    const transcript = await exchange(await send("touch 60 210"));
    expect(transcript.next.request).toBe("turns");
    const second = await exchange(transcript.next);
    expect(second.value.handle).toBe(first.value.handle);
    expect(second.value.turns).toBe(2);
    expect((await send("loss")).state).toBe("Offline");
    expect((await exchange(await send("online"))).next.state).toBe("Em espera");
    const pending = await send("text teste");
    const id = crypto.randomUUID();
    const operation = post("/turns", pending.body, id);
    expect((await send("cancel")).request).toBe("cancel");
    expect(
      (await fetch(`${base}/operations/${id}`, { method: "DELETE", headers: auth })).status,
    ).toBe(204);
    await operation;
    expect((await send(`reply ${pending.id} {}`)).state).toBe("Em espera");
    await send("text timeout");
    expect((await send("timeout")).state).toBe("Erro");
    await exchange(await send("boot"));
    const invalid = await send("text erro");
    expect((await send(`reply ${invalid.id} {}`)).state).toBe("Erro");
    await exchange(await send("boot"));
    expect((await settings(false)).ok).toBe(true);
    const privateTurn = await exchange(await send("text Proposta temporária"));
    expect(privateTurn.value.temporary).toBe(true);
    await settings(true);
    expect((await exchange(await send("text Detalhe"))).value.temporary).toBe(true);
    const ideas = await fetch("http://127.0.0.1:8090/api/v3/ideas?q=temporária");
    expect(await ideas.json()).toEqual([]);
  } finally {
    child.stdin.end();
    child.kill();
    await settings(true);
  }
});
