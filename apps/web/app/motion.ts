import { useEffect, useRef } from "react";
import type { Pose, Preferences } from "./pet";

type Motion = Pose["motion"] | "breathe" | "shake" | "dim" | "sleep";
const tau = 2 * Math.PI;
const round = (n: number) => Math.round(1000 * n) / 1000;

// Tempo virtual em segundos. Operações puras, nas unidades 120 × 90 da cena.
export function sample(t: number, motion: Motion, energy: number, intensity: number) {
  const strength = [0, 0.66, 1, 1.28][intensity] ?? 0;
  const period = (2.55 - 0.32 * energy) * (motion === "sleep" ? 2.4 : motion === "dim" ? 1.7 : 1);
  const phase = (t * tau) / period;
  const wave = Math.sin(phase);
  const up = (1 - Math.cos(phase)) / 2;
  const flick = t % (3.8 - energy * 0.34);
  const blink = Math.min(1, Math.max(0.07, (Math.abs(flick - 0.82) - 0.055) / 0.105));
  const jump = Math.max(0, Math.sin(phase)) ** 2;
  const lift =
    motion === "bounce"
      ? 3 * up + 8 * jump
      : motion === "sleep"
        ? 3 * up
        : motion === "nod"
          ? 3 * up
          : 6.3 * up;
  const wobble = motion === "shake" ? Math.sin(phase * 5) * Math.max(0, wave) * 4 : 0;
  const nod = motion === "nod" ? 8 * up : 0;
  return {
    x: round(strength * (1.75 * Math.sin(phase * 0.5) + wobble)),
    y: round(-strength * lift),
    angle: round(strength * (3 * wave + nod + wobble)),
    breath: round(strength * 0.065 * up),
    blink: round(blink),
    gaze: round(strength * 2.1 * Math.sin(phase * 0.75)),
    mouth: round(0.2 + 0.85 * (0.5 - 0.5 * Math.cos(t * tau * 2.7))),
    swing: round(strength * 14 * Math.sin(phase * 1.5)),
    pulse: round(0.5 + 0.5 * Math.cos(phase * 2)),
    phase,
  };
}

function renderer(
  svg: SVGSVGElement,
  state: Pose["state"],
  motion: Motion,
  face: Pose["face"],
  mascot: Preferences["mascot"],
) {
  const part = (name: string) => svg.querySelector<SVGElement>(name);
  const actor = part(".actor"),
    body = part(".pulse"),
    eyes = face === "closed" || face === "oops" ? null : part(".eyes"),
    gaze = part(".gaze"),
    mouth = part(".mouth"),
    shadow = part(".ground"),
    cue = part(".cue");
  const details = svg.querySelectorAll<SVGElement>(".tuft,.frill,.ear,.tail");
  const lamps = svg.querySelectorAll<SVGElement>(".lamp");
  const dots = svg.querySelectorAll<SVGElement>(".dot");
  const pose = (el: SVGElement | null, value: string) => el?.setAttribute("transform", value);
  return (f: ReturnType<typeof sample>) => {
    pose(actor, `translate(${f.x} ${f.y}) rotate(${f.angle})`);
    if (motion === "dim") actor?.setAttribute("opacity", String(0.58 + 0.42 * f.pulse));
    pose(body, `translate(0 22) scale(${1 - f.breath * 0.55} ${1 + f.breath}) translate(0 -22)`);
    pose(shadow, `translate(60 0) scale(${1 + f.y * 0.022} 1) translate(-60 0)`);
    pose(eyes, `translate(0 -2) scale(1 ${f.blink}) translate(0 2)`);
    pose(gaze, `translate(${f.gaze} 0)`);
    if (state === "talk")
      pose(
        mouth,
        `translate(0 3) scale(${mascot === "rebim" ? 1.12 : 1} ${f.mouth}) translate(0 -3)`,
      );
    details.forEach((el) => {
      const pivot = el.classList.contains("tail")
        ? "9 15"
        : el.classList.contains("frill")
          ? "12 10"
          : el.classList.contains("ear")
            ? "11 -7"
            : "0 -12";
      pose(el, `rotate(${f.swing} ${pivot})`);
    });
    lamps.forEach((el) => {
      el.setAttribute("opacity", String(0.35 + 0.65 * f.pulse));
    });
    dots.forEach((el, i) => {
      pose(el, `translate(0 ${round(-3 * Math.sin(f.phase * 2 - i * 1.7))})`);
    });
    if (state === "talk" || state === "listen")
      pose(cue, `translate(0 49) scale(1 ${0.58 + f.pulse}) translate(0 -49)`);
    else if (state !== "think") pose(cue, `translate(0 ${f.y * 0.65})`);
    if (state === "celebrate" || motion === "sparkle" || state === "offline")
      cue?.setAttribute("opacity", String(0.38 + 0.62 * f.pulse));
  };
}

// O DOM SVG é atualizado diretamente. Nenhum setState por quadro ou acesso à API.
export function useMotion(
  pet: Preferences,
  look: Pose,
  motion: Motion,
  speed: number,
  paused: boolean,
  reduced: boolean,
  onPlaying?: (active: boolean) => void,
) {
  const ref = useRef<SVGSVGElement>(null);
  const time = useRef(0);
  const { mascot, intensity, energy } = pet;
  const { state, face } = look;
  useEffect(() => {
    const svg = ref.current;
    if (!svg) return;
    const draw = renderer(svg, state, motion, face, mascot);
    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let reported = false;
    let handle = 0,
      prev: number | undefined;
    function stop() {
      if (handle) window.cancelAnimationFrame(handle);
      handle = 0;
      prev = undefined;
      reported = false;
    }
    function tick(now: number) {
      const advancing = prev !== undefined && now > prev;
      if (prev !== undefined) time.current += (Math.min(now - prev, 100) * speed) / 1000;
      prev = now;
      draw(sample(time.current, motion, energy, intensity));
      svg?.setAttribute("data-time", String(round(time.current)));
      if (advancing && !reported) {
        reported = true;
        onPlaying?.(true);
      }
      handle = requestAnimationFrame(tick);
    }
    function sync() {
      if (!svg) return;
      stop();
      if (reduced || media?.matches || motion === "still" || !window.requestAnimationFrame) {
        svg
          .querySelectorAll(
            ".actor,.pulse,.eyes,.gaze,.mouth,.ground,.cue,.dot,.tuft,.frill,.ear,.tail",
          )
          .forEach((el) => {
            el.removeAttribute("transform");
          });
        svg.querySelectorAll(".actor,.cue,.lamp").forEach((el) => {
          el.removeAttribute("opacity");
        });
        svg.removeAttribute("data-time");
        onPlaying?.(false);
        return;
      }
      svg.querySelectorAll(".eyes,.mouth").forEach((el) => {
        el.removeAttribute("transform");
      });
      svg.querySelectorAll(".actor,.cue").forEach((el) => {
        el.removeAttribute("opacity");
      });
      draw(sample(time.current, motion, energy, intensity));
      svg.setAttribute("data-time", String(round(time.current)));
      if (!paused && !document.hidden) {
        handle = requestAnimationFrame(tick);
      } else onPlaying?.(false);
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    media?.addEventListener("change", sync);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", sync);
      media?.removeEventListener("change", sync);
    };
  }, [state, face, motion, mascot, energy, intensity, speed, paused, reduced, onPlaying]);
  return ref;
}
