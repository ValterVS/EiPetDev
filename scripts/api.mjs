import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const goals = new Map([
  ["dev", ["spring-boot:run", "-Dspring-boot.run.profiles=local"]],
  ["test", ["test"]],
  ["verify", ["verify"]],
]);
const args = goals.get(process.argv[2]);
if (!args) throw new Error("Use dev, test ou verify");
if (process.argv[2] === "dev" && existsSync(".env") && !process.env.EIPET_TEST) {
  process.loadEnvFile(".env");
}
const windows = process.platform === "win32";
const result = spawnSync(windows ? "mvnw.cmd" : "./mvnw", args, {
  cwd: fileURLToPath(new URL("../services/api/", import.meta.url)),
  stdio: "inherit",
  shell: windows,
});
if (result.error) throw result.error;
process.exitCode = result.status ?? 1;
