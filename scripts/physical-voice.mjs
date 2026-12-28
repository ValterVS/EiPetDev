import { spawn } from "node:child_process";
import { createHash } from "node:crypto";

export const maxPcm = 960000;
export const validPcm = (size) => size >= 3200 && size <= maxPcm && size % 2 === 0;
// A resposta falada é maior que a captura: até 120 s. Acima disso a síntese falha, sem cortar.
export const maxSpeech = 16000 * 2 * 120;
export const validSpeech = (size) => size >= 3200 && size <= maxSpeech && size % 2 === 0;

const maxGain = 10 ** (36 / 20);
const targetPeak = 16384; // -6 dBFS
const fromDb = (db) => 32768 * 10 ** (db / 20);

// Ganho só quando há atividade acima do ruído: silêncio e estalos isolados passam intactos.
function speechGain(pcm, mean) {
  const windows = [];
  for (let start = 0; start + 3200 <= pcm.length; start += 3200) {
    let energy = 0;
    for (let at = start; at < start + 3200; at += 2) energy += (pcm.readInt16LE(at) - mean) ** 2;
    windows.push(Math.sqrt(energy / 1600));
  }
  windows.sort((a, b) => a - b);
  // Exige ao menos três janelas de 100 ms para ignorar um estalo.
  const active = windows.at(-3) ?? 0;
  const floor = windows[Math.floor((windows.length - 1) * 0.1)] ?? 0;
  if (active < fromDb(-56) || (active < fromDb(-40) && active < floor * 2)) return 1;
  const sorted = new Uint16Array(pcm.length / 2);
  for (let i = 0; i < sorted.length; i++)
    sorted[i] = Math.abs(Math.round(pcm.readInt16LE(i * 2) - mean));
  sorted.sort();
  // Percentil 99,9: poucos picos não limitam o ganho e são contidos na saída.
  const peak = sorted[Math.floor((sorted.length - 1) * 0.999)];
  sorted.fill(0);
  return Math.max(1, Math.min(maxGain, targetPeak / Math.max(1, peak)));
}

// Altera o próprio buffer, sem criar outra cópia do áudio. Devolve o ganho em dB.
export function normalizePcm(pcm) {
  let mean = 0;
  for (let at = 0; at < pcm.length; at += 2) mean += pcm.readInt16LE(at);
  mean /= pcm.length / 2;
  const gain = speechGain(pcm, mean);
  if (gain === 1) return 0;
  for (let at = 0; at < pcm.length; at += 2) {
    const value = Math.round((pcm.readInt16LE(at) - mean) * gain);
    pcm.writeInt16LE(Math.max(-32767, Math.min(32767, value)), at);
  }
  return 20 * Math.log10(gain);
}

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
    // WAV a 22.050 Hz, com folga sobre os 120 s.
    44100 * 125,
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
        "121",
        "-ac",
        "1",
        "-ar",
        "16000",
        "-f",
        "s16le",
        "pipe:1",
      ],
      wav,
      maxSpeech,
      signal,
    );
  } finally {
    wav.fill(0);
  }
}
