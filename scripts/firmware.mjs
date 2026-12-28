import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const cwd = fileURLToPath(new URL("../firmware/device/", import.meta.url));
const run = (cmd, ...args) => execFileSync(cmd, args, { cwd, stdio: "inherit" });
const include = process.env.EIPET_ARDUINOJSON_INCLUDE;
if (!include) run("pio", "run", "-e", "native");
mkdirSync(new URL("../firmware/device/.pio/", import.meta.url), { recursive: true });
const suffix = process.platform === "win32" ? ".exe" : "";
for (const [src, name] of [
  ["test/native.cpp", "check"],
  ["test/physical.cpp", "check-physical"],
  ["test/text.cpp", "check-text"],
  ["src/native.cpp", "emulator"],
]) {
  const out = `.pio/${name}${suffix}`;
  run(
    process.env.CXX || "g++",
    "-std=c++17",
    "-Wall",
    "-Wextra",
    "-Werror",
    "-Iinclude",
    "-I",
    include || ".pio/libdeps/native/ArduinoJson/src",
    src,
    "-o",
    out,
  );
  if (name.startsWith("check")) run(out);
}
