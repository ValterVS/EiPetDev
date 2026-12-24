import SwaggerParser from "@apidevtools/swagger-parser";
import { expect, test } from "@playwright/test";
import Ajv from "ajv/dist/2020";
import spec from "../../../packages/contracts/openapi.v1.json";
import v2 from "../../../packages/contracts/openapi.v2.json";

import v3 from "../../../packages/contracts/openapi.v3.json";

const ajv = new Ajv();
const schemas = spec.components.schemas;
const base = spec.servers[0].url;
const path = "/api/v1/interactions";
test("OpenAPI válido com referências resolvidas", async () => {
  const doc = await SwaggerParser.validate("../../packages/contracts/openapi.v1.json");
  expect(doc.info.version).toBe("1.0.0");
  expect(doc.paths?.[path]?.post?.responses["200"]).toBeTruthy();
});
test("readiness e respostas reais seguem o contrato v1", async ({ request }) => {
  const ready = await request.get(`${base}/api/health`);
  expect(ready.status()).toBe(200);
  expect(ajv.validate(schemas.Health, await ready.json())).toBe(true);
  for (const data of [
    { text: "ideia" },
    { text: "olá" },
    { text: " " },
    { text: 2 },
    { text: "x".repeat(281) },
  ]) {
    const valid = ajv.validate(schemas.Interaction, data);
    const result = await request.post(base + path, { data });
    expect(result.status()).toBe(valid ? 200 : 400);
    expect(result.headers()["x-request-id"]).toMatch(/^[a-f0-9-]{36}$/);
    expect(ajv.validate(valid ? schemas.Reply : schemas.Failure, await result.json())).toBe(true);
  }
});

test("OpenAPI v2 e dados da API em execução", async ({ request }) => {
  const doc = await SwaggerParser.validate("../../packages/contracts/openapi.v2.json");
  expect(doc.info.version).toBe("2.0.0");
  const check = new Ajv();
  for (const [name, schema] of Object.entries(v2.components.schemas)) {
    check.addSchema(schema, `#/components/schemas/${name}`);
  }
  const route = `${base}/api/v2`;
  for (const [path, key] of Object.entries({
    ready: "Health",
    settings: "Settings",
    usage: "Usage",
    capabilities: "Capabilities",
    history: "History",
  })) {
    const response = await request.get(`${route}/${path}`);
    expect(response.status()).toBe(200);
    expect(check.validate(`#/components/schemas/${key}`, await response.json())).toBe(true);
  }
  const headers = { "Idempotency-Key": crypto.randomUUID(), "X-Provider": "simulated" };
  const data = { text: "Teste v2", source: "text" };
  for (const status of [200, 409]) {
    const result = await request.post(`${route}/evaluations`, { data, headers });
    expect(result.status()).toBe(status);
    expect(
      check.validate(
        status === 200 ? v2.components.schemas.Evaluation : v2.components.schemas.Failure,
        await result.json(),
      ),
    ).toBe(true);
  }
});

test("v3 valida conversa, conflito, contabilidade e origem da porta web", async ({
  request,
  baseURL,
}) => {
  const doc = await SwaggerParser.validate("../../packages/contracts/openapi.v3.json");
  expect(doc.info.version).toBe("3.0.0");
  const check = new Ajv();
  for (const [name, schema] of Object.entries(v3.components.schemas))
    check.addSchema(schema, `#/components/schemas/${name}`);
  const route = `${base}/api/v3`;
  const headers = {
    "Idempotency-Key": crypto.randomUUID(),
    "X-Provider": "simulated",
    Origin: baseURL ?? "",
  };
  const data = {
    text: "Organizar tarefas de programadores",
    source: "text",
    ideaId: null,
    version: 0,
    temporary: false,
    session: null,
  };
  const r = await request.post(`${route}/turns`, { headers, data });
  expect(r.status()).toBe(200);
  expect(r.headers()["access-control-allow-origin"]).toBe(baseURL);
  const body = await r.json();
  expect(check.validate("#/components/schemas/TurnResult", body)).toBe(true);
  for (const [path, schema] of [
    ["ideas", "Library"],
    [`ideas/${body.idea.id}`, "Thread"],
    ["accounting", "Accounting"],
  ]) {
    const result = await request.get(`${route}/${path}`);
    expect(check.validate(`#/components/schemas/${schema}`, await result.json())).toBe(true);
  }
  const conflict = await request.post(`${route}/turns`, { headers, data });
  expect(conflict.status()).toBe(409);
  expect(check.validate("#/components/schemas/Failure", await conflict.json())).toBe(true);
  const legacy = await request.get(`${base}/api/v2/history/${body.item.id}`);
  expect((await legacy.json()).analysis.speech.length).toBeLessThanOrEqual(220);
  expect(
    (
      await request.get(`${route}/ideas`, { headers: { Origin: "http://example.org:3001" } })
    ).status(),
  ).toBe(403);
  expect(
    (await request.delete(`${route}/ideas/${body.idea.id}?version=1&confirm=DELETE`)).status(),
  ).toBe(204);
});

test("v3 perfil local valida gravação, leitura e exclusões sem lançar operações", async ({
  request,
}) => {
  const check = new Ajv();
  for (const [name, schema] of Object.entries(v3.components.schemas))
    check.addSchema(schema, `#/components/schemas/${name}`);
  const route = `${base}/api/v3/pet`;
  const ledger = async () => (await request.get(`${base}/api/v3/accounting`)).json();
  const before = await ledger();
  const data = {
    version: 1,
    name: "Lua",
    mascot: "lumia",
    style: "pixel",
    scene: "orbit",
    celebration: "nod",
    voice: "text",
    energy: 2,
    curiosity: 1,
    humor: 2,
    focus: 2,
    warmth: 2,
    boldness: 2,
    frequency: 3,
    intensity: 0,
  };
  expect(check.validate("#/components/schemas/PetPreferences", data)).toBe(true);
  for (const r of [
    await request.put(route, { data }),
    await request.get(route),
    await request.delete(`${route}/bond`),
    await request.delete(route),
  ]) {
    expect(r.status()).toBe(200);
    expect(check.validate("#/components/schemas/PetProfile", await r.json())).toBe(true);
  }
  expect((await request.put(route, { data: { ...data, bond: 5 } })).status()).toBe(400);
  expect(await ledger()).toEqual(before);
});
