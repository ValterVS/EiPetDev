import { useEffect, useReducer, useState } from "react";
import { health, interact } from "./api";
import { type Device, type Event, initial, labels, transition } from "./machine";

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
  const offline = device.phase === "offline";
  const booting = device.phase === "booting";

  useEffect(() => {
    if (offline || booting) return;
    const controller = new AbortController();
    async function check() {
      const ok = await health(
        AbortSignal.any([controller.signal, AbortSignal.timeout(3000)]),
      ).catch(() => false);
      if (!controller.signal.aborted) setConnected(ok);
    }
    check();
    const poll = setInterval(check, 10000);
    return () => {
      controller.abort();
      clearInterval(poll);
    };
  }, [offline, booting]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (device.phase === "booting")
      timer = setTimeout(() => dispatch(sendAction({ type: "ready" })), 550);
    if (device.phase === "speaking")
      timer = setTimeout(() => dispatch(sendAction({ type: "finish" })), 1700);
    if (device.phase === "thinking") {
      // A chamada começa imediatamente. O tempo mínimo torna o estado visível mesmo em localhost.
      const visible = new Promise<void>((resolve) => {
        timer = setTimeout(resolve, 650);
      });
      const result = interact(
        device.draft.trim(),
        AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      ).catch(() => null);
      Promise.all([visible, result]).then(([, reply]) => {
        if (signal.aborted) return;
        setConnected(Boolean(reply));
        dispatch(sendAction(reply ? { type: "received", reply } : { type: "failed" }));
      });
    }
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [device]);

  return {
    device,
    history,
    connected: booting ? null : connected,
    send: (event: Event) => dispatch(sendAction(event)),
  };
}
