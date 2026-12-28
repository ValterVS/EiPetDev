import { timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { isIPv4 } from "node:net";
import { pathToFileURL } from "node:url";
import {
  maxPcm,
  normalizePcm,
  synthesize,
  validPcm,
  validSpeech,
  voiceTurnId,
} from "./physical-voice.mjs";

const prefix = "/api/device/v1";
const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const operation = new RegExp(`^${prefix}/operations/${uuid}$`);
const key = new RegExp(`^${uuid}$`);
const speech = new RegExp(`^${prefix}/speech/${uuid}$`);
const byteLimit = 16384;
const maxTranscript = 1000; // caracteres, como no contrato

function privateAddress(ip) {
  return isIPv4(ip) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}
function matches(actual, expected) {
  const bytes = Buffer.from(actual || "");
  return bytes.length === expected.length && timingSafeEqual(bytes, expected);
}
async function bounded(stream, limit, clear = false) {
  const chunks = [];
  let bytes = 0;
  try {
    for await (const chunk of stream) {
      chunks.push(chunk);
      bytes += chunk.length;
      if (bytes > limit) throw new Error("LIMIT");
    }
    return Buffer.concat(chunks, bytes);
  } finally {
    if (clear) for (const chunk of chunks) chunk.fill(0);
  }
}
export function deviceRoute(method, path) {
  return (
    (method === "GET" && ["/hello", "/profile"].some((x) => path === prefix + x)) ||
    (method === "POST" && path === `${prefix}/turns`) ||
    (method === "DELETE" && operation.test(path))
  );
}
export function configuration(env) {
  const {
    EIPET_PHYSICAL_BIND: host,
    EIPET_PHYSICAL_PEER: peer,
    EIPET_PHYSICAL_TOKEN: token,
    EIPET_DEVICE_TOKEN: upstream,
    EIPET_PHYSICAL_CERT: cert,
    EIPET_PHYSICAL_KEY: privateKey,
  } = env;
  // O modo pago exige as duas opções explícitas; a chave fica somente no backend.
  const paid = env.EIPET_PROVIDER === "openai" && env.EIPET_DEVICE_PAID === "true";
  if (
    env.EIPET_PHYSICAL !== "true" ||
    !(paid || (env.EIPET_PROVIDER === "simulated" && env.EIPET_DEVICE_PAID !== "true")) ||
    env.OPENAI_API_KEY ||
    !privateAddress(host) ||
    !privateAddress(peer) ||
    !/^[a-zA-Z0-9_-]{32,96}$/.test(token || "") ||
    !/^[a-zA-Z0-9_-]{32,96}$/.test(upstream || "") ||
    token === upstream ||
    !cert ||
    !privateKey
  )
    throw new Error("Configuração física ausente ou inválida");
  return {
    host,
    peer,
    token,
    upstream,
    cert,
    privateKey,
    voice: env.EIPET_PHYSICAL_VOICE === "true",
    provider: env.EIPET_PROVIDER,
  };
}
export function gateway(
  options,
  fetchUpstream = fetch,
  tts = synthesize,
  normalize = normalizePcm,
) {
  const expected = Buffer.from(`Bearer ${options.token}`);
  const cancelled = new Map();
  const pendingSpeech = new Map();
  const active = new Map();
  let voiceBusy = false;
  return createServer(
    {
      cert: readFileSync(options.cert),
      key: readFileSync(options.privateKey),
      minVersion: "TLSv1.2",
      requestTimeout: 10000,
      headersTimeout: 6000,
    },
    async (req, res) => {
      const fail = (status, code) => {
        res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "no-store" });
        res.end(JSON.stringify({ code, message: "Solicitação física indisponível." }));
      };
      if (req.socket.remoteAddress !== options.peer || req.headers.origin !== undefined)
        return fail(403, "SCOPE");
      const voiceTurn = options.voice && req.method === "POST" && req.url === `${prefix}/voice`;
      const voiceReply = options.voice && req.method === "GET" && speech.test(req.url);
      if (!voiceTurn && !voiceReply && !deviceRoute(req.method, req.url)) return fail(404, "ROUTE");
      if (!matches(req.headers.authorization, expected)) return fail(401, "DEVICE_AUTH");
      const headers = { Authorization: `Bearer ${options.upstream}` };
      let body;
      const now = Date.now();
      for (const [id, until] of cancelled) if (until <= now) cancelled.delete(id);
      for (const [id, item] of pendingSpeech) if (item.until <= now) pendingSpeech.delete(id);
      if (voiceTurn || voiceReply) {
        const id = voiceReply ? req.url.split("/").at(-1) : req.headers["idempotency-key"];
        const length = Number(req.headers["content-length"]);
        const handle = req.headers["conversation-handle"];
        if (
          !key.test(id || "") ||
          (voiceTurn &&
            (req.headers["content-type"] !== "application/octet-stream" ||
              !Number.isInteger(length) ||
              !validPcm(length) ||
              (handle && !key.test(handle))))
        )
          return fail(400, "INPUT");
        if (cancelled.has(id)) return fail(409, "CANCELLED");
        if (voiceBusy) return fail(409, "BUSY");
        if (voiceReply && !pendingSpeech.has(id)) return fail(404, "SPEECH");
        const controller = new AbortController();
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(55000)]);
        const onClose = () => controller.abort();
        res.once("close", onClose);
        active.set(id, controller);
        voiceBusy = true;
        let pcm;
        try {
          if (voiceReply) {
            const item = pendingSpeech.get(id);
            pendingSpeech.delete(id);
            pcm = await tts(item.text, signal);
            if (!validSpeech(pcm.length)) return fail(502, "SPEECH");
            res.writeHead(200, {
              "Content-Type": "application/octet-stream",
              "Content-Length": pcm.length,
              "Cache-Control": "no-store",
            });
            await new Promise((resolve) => {
              res.once("close", resolve);
              res.end(pcm, resolve);
            });
            return;
          }
          pcm = await bounded(req.iterator({ destroyOnReturn: false }), maxPcm, true);
          if (pcm.length !== length) return fail(400, "INPUT");
          normalize(pcm);
          const upstream = (path, payload, type, operationId) =>
            fetchUpstream(`http://127.0.0.1:8090${prefix}/${path}`, {
              method: "POST",
              body: payload,
              redirect: "error",
              signal,
              headers: { ...headers, "Content-Type": type, "Idempotency-Key": operationId },
            });
          const transcription = await upstream("audio", pcm, "application/octet-stream", id);
          // 413 informa fala acima do limite; a placa mostra o motivo.
          if (!transcription.ok)
            return fail(
              transcription.status,
              transcription.status === 413 ? "TRANSCRIPT_LIMIT" : "TRANSCRIPT",
            );
          const { text } = JSON.parse((await bounded(transcription.body, 8192)).toString("utf8"));
          if (typeof text !== "string" || !text.trim()) return fail(502, "TRANSCRIPT");
          if ([...text].length > maxTranscript) return fail(413, "TRANSCRIPT_LIMIT");
          signal.throwIfAborted();
          const turn = await upstream(
            "turns",
            JSON.stringify({
              text,
              source: "voice",
              ...(handle ? { handle } : {}),
            }),
            "application/json",
            voiceTurnId(id),
          );
          if (!turn.ok) return fail(turn.status, "TURN");
          const reply = await bounded(turn.body, byteLimit);
          const answer = JSON.parse(reply.toString("utf8"));
          signal.throwIfAborted();
          if (
            answer.provider !== (options.provider ?? "simulated") ||
            typeof answer.speech !== "string"
          )
            return fail(502, "TURN");
          if (req.headers["eipet-speech"] === "1") {
            if (pendingSpeech.size >= 4) pendingSpeech.delete(pendingSpeech.keys().next().value);
            pendingSpeech.set(id, {
              text: answer.speech,
              until: Date.now() + 25000,
            });
          }
          res.writeHead(200, {
            "Content-Type": "application/json",
            "Content-Length": reply.length,
            "Cache-Control": "no-store",
          });
          res.end(reply);
        } catch {
          if (!res.destroyed && !res.headersSent) fail(502, "VOICE");
        } finally {
          pcm?.fill(0);
          res.removeListener("close", onClose);
          active.delete(id);
          voiceBusy = false;
        }
        return;
      }
      if (req.method === "DELETE") {
        if (cancelled.size >= 128) cancelled.delete(cancelled.keys().next().value);
        const id = req.url.split("/").at(-1);
        cancelled.set(id, now + 60000);
        pendingSpeech.delete(id);
        active.get(id)?.abort();
        if (options.voice) {
          void fetchUpstream(`http://127.0.0.1:8090${prefix}/operations/${voiceTurnId(id)}`, {
            method: "DELETE",
            headers,
            redirect: "error",
            signal: AbortSignal.timeout(3000),
          })
            .then((reply) => reply.body?.cancel())
            .catch(() => {});
        }
      }
      if (req.method === "POST") {
        if (
          req.headers["content-type"] !== "application/json" ||
          !key.test(req.headers["idempotency-key"] || "")
        )
          return fail(400, "INPUT");
        try {
          body = await bounded(req.iterator({ destroyOnReturn: false }), 4096);
        } catch {
          res.setHeader("Connection", "close");
          return fail(413, "INPUT");
        }
        try {
          const input = JSON.parse(body.toString("utf8"));
          if (input?.source !== "text" || typeof input.text !== "string") return fail(400, "INPUT");
        } catch {
          return fail(400, "INPUT");
        }
        if (cancelled.has(req.headers["idempotency-key"])) return fail(409, "CANCELLED");
        headers["Content-Type"] = "application/json";
        headers["Idempotency-Key"] = req.headers["idempotency-key"];
      }
      try {
        const reply = await fetchUpstream(`http://127.0.0.1:8090${req.url}`, {
          method: req.method,
          headers,
          body,
          redirect: "error",
          signal: AbortSignal.timeout(12000),
        });
        const data = reply.body ? await bounded(reply.body, byteLimit) : Buffer.alloc(0);
        res.writeHead(reply.status, {
          ...(options.voice && req.url === `${prefix}/hello` && reply.ok
            ? { "EiPet-Voice": "1" }
            : {}),
          "Content-Type": "application/json",
          "Content-Length": data.length,
          "Cache-Control": "no-store",
        });
        res.end(data);
      } catch {
        fail(502, "UNAVAILABLE");
      }
    },
  );
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = configuration(process.env);
    const server = gateway(options);
    server.on("error", () => {
      console.error("Não foi possível iniciar a interface física.");
      process.exitCode = 1;
    });
    server.listen(8443, options.host, () => console.log("Interface física HTTPS ativa."));
  } catch {
    console.error("Confira a configuração física e os arquivos TLS.");
    process.exitCode = 1;
  }
}
