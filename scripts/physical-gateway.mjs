import { timingSafeEqual } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:https";
import { isIPv4 } from "node:net";
import { pathToFileURL } from "node:url";

const prefix = "/api/device/v1";
const uuid = "[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}";
const operation = new RegExp(`^${prefix}/operations/${uuid}$`);
const key = new RegExp(`^${uuid}$`);
const byteLimit = 16384;

function privateAddress(ip) {
  return isIPv4(ip) && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip);
}
function matches(actual, expected) {
  const bytes = Buffer.from(actual || "");
  return bytes.length === expected.length && timingSafeEqual(bytes, expected);
}
async function bounded(stream, limit) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of stream) {
    bytes += chunk.length;
    if (bytes > limit) throw new Error("LIMIT");
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, bytes);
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
  if (
    env.EIPET_PHYSICAL !== "true" ||
    env.EIPET_PROVIDER !== "simulated" ||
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
  return { host, peer, token, upstream, cert, privateKey };
}
export function gateway(options, fetchUpstream = fetch) {
  const expected = Buffer.from(`Bearer ${options.token}`);
  const cancelled = new Map();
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
      if (!deviceRoute(req.method, req.url)) return fail(404, "ROUTE");
      if (!matches(req.headers.authorization, expected)) return fail(401, "DEVICE_AUTH");
      const headers = { Authorization: `Bearer ${options.upstream}` };
      let body;
      const now = Date.now();
      for (const [id, until] of cancelled) if (until <= now) cancelled.delete(id);
      if (req.method === "DELETE") {
        if (cancelled.size >= 128) cancelled.delete(cancelled.keys().next().value);
        cancelled.set(req.url.split("/").at(-1), now + 60000);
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
