// Gera, com o eSpeak NG local, a frase do ensaio de alto-falante. A saída não é versionada.
import { writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { synthesize } from "./physical-voice.mjs";

const pcm = await synthesize("Teste de som do EiPet.", AbortSignal.timeout(15000));
const samples = Array.from({ length: pcm.length / 2 }, (_, i) => pcm.readInt16LE(i * 2));
pcm.fill(0);
if (samples.length > 16000 * 3) throw new Error("Frase longa demais para o ensaio");
const rows = [];
for (let at = 0; at < samples.length; at += 16) rows.push(samples.slice(at, at + 16).join(","));
writeFileSync(
  fileURLToPath(new URL("../firmware/device/include/physical_speaker.local.hpp", import.meta.url)),
  `#pragma once\n#include <cstdint>\n// Fala sintética gerada localmente.\ninline constexpr int16_t benchPhrase[] = {\n${rows.join(",\n")}};\n`,
);
console.log(`Frase gerada: ${(samples.length / 16000).toFixed(2)} s.`);
