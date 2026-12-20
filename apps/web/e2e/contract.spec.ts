import SwaggerParser from "@apidevtools/swagger-parser";
import { expect, test } from "@playwright/test";
import Ajv from "ajv/dist/2020";
import spec from "../../../packages/contracts/openapi.v1.json";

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
