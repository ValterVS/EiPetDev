import SwaggerParser from "@apidevtools/swagger-parser";
import { expect, test } from "@playwright/test";
import Ajv from "ajv/dist/2020";
import spec from "../../../packages/contracts/openapi.v1.json";
import v2 from "../../../packages/contracts/openapi.v2.json";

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
