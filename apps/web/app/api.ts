import Ajv from "ajv/dist/2020";
import contract from "../../../packages/contracts/openapi.v1.json";

export type Reply = {
  title: string;
  speech: string;
  emotion: "happy" | "curious";
  reaction: "sparkle" | "bounce";
  nextState: "idle";
};

const ajv = new Ajv();
const { schemas } = contract.components;
const isReply = ajv.compile<Reply>(schemas.Reply);
const isHealthy = ajv.compile(schemas.Health);
const base = contract.servers[0].url;

export async function health(signal: AbortSignal) {
  const response = await fetch(`${base}/api/health`, { signal, cache: "no-store" });
  return response.ok && isHealthy(await response.json());
}

export async function interact(text: string, signal: AbortSignal): Promise<Reply> {
  const response = await fetch(`${base}/api/v1/interactions`, {
    signal,
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  if (!response.ok) throw new Error("Falha na interação");
  const body: unknown = await response.json();
  if (!isReply(body)) throw new Error("Resposta incompatível");
  return body;
}
