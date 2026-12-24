import { useCallback, useEffect, useEffectEvent, useReducer, useRef, useState } from "react";
import { ApiError, api, type Capabilities, operation, type Thread } from "./api";
import { type Device, type Event, initial, labels, transition } from "./machine";
import { usePet } from "./use-pet";
import { browserSpeech, type Capture, capture } from "./voice";

type Entry = { id: number; time: string; message: string };
type Session = { device: Device; history: Entry[]; serial: number };
function reduce(session: Session, action: Event & { time: string }): Session {
  const device = transition(session.device, action);
  if (device === session.device) return session;
  if (device.phase === session.device.phase && action.type !== "restart")
    return { ...session, device };
  const serial = session.serial + 1;
  const message =
    action.type === "restart" ? "Dispositivo reiniciado" : (device.error ?? labels[device.phase]);
  return {
    device,
    serial,
    history: [{ id: serial, time: action.time, message }, ...session.history].slice(0, 8),
  };
}
function sendAction(event: Event) {
  return { ...event, time: new Date().toLocaleTimeString("pt-BR") };
}
export function useSimulator() {
  const [{ device, history }, dispatch] = useReducer(reduce, {
    device: initial,
    history: [],
    serial: 0,
  });
  const [connected, setConnected] = useState<boolean | null>(null);

  const [caps, setCaps] = useState<Capabilities>();
  const [volume, setVolume] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [thread, setThread] = useState<Thread>();
  const [saving, setSaving] = useState<boolean>();
  const recording = useRef<Capture | null>(null);
  const send = useCallback((event: Event) => {
    if (["restart", "offline", "simulate", "cancel"].includes(event.type)) {
      recording.current?.cancel();
      recording.current = null;
    }
    if (event.type === "restart") setThread(undefined);
    dispatch(sendAction(event));
  }, []);
  const offline = device.phase === "offline";
  const booting = device.phase === "booting";
  const profile = usePet(!offline && connected === true, refresh);
  const silent = muted || profile.pet.voice === "text";
  const playback = device.phase === "speaking" || device.phase === "preparing";
  const volumeRef = useRef(volume);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(
    () => () => {
      recording.current?.cancel();
    },
    [],
  );
  // Nunca repita uma operação nem troque o destino de um áudio durante a captura.
  const capsRef = useRef(false);
  const busy = ["requesting", "recording", "transcribing", "thinking"].includes(device.phase);
  useEffect(() => {
    if (offline || booting) capsRef.current = false;
    if (offline || booting || busy) return;
    const controller = new AbortController();
    async function check() {
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(4000)]);
      try {
        const [provider] = await Promise.all([
          api("/capabilities", "Capabilities", { signal }),
          api("/ready", "Health", { signal }),
        ]);
        if (!controller.signal.aborted) {
          setConnected(true);
          setCaps(provider);
          capsRef.current = true;
        }
      } catch {
        if (!controller.signal.aborted) setConnected(false);
      }
    }
    if (!capsRef.current) void check();
    const interval = setInterval(check, 10000);
    return () => {
      controller.abort();
      clearInterval(interval);
    };
  }, [offline, booting, busy]);

  useEffect(() => {
    if (!booting) return;
    const timer = setTimeout(() => send({ type: "ready" }), 550);
    return () => clearTimeout(timer);
  }, [booting, send]);

  const prepareTurn = useEffectEvent(() => {
    const idea = thread?.idea;
    const ephemeral = idea?.id === null;
    const clip = (text: string) => Array.from(text).slice(0, 240).join("");
    return JSON.stringify({
      text: device.draft.trim(),
      source: device.voice ? "voice" : "text",
      ideaId: idea?.id ?? null,
      version: idea?.version ?? 0,
      temporary: ephemeral || saving !== true,
      session: ephemeral
        ? {
            original: idea.original,
            memory: idea.memory,
            recent: thread?.items
              .slice(-3)
              .map((item) => ({ user: clip(item.text), assistant: clip(item.analysis.speech) })),
          }
        : null,
    });
  });

  const provider = caps?.provider;
  useEffect(() => {
    if (device.phase !== "thinking" && device.phase !== "transcribing") return;
    if (!provider) {
      send({ type: "failed", message: "Verifique a conexão com a API." });
      return;
    }
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(42000)]);
    const body = device.audio ?? prepareTurn();
    let timer: ReturnType<typeof setTimeout>;
    const visible = new Promise<void>((resolve) => {
      timer = setTimeout(resolve, 500);
    });
    Promise.all([visible, operation(provider, body, signal)])
      .then(([, result]) => {
        if (controller.signal.aborted) return;
        setConnected(true);
        setRefresh((n) => n + 1);
        if (!("item" in result)) send({ type: "transcribed", text: result.value });
        else {
          const { item, idea } = result;
          setThread((prev) => ({ idea, items: [...(prev?.items ?? []), item] }));
          send({ type: "received", reply: item.analysis, metrics: item.metrics });
        }
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        if (!(error instanceof ApiError)) setConnected(false);
        setRefresh((n) => n + 1);
        send({
          type: "failed",
          message:
            error instanceof ApiError
              ? error.message
              : signal.aborted
                ? "Tempo de resposta esgotado."
                : undefined,
        });
      });
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [device, provider, send]);

  useEffect(() => {
    if (playback && device.reply)
      return browserSpeech.play(device.reply.speech, silent ? 0 : volumeRef.current, send);
  }, [device.reply, playback, silent, send]);

  function record() {
    if (recording.current && device.phase === "recording") {
      recording.current.stop();
      return;
    }
    if (!provider || !["idle", "review", "listening", "error"].includes(device.phase)) return;
    recording.current?.cancel();
    send({ type: "record" });
    recording.current = capture(send);
  }
  return {
    device,
    history,
    profile,
    connected: booting ? null : connected,
    caps,
    send,
    record,
    volume,
    setVolume,
    muted,
    setMuted,
    refresh,
    thread,
    saving,
    setSaving,
    open(next?: Thread) {
      send({ type: "restart" });
      setThread(next);
    },
  };
}
