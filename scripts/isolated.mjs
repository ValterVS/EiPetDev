import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";

const task = process.argv[2];
if (!["test", "verify", "e2e", "contract", "device"].includes(task))
  throw new Error("Tarefa inválida");
const env = {
  ...process.env,
  POSTGRES_PASSWORD: randomUUID(),
  EIPET_PROVIDER: "simulated",
  EIPET_TEST: "true",
};
delete env.OPENAI_API_KEY;
delete env.EIPET_DEVICE_TOKEN;
if (task === "device" || task === "e2e") {
  execFileSync(process.execPath, ["scripts/firmware.mjs"], { env, stdio: "inherit" });
  env.EIPET_DEVICE_TOKEN = randomUUID() + randomUUID();
}
const project = `eipet-test-${randomUUID()}`;
function compose(args, output = false) {
  return execFileSync("docker", ["compose", "-p", project, "-f", "compose.test.yaml", ...args], {
    env,
    encoding: "utf8",
    stdio: output ? "pipe" : "inherit",
  });
}
try {
  compose(["up", "-d", "--wait"]);
  env.POSTGRES_PORT = compose(["port", "db", "5432"], true).trim().split(":").at(-1);
  if (!/^\d+$/.test(env.POSTGRES_PORT)) throw new Error("Porta de teste inválida");
  env.SPRING_DATASOURCE_URL = `jdbc:postgresql://127.0.0.1:${env.POSTGRES_PORT}/eipet`;
  env.SPRING_DATASOURCE_USERNAME = "eipet";
  env.SPRING_DATASOURCE_PASSWORD = env.POSTGRES_PASSWORD;
  delete env.SPRING_APPLICATION_JSON;
  delete env.SPRING_FLYWAY_URL;
  if (["test", "verify"].includes(task)) {
    execFileSync(process.execPath, ["scripts/api.mjs", task], { env, stdio: "inherit" });
  } else {
    execFileSync(process.execPath, [process.env.npm_execpath, "--filter", "web", task], {
      env,
      stdio: "inherit",
    });
  }
} finally {
  compose(["down"]);
}
