import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { request } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { configuration, deviceRoute, gateway } from "./physical-gateway.mjs";
import { normalizePcm, voiceTurnId } from "./physical-voice.mjs";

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
  assert.equal(configuration(env).provider, "simulated");
  const paid = { ...env, EIPET_PROVIDER: "openai", EIPET_DEVICE_PAID: "true" };
  assert.equal(configuration(paid).provider, "openai");
  assert.throws(() => configuration({ ...paid, OPENAI_API_KEY: "dummy" }));
  assert.throws(() => configuration({ ...env, EIPET_DEVICE_PAID: "true" }));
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

// Sinal sintético: ruído determinístico e, se pedido, rajadas de tom como sílabas.
function synthetic(tone, { noise = 20, dc = 0, samples = 32000 } = {}) {
  const pcm = Buffer.alloc(samples * 2);
  let seed = 7;
  for (let i = 0; i < samples; i++) {
    seed = (seed * 48271) % 2147483647;
    const speech = i % 8000 < 4000 ? tone * Math.sin((2 * Math.PI * 440 * i) / 16000) : 0;
    pcm.writeInt16LE(Math.round(speech + dc + (seed % (2 * noise + 1)) - noise), i * 2);
  }
  return pcm;
}
const peakOf = (pcm) => {
  let peak = 0;
  for (let at = 0; at < pcm.length; at += 2) peak = Math.max(peak, Math.abs(pcm.readInt16LE(at)));
  return peak;
};

test("normaliza fala fraca, limita o ganho e preserva silêncio", () => {
  const speech = synthetic(500, { dc: 300 });
  const gain = normalizePcm(speech);
  assert.ok(gain > 29 && gain < 31);
  assert.ok(peakOf(speech) > 15500 && peakOf(speech) < 17500);
  const weak = synthetic(120, { noise: 5 });
  assert.equal(Math.round(normalizePcm(weak)), 36);
  const click = synthetic(0);
  click.writeInt16LE(20000, 1000);
  for (const quiet of [synthetic(0), synthetic(40, { noise: 2 }), click, Buffer.alloc(3200)]) {
    const before = Buffer.from(quiet);
    assert.equal(normalizePcm(quiet), 0);
    assert.ok(quiet.equals(before));
  }
  const loud = synthetic(30000);
  assert.equal(normalizePcm(loud), 0);
  const spiky = synthetic(500);
  spiky.writeInt16LE(30000, 2000);
  assert.ok(normalizePcm(spiky) > 29);
  assert.equal(peakOf(spiky), 32767);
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
  let heard = 0;
  let answering = "simulated";
  // Fala acima dos antigos 280 caracteres, no limite do contrato, com escapes e acentos.
  let transcript = `${'Ação "rápida"\n'.repeat(70)}fim da fala`;
  const forwarded = [];
  const longSpeech = `${"Ação rápida já é útil. ".repeat(36)}Não atrase a rega.`;
  assert.ok(longSpeech.length > 800 && longSpeech.length <= 900);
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
        heard = peakOf(req.body);
        return Response.json({ text: transcript });
      }
      if (url.endsWith("/turns")) forwarded.push(JSON.parse(req.body).text);
      if (url.endsWith("/turns") && JSON.parse(req.body).handle === goneHandle)
        return Response.json({ code: "HANDLE" }, { status: 404 });
      return Response.json({ provider: answering, speech: longSpeech });
    },
    async (speech) => {
      // A fala completa chega ao sintetizador, com acentos e a ressalva final.
      assert.equal(speech, longSpeech);
      return Buffer.alloc(3200, 7);
    },
  );
  voice.listen(0, "127.0.0.1");
  await once(voice, "listening");
  t.after(() => new Promise((resolve) => voice.close(resolve)));
  const pcm = Buffer.alloc(3200, 42);
  const postVoice = (operationId, target = voice, conversation = handle, body = pcm) =>
    call(
      "/api/device/v1/voice",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/octet-stream",
          "Content-Length": body.length,
          "Idempotency-Key": operationId,
          "Conversation-Handle": conversation,
          "EiPet-Speech": "1",
        },
      },
      body,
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
    text: transcript,
    source: "voice",
    handle,
  });
  assert.equal(await call(`/api/device/v1/speech/${id}`, {}, undefined, voice), 200);
  assert.equal(await call(`/api/device/v1/speech/${id}`, {}, undefined, voice), 404);
  // A conversa inexistente chega à placa como 404, sem liberar fala.
  const goneId = "44444444-4444-4444-8444-444444444444";
  assert.equal(await postVoice(goneId, voice, goneHandle), 404);
  assert.equal(await call(`/api/device/v1/speech/${goneId}`, {}, undefined, voice), 404);
  // O transcritor recebe o PCM normalizado.
  const faint = "55555555-5555-4555-8555-555555555555";
  assert.equal(await postVoice(faint, voice, handle, synthetic(500, { samples: 16000 })), 200);
  assert.ok(heard > 15500 && heard < 17500);
  assert.ok(forwarded.length && forwarded.every((text) => text === transcript));
  // Acima do limite: recusa explícita, sem cortar e sem avaliar.
  const turnsBefore = forwarded.length;
  const complete = transcript;
  transcript = "a".repeat(1001);
  assert.equal(await postVoice("77777777-7777-4777-8777-777777777777"), 413);
  assert.equal(forwarded.length, turnsBefore);
  transcript = complete;
  // Uma resposta de provedor diferente do configurado não chega à placa.
  answering = "openai";
  assert.equal(await postVoice("66666666-6666-4666-8666-666666666666"), 502);
  answering = "simulated";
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
  assert.equal(inputs.filter((item) => item.url.endsWith("/turns")).length, 4);
});
