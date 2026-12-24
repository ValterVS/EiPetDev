package dev.eipet;

import java.io.*;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.Arrays;
import java.util.concurrent.*;

final class Audio {
    static final int MAX_FILE = 4 * 1024 * 1024;
    private static final int RATE = 16000;
    private static final int MAX_PCM = RATE * 2 * 30;
    private static final Semaphore slots = new Semaphore(2);

    static byte[] decode(InputStream stream, String mime) {
        if (!slots.tryAcquire()) throw new Problem(429, "BUSY", "Aguarde outra gravação terminar.");
        byte[] file = null;
        try {
            file = stream.readNBytes(MAX_FILE + 1);
            if (file.length > MAX_FILE) throw new Problem(413, "SIZE", "Limite de áudio de 4 MiB.");
            if (file.length < 12) throw invalid();
            var buffer = ByteBuffer.wrap(file);
            boolean webm = mime.equals("audio/webm") && buffer.getInt(0) == 0x1a45dfa3;
            boolean mp4 = mime.equals("audio/mp4") && buffer.getInt(4) == 0x66747970;
            if (!webm && !mp4) throw invalid();
            return normalize(file, webm ? "matroska" : "mov");
        } catch (IOException e) {
            throw invalid();
        } finally {
            if (file != null) Arrays.fill(file, (byte) 0);
            slots.release();
        }
    }

    private static byte[] normalize(byte[] bytes, String format) {
        // Sem nomes de arquivo, shell ou acesso a URLs. Medimos amostras, não metadados.
        Process process;
        try {
            process =
                    new ProcessBuilder(
                                    "ffmpeg",
                                    "-nostdin",
                                    "-v",
                                    "error",
                                    "-xerror",
                                    "-protocol_whitelist",
                                    "pipe",
                                    "-threads",
                                    "1",
                                    "-f",
                                    format,
                                    "-i",
                                    "pipe:0",
                                    "-map",
                                    "0:a:0",
                                    "-t",
                                    "30.1",
                                    "-ac",
                                    "1",
                                    "-ar",
                                    "16000",
                                    "-f",
                                    "s16le",
                                    "pipe:1")
                            .redirectError(ProcessBuilder.Redirect.DISCARD)
                            .start();
        } catch (IOException e) {
            throw new Problem(503, "DECODER", "Instale o FFmpeg para usar o microfone.");
        }
        try (var pool = Executors.newVirtualThreadPerTaskExecutor()) {
            try {
                var writer =
                        pool.submit(
                                () -> {
                                    try (var out = process.getOutputStream()) {
                                        out.write(bytes);
                                    }
                                    return true;
                                });
                var reader =
                        pool.submit(
                                () -> {
                                    try (var in = process.getInputStream()) {
                                        return in.readNBytes(MAX_PCM + 8192);
                                    }
                                });
                if (!process.waitFor(8, TimeUnit.SECONDS) || process.exitValue() != 0)
                    throw invalid();
                writer.get();
                byte[] pcm = reader.get();
                return wav(pcm);
            } finally {
                process.destroyForcibly();
            }
        } catch (InterruptedException | ExecutionException e) {
            throw invalid();
        }
    }

    static byte[] pcm(InputStream stream) {
        try {
            return wav(stream.readNBytes(MAX_PCM + 1));
        } catch (IOException e) {
            throw invalid();
        }
    }

    private static byte[] wav(byte[] pcm) {
        try {
            if (pcm.length < 3200 || pcm.length > MAX_PCM || pcm.length % 2 != 0)
                throw new Problem(422, "AUDIO", "Duração ou tamanho de áudio inválido.");
            return ByteBuffer.allocate(44 + pcm.length)
                    .order(ByteOrder.LITTLE_ENDIAN)
                    .putInt(0x46464952)
                    .putInt(36 + pcm.length)
                    .putInt(0x45564157)
                    .putInt(0x20746d66)
                    .putInt(16)
                    .putShort((short) 1)
                    .putShort((short) 1)
                    .putInt(RATE)
                    .putInt(RATE * 2)
                    .putShort((short) 2)
                    .putShort((short) 16)
                    .putInt(0x61746164)
                    .putInt(pcm.length)
                    .put(pcm)
                    .array();
        } finally {
            Arrays.fill(pcm, (byte) 0);
        }
    }

    static Problem invalid() {
        return new Problem(422, "AUDIO", "Envie áudio WebM ou MP4 válido de 0,1 a 30 segundos.");
    }
}
