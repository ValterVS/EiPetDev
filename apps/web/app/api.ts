import Ajv from "ajv/dist/2020";
import contract from "../../../packages/contracts/openapi.v2.json";
import conversations from "../../../packages/contracts/openapi.v3.json";
import type { Preferences } from "./pet";
export type Memory = Record<
  keyof typeof conversations.components.schemas.Memory.properties,
  string
>;
export type Stage = "new" | "exploring" | "validating" | "mature" | "archived";
export type Idea = {
  id: string | null;
  title: string;
  original: string;
  stage: Stage;
  version: number;
  turns: number;
  memory: Memory;
  createdAt: string;
  updatedAt: string;
};
export type Thread = { idea: Idea; items: Item[] };

export type Reply = {
  title: string;
  summary: string;
  assessment: string;
  strengths: string[];
  risks: string[];
  hypotheses: string[];
  nextAction: string;
  question: string | null;
  speech: string;
  emotion: "happy" | "curious" | "thoughtful";
  reaction: "bounce" | "sparkle" | "nod";
};
export type Metrics = {
  provider: "openai" | "simulated";
  model: string;
  latencyMs: number;
  costMicroUsd: number;
  inputTokens: number | null;
  outputTokens: number | null;
};
export type Item = {
  id: string;
  createdAt: string;
  mode: "idea";
  source: "text" | "voice";
  text: string;
  analysis: Reply;
  metrics: Metrics;
};
export type Capabilities = {
  provider: Metrics["provider"];
  external: boolean;
  evaluation: string;
  transcription: string;
  evaluationReserve: number;
  transcriptionReserve: number;
  serverSpeech: false;
};
export type Accounting = {
  limitMicroUsd: number;
  availableMicroUsd: number;
  committedMicroUsd: number;
  reservedMicroUsd: number;
  uncertainMicroUsd: number;
  completedMicroUsd: number;
  evaluationCap: number;
  transcriptionCap: number;
  groups: {
    provider: string;
    model: string;
    capability: string;
    committed: number;
    inputs: number | null;
    outputs: number | null;
  }[];
};
type Responses = {
  PetProfile: { preferences: Preferences | null; bond: number };
  Accounting: Accounting;
  Capabilities: Capabilities;
  Settings: { historyEnabled: boolean };
  Usage: { limitMicroUsd: number; committedMicroUsd: number; uncertainMicroUsd: number };
  Evaluation: { value: Reply; metrics: Metrics };
  Transcription: { value: string; metrics: Metrics };
  History: Item[];
  Item: Item;
  Health: { status: "UP" };
  TurnResult: { idea: Idea; item: Item };
  Thread: Thread;
  Idea: Idea;
  Library: Idea[];
  None: undefined;
};
const ajv = new Ajv();
const schemas = contract.components.schemas;
for (const [name, schema] of Object.entries(schemas))
  ajv.addSchema(schema, `#/components/schemas/${name}`);
const v3 = new Ajv();
for (const [name, schema] of Object.entries(conversations.components.schemas))
  v3.addSchema(schema, `#/components/schemas/${name}`);
const base = `${contract.servers[0].url}/api`;
export class ApiError extends Error {}
export async function api<K extends keyof Responses>(
  path: string,
  key: K,
  opts: RequestInit = {},
): Promise<Responses[K]> {
  const modern =
    path.startsWith("/pet") ||
    path.startsWith("/ideas") ||
    path === "/turns" ||
    path === "/accounting";
  const response = await fetch(base + (modern ? "/v3" : "/v2") + path, {
    cache: "no-store",
    ...opts,
    signal: opts.signal ?? AbortSignal.timeout(5000),
  });
  if (response.status === 204 && key === "None") return undefined as Responses[K];
  const data = await response.json();
  if (!response.ok) {
    throw new ApiError(ajv.validate(schemas.Failure, data) ? data.message : "Erro na API local.");
  }
  if (!(modern ? v3 : ajv).validate(`#/components/schemas/${key}`, data))
    throw new Error("Resposta incompatível.");
  return data;
}
export function operation(provider: string, body: Blob | string, signal: AbortSignal) {
  const id = crypto.randomUUID();
  const headers = {
    "X-Provider": provider,
    "Idempotency-Key": id,
    "Content-Type": typeof body === "string" ? "application/json" : body.type.split(";")[0],
  };
  const cancel = () => {
    void api(`/operations/${id}`, "None", { method: "DELETE" }).catch(() => {});
  };
  signal.addEventListener("abort", cancel, { once: true });
  const opts = { signal, headers, body, method: "POST" };
  const result =
    typeof body === "string"
      ? api("/turns", "TurnResult", opts)
      : api("/transcriptions", "Transcription", opts);
  return result.finally(() => signal.removeEventListener("abort", cancel));
}
