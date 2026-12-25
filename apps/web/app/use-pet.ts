import { useEffect, useRef, useState } from "react";
import { api } from "./api";
import type { Device } from "./machine";
import {
  cooldown,
  currentPet,
  defaults,
  idlePose,
  type Pose,
  type Preferences,
  phaseState,
  pose,
} from "./pet";

// As mudanças valem na aba até o usuário confirmar a gravação.
export function usePet(online: boolean, refresh: number) {
  const [pet, set] = useState(defaults());
  const [bond, count] = useState<number>();
  const [pending, wait] = useState(false);
  const [notice, tell] = useState("");
  const edited = useRef(false);
  const loaded = useRef(false);
  const serial = useRef(0);
  useEffect(() => {
    if (!online || pending) return;
    const stop = new AbortController();
    const index = ++serial.current;
    api("/pet", "PetProfile", { signal: stop.signal })
      .then((result) => {
        if (stop.signal.aborted || index !== serial.current) return;
        count(result.bond);
        if (!edited.current && (!loaded.current || refresh === 0))
          set(currentPet(result.preferences));
        loaded.current = true;
      })
      .catch(() => {
        if (!stop.signal.aborted && index === serial.current)
          tell("Perfil indisponível. Ajustes apenas nesta aba.");
      });
    return () => stop.abort();
  }, [online, refresh, pending]);
  async function persist(action: "save" | "remove" | "reset") {
    if (pending || !online) return;
    wait(true);
    serial.current++;
    try {
      const result = await api(
        action === "reset" ? "/pet/bond" : "/pet",
        "PetProfile",
        action === "save"
          ? {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(pet),
            }
          : { method: "DELETE" },
      );
      if (action !== "reset") {
        edited.current = false;
        set(currentPet(result.preferences));
      }
      count(result.bond);
      tell(
        action === "reset"
          ? "Vínculo reiniciado."
          : action === "save"
            ? "Preferências salvas."
            : "Personalização excluída.",
      );
    } catch {
      tell("Não foi possível confirmar a alteração. Verifique a API.");
    } finally {
      wait(false);
    }
  }
  return {
    pet,
    bond,
    pending,
    notice,
    online,
    persist,
    change(value: Preferences) {
      edited.current = true;
      set(value);
      tell("Prévia nesta aba. Salve para manter.");
    },
  };
}

// O relógio visual não conhece a API, a voz nem o histórico de conversas.
export function usePose(
  p: Preferences,
  device: Device,
  reduced: boolean,
  connected: boolean | null,
  resumed: boolean,
) {
  const [ambient, set] = useState<Pose>();
  const previous = useRef(device.phase);
  const lastCelebration = useRef(-Infinity);
  const { phase, reply } = device;
  useEffect(() => {
    const from = previous.current;
    previous.current = phase;
    set(undefined);
    if (phase !== "idle" || reduced || !p.frequency || !p.intensity) return;
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    const start = performance.now();
    let timer: ReturnType<typeof setTimeout>;
    const interval = cooldown[p.frequency];
    function tick() {
      const elapsed = Math.floor(performance.now() - start);
      if (media?.matches) {
        set(undefined);
        return;
      }
      set(idlePose(p, elapsed, false));
      if (elapsed >= 180000) return;
      const offset = elapsed % interval;
      timer = setTimeout(tick, (offset < 900 ? 900 : interval) - offset);
    }
    function schedule() {
      clearTimeout(timer);
      set(undefined);
      if (!media?.matches) timer = setTimeout(tick, interval);
    }
    schedule();
    if (!media?.matches) {
      const complete = from === "speaking" || from === "preparing";
      if (complete && start - lastCelebration.current >= interval) {
        set(pose(p, "celebrate"));
        lastCelebration.current = start;
        timerAfterEvent();
      } else if (from === "booting" && resumed) {
        set({ ...pose(p, "idle"), face: p.warmth >= 2 ? "happy" : "curious", motion: "nod" });
        timerAfterEvent();
      }
    }
    function timerAfterEvent() {
      clearTimeout(timer);
      timer = setTimeout(() => {
        set(undefined);
        timer = setTimeout(tick, interval - 1400);
      }, 1400);
    }
    media?.addEventListener("change", schedule);
    return () => {
      clearTimeout(timer);
      media?.removeEventListener("change", schedule);
    };
  }, [phase, p, reduced, resumed]);
  if (phase !== "idle") return pose(p, phaseState[phase], reply);
  if (connected === false) return pose(p, "offline");
  return (!reduced && ambient) || pose(p, "idle");
}
