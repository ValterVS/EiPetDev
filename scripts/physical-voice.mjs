import { spawn } from "node:child_process";
import { createHash } from "node:crypto";

export const maxPcm = 960000;
export const validPcm = (size) => size >= 3200 && size <= maxPcm && size % 2 === 0;

// Uma operação de transcrição e uma de avaliação, ambas derivadas do pedido físico.
export function voiceTurnId(id) {
  const h = createHash("sha256").update(`eipet-voice-turn:${id}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-8${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

function pipe(command, args, input, limit, signal) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      stdio: ["pipe", "pipe", "ignore"],
      signal,
      windowsHide: true,
    });
    const output = Buffer.alloc(limit);
    let size = 0;
    let overflow = false;
    child.stdin.on("error", () => {});
    child.stdout.on("data", (chunk) => {
      if (overflow || chunk.length + size > limit) {
        overflow = true;
        child.kill();
      } else {
        chunk.copy(output, size);
        size += chunk.length;
      }
      chunk.fill(0);
    });
    child.on("error", () => {
      output.fill(0);
      reject(new Error("TTS"));
    });
    child.on("close", (code) => {
      if (!overflow && code === 0 && size) resolve(output.subarray(0, size));
      else {
        output.fill(0);
        reject(new Error("TTS"));
      }
    });
    child.stdin.end(input);
  });
}

export async function synthesize(text, signal) {
  const wav = await pipe(
    "espeak-ng",
    ["-v", "pt-br", "--stdin", "--stdout"],
    text,
    2000000,
    signal,
  );
  try {
    return await pipe(
      "ffmpeg",
      [
        "-nostdin",
        "-loglevel",
        "error",
        "-i",
        "pipe:0",
        "-t",
        "30",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-f",
        "s16le",
        "pipe:1",
      ],
      wav,
      maxPcm,
      signal,
    );
  } finally {
    wav.fill(0);
  }
}
