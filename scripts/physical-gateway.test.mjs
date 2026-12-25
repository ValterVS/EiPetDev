import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { configuration, deviceRoute, gateway } from "./physical-gateway.mjs";

const token = "a".repeat(48);
const upstream = "b".repeat(48);
test("opt-in com endereços privados, credenciais separadas e simulador", () => {
  const env = {
    EIPET_PHYSICAL: "true",
    EIPET_PROVIDER: "simulated",
    EIPET_PHYSICAL_BIND: "192.168.1.4",
    EIPET_PHYSICAL_PEER: "192.168.1.5",
    EIPET_PHYSICAL_TOKEN: token,
    EIPET_DEVICE_TOKEN: upstream,
    EIPET_PHYSICAL_CERT: "cert.pem",
    EIPET_PHYSICAL_KEY: "key.pem",
  };
  assert.equal(configuration(env).upstream, upstream);
  for (const change of [
    { EIPET_PHYSICAL: "" },
    { EIPET_PROVIDER: "openai" },
    { OPENAI_API_KEY: "dummy" },
    { EIPET_PHYSICAL_BIND: "0.0.0.0" },
    { EIPET_PHYSICAL_PEER: "8.8.8.8" },
    { EIPET_DEVICE_TOKEN: token },
  ])
    assert.throws(() => configuration({ ...env, ...change }));
});

test("rotas administrativas, mídia e variantes não atravessam o gateway", () => {
  for (const url of [
    "/api/v3/pet",
    "/actuator",
    "/api/device/v1/audio",
    "/api/device/v1/hello?x=1",
    "/api/device/v1/%68ello",
  ])
    assert.equal(deviceRoute("GET", url), false);
  assert.equal(deviceRoute("PUT", "/api/device/v1/profile"), false);
  assert.equal(deviceRoute("GET", "/api/device/v1/profile"), true);
});

test("HTTPS verifica confiança, nome, autenticação e encaminhamento único", async (t) => {
  const dir = mkdtempSync(join(tmpdir(), "eipet-tls-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cert = join(dir, "cert.pem");
  const privateKey = join(dir, "key.pem");
  execFileSync(
    "openssl",
    [
      "req",
      "-new",
      "-x509",
      "-nodes",
      "-newkey",
      "rsa:2048",
      "-days",
      "1",
      "-subj",
      "/CN=localhost",
      "-addext",
      "subjectAltName=DNS:localhost",
      "-keyout",
      privateKey,
      "-out",
      cert,
    ],
    { stdio: "ignore" },
  );
  const ca = readFileSync(cert);
  const calls = [];
  const server = gateway(
    { cert, privateKey, token, upstream, peer: "127.0.0.1" },
    async (url, options) => {
      calls.push({ url, options });
      return options.method === "DELETE"
        ? new Response(null, { status: 204 })
        : Response.json({ provider: "simulated" });
    },
  );
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const call = (url, overrides = {}, data) =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          hostname: "127.0.0.1",
          port: server.address().port,
          servername: "localhost",
          path: url,
          ca,
          headers: { Authorization: `Bearer ${token}` },
          ...overrides,
        },
        (res) => {
          res.resume();
          res.on("end", () => resolve(res.statusCode));
        },
      );
      req.on("error", reject);
      req.end(data);
    });
  await assert.rejects(call("/api/device/v1/hello", { ca: undefined }));
  await assert.rejects(call("/api/device/v1/hello", { servername: "other.local" }));
  assert.equal(await call("/api/device/v1/hello", { headers: {} }), 401);
  assert.equal(
    await call("/api/device/v1/hello", {
      headers: { Authorization: `Bearer ${token}`, Origin: "https://elsewhere.local" },
    }),
    403,
  );
  assert.equal(await call("/api/v3/pet"), 404);
  assert.equal(await call("/api/device/v1/profile"), 200);
  const id = "00000000-0000-4000-8000-000000000000";
  assert.equal(
    await call(
      "/api/device/v1/turns",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
          "Idempotency-Key": id,
        },
      },
      '{"text":"Teste","source":"text"}',
    ),
    200,
  );
  assert.equal(await call(`/api/device/v1/operations/${id}`, { method: "DELETE" }), 204);
  assert.equal(calls.length, 3);
  assert.equal(calls[1].options.headers.Authorization, `Bearer ${upstream}`);
  assert.equal(calls[1].options.headers["Idempotency-Key"], id);
  assert.equal(calls[1].url, "http://127.0.0.1:8090/api/device/v1/turns");
});
