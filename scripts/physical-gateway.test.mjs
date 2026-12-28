import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { configuration, deviceRoute, gateway } from "./physical-gateway.mjs";
import { voiceTurnId } from "./physical-voice.mjs";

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
  const call = (url, overrides = {}, data, listener = server) =>
    new Promise((resolve, reject) => {
      const req = request(
        {
          hostname: "127.0.0.1",
          port: listener.address().port,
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

  const handle = "11111111-1111-4111-8111-111111111111";
  const inputs = [];
  let cancelledStart;
  const started = new Promise((resolve) => {
    cancelledStart = resolve;
  });
  const cancelledId = "22222222-2222-4222-8222-222222222222";
  const goneHandle = "33333333-3333-4333-8333-333333333333";
  const voice = gateway(
    { cert, privateKey, token, upstream, peer: "127.0.0.1", voice: true },
    async (url, req) => {
      if (req.method === "DELETE") return new Response(null, { status: 204 });
      inputs.push({ url, ...req });
      if (url.endsWith("/audio")) {
        if (req.headers["Idempotency-Key"] === cancelledId) {
          cancelledStart();
          await new Promise((_, reject) =>
            req.signal.addEventListener("abort", () => reject(new Error("cancelled")), {
              once: true,
            }),
          );
        }
        return Response.json({ text: "fixture sintética" });
      }
      if (url.endsWith("/turns") && JSON.parse(req.body).handle === goneHandle)
        return Response.json({ code: "HANDLE" }, { status: 404 });
      return Response.json({ provider: "simulated", speech: "resposta simulada" });
    },
    async (speech) => {
      assert.equal(speech, "resposta simulada");
      return Buffer.alloc(3200, 7);
    },
  );
  voice.listen(0, "127.0.0.1");
  await once(voice, "listening");
  t.after(() => new Promise((resolve) => voice.close(resolve)));
  const pcm = Buffer.alloc(3200, 42);
  const postVoice = (operationId, target = voice, conversation = handle) =>
    call(
      "/api/device/v1/voice",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/octet-stream",
          "Content-Length": pcm.length,
          "Idempotency-Key": operationId,
          "Conversation-Handle": conversation,
          "EiPet-Speech": "1",
        },
      },
      pcm,
      target,
    );
  assert.equal(await postVoice(id, server), 404);
  assert.equal(await postVoice(id), 200);
  assert.equal(inputs[0].headers["Idempotency-Key"], id);
  assert.equal(
    inputs[0].body.every((byte) => byte === 0),
    true,
  );
  assert.equal(inputs[1].headers["Idempotency-Key"], voiceTurnId(id));
  assert.deepEqual(JSON.parse(inputs[1].body), {
    text: "fixture sintética",
    source: "voice",
    handle,
  });
  assert.equal(await call(`/api/device/v1/speech/${id}`, {}, undefined, voice), 200);
  assert.equal(await call(`/api/device/v1/speech/${id}`, {}, undefined, voice), 404);
  // A conversa inexistente chega à placa como 404, sem liberar fala.
  const goneId = "44444444-4444-4444-8444-444444444444";
  assert.equal(await postVoice(goneId, voice, goneHandle), 404);
  assert.equal(await call(`/api/device/v1/speech/${goneId}`, {}, undefined, voice), 404);
  const inFlight = postVoice(cancelledId);
  await started;
  assert.equal(
    await call(
      `/api/device/v1/operations/${cancelledId}`,
      {
        method: "DELETE",
      },
      undefined,
      voice,
    ),
    204,
  );
  assert.equal(await inFlight, 502);
  assert.equal(await postVoice(cancelledId), 409);
  assert.equal(inputs.filter((item) => item.url.endsWith("/turns")).length, 2);
});
