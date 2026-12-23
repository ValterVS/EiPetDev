import type { Event } from "./machine";

export type Send = (event: Event) => void;
export type Capture = { stop: () => void; cancel: () => void };
const limit = 4 * 1024 * 1024;

export function capture(send: Send): Capture {
  let disposed = false;
  let stream: MediaStream | undefined;
  let recorder: MediaRecorder | undefined;
  let chunks: Blob[] = [];
  let bytes = 0;
  let timer: ReturnType<typeof setTimeout>;
  function release() {
    clearTimeout(timer);
    stream?.getTracks().forEach((track) => {
      track.stop();
    });
  }
  function stop() {
    if (recorder?.state === "recording") recorder.stop();
    release();
  }
  function cancel() {
    disposed = true;
    chunks = [];
    stop();
  }
  function fail(message: string) {
    if (disposed) return;
    cancel();
    send({ type: "failed", message });
  }
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined")
      return fail("Gravação indisponível. Use texto ou um navegador compatível em localhost.");
    const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((type) =>
      MediaRecorder.isTypeSupported(type),
    );
    if (!mimeType) return fail("O navegador não oferece WebM ou MP4.");
    timer = setTimeout(() => fail("Tempo para autorizar o microfone esgotado."), 30000);
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      clearTimeout(timer);
      if (disposed) {
        release();
        return;
      }
      recorder = new MediaRecorder(stream, { mimeType, audioBitsPerSecond: 64000 });
      recorder.onerror = () => fail("Falha na gravação.");
      recorder.ondataavailable = ({ data }) => {
        if (disposed) return;
        bytes += data.size;
        if (bytes > limit) fail("A gravação excedeu 4 MiB.");
        else if (data.size) chunks.push(data);
      };
      recorder.onstop = () => {
        release();
        if (disposed) return;
        if (!chunks.length) return fail("Nenhum áudio capturado.");
        const audio = new Blob(chunks, { type: mimeType.split(";")[0] });
        disposed = true;
        chunks = [];
        send({ type: "recorded", audio });
      };
      recorder.start(250);
      send({ type: "authorized" });
      // Margem para o último quadro e o preenchimento do codec.
      timer = setTimeout(stop, 29500);
    } catch (error) {
      const name = error && typeof error === "object" && "name" in error ? error.name : "";
      fail(
        name === "NotAllowedError"
          ? "Permissão do microfone negada."
          : name === "NotFoundError"
            ? "Microfone não encontrado."
            : "Não foi possível iniciar o microfone.",
      );
    }
  }
  void start();
  return { stop, cancel };
}

export interface SpeechOutput {
  play(text: string, volume: number, send: Send): () => void;
}
export const browserSpeech: SpeechOutput = {
  play(text, volume, send) {
    const engine = window.speechSynthesis;
    if (!volume || !engine || typeof SpeechSynthesisUtterance === "undefined") {
      send({
        type: "finish",
        message: volume ? "Voz sintetizada indisponível neste navegador." : undefined,
      });
      return () => {};
    }
    let live = true;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "pt-BR";
    utterance.volume = volume;
    const voices = engine.getVoices().filter((v) => /^pt[-_]br$/i.test(v.lang));
    utterance.voice = voices.find((v) => v.localService) ?? voices[0] ?? null;
    const timeout = setTimeout(
      () => finish("Tempo da síntese esgotado."),
      Math.max(45000, text.length * 160),
    );
    function cancel() {
      if (!live) return;
      live = false;
      clearTimeout(timeout);
      engine.cancel();
    }
    function finish(message?: string) {
      if (!live) return;
      cancel();
      send({ type: "finish", message });
    }
    utterance.onstart = () => {
      if (live) send({ type: "play" });
    };
    utterance.onend = () => finish();
    utterance.onerror = () => finish("Não foi possível reproduzir a voz sintetizada.");
    try {
      engine.cancel();
      engine.speak(utterance);
    } catch {
      finish("Síntese indisponível.");
    }
    return cancel;
  },
};
