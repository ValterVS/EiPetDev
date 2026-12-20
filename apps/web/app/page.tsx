"use client";

import {
  AudioLines,
  BatteryFull,
  ChevronRight,
  CircleAlert,
  Cpu,
  History,
  Maximize,
  Mic,
  Minimize,
  Moon,
  RotateCcw,
  SendHorizontal,
  Settings2,
  Sun,
  Trash2,
  Waves,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type Device, labels } from "./machine";
import { Scene } from "./scene";
import { useSimulator } from "./use-simulator";

// Hipótese de bancada configurável, não é uma especificação da placa.
const viewport = { width: 480, height: 320 };

function Brand() {
  return (
    <span className="brand">
      <svg aria-hidden="true" viewBox="0 0 36 36" width="36" height="36">
        <rect width="36" height="36" rx="11" fill="#6949e9" />
        <path fill="white" d="M6 12h3V9h3v3h3v2h6v-2h3V9h3v3h3v13h-3v2H9v-2H6z" />
        <path fill="#573acd" d="M11 17h3v4h-3zM22 17h3v4h-3zM16 22h4v2h-4z" />
        <path fill="#a3f1ab" d="M17 12V9h-3V6h4v2h2V5h4v3h-3v2h-2v2z" />
      </svg>
      EiPetDev
    </span>
  );
}
function Switch({ active, change, label }: { active: boolean; change: () => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={active}
      className="toggle"
      onClick={change}
    />
  );
}
function Screen({ device }: { device: Device }) {
  return (
    <div className="case" data-phase={device.phase} data-reaction={device.reply?.reaction}>
      <div className="screen" style={{ aspectRatio: `${viewport.width}/${viewport.height}` }}>
        <Scene device={device} />
        <div className="hud">
          <span role="status" className="phase">
            <i />
            {labels[device.phase]}
          </span>
          <span aria-hidden="true" className="signals">
            {device.phase === "offline" ? <WifiOff /> : <Wifi />}
            <BatteryFull />
          </span>
        </div>
      </div>
      <div aria-hidden="true" className="bezel">
        <i />
        EiPet
        <span />
      </div>
    </div>
  );
}
export default function Panel() {
  const { device, history, connected, send } = useSimulator();
  const { phase, draft, reply, error } = device;
  const input = useRef<HTMLTextAreaElement>(null);
  const [dark, setDark] = useState<boolean>();
  const [reduced, setReduced] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [cleared, setCleared] = useState(0);
  const offline = phase === "offline";
  const listening = phase === "listening";
  const locked = offline || phase === "booting" || phase === "thinking" || phase === "speaking";
  const events = history.filter((entry) => entry.id > cleared);
  const connection = offline
    ? "Offline simulado"
    : connected === null
      ? "Verificando API"
      : connected
        ? "API conectada"
        : "API indisponível";
  useEffect(() => {
    function onEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setExpanded(false);
    }
    document.addEventListener("keydown", onEscape);
    return () => document.removeEventListener("keydown", onEscape);
  }, []);
  const toggleTheme = () =>
    setDark(!(dark ?? window.matchMedia("(prefers-color-scheme: dark)").matches));
  function talk() {
    if (listening) send({ type: "submit" });
    else {
      send({ type: "talk" });
      input.current?.focus();
    }
  }
  return (
    <div
      className="app"
      data-theme={dark === undefined ? undefined : dark ? "dark" : "light"}
      data-reduced={reduced}
    >
      <header>
        <div className="wrap bar">
          <Brand />
          <div className="tools">
            <span className="connection" data-online={!offline && connected}>
              <i />
              {connection}
            </span>
            <button
              type="button"
              aria-label="Alternar tema"
              className="icon theme"
              onClick={toggleTheme}
            >
              <Moon />
              <Sun />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="heading">
          <h1>Simulador</h1>
          <button type="button" className="restart" onClick={() => send({ type: "restart" })}>
            <RotateCcw />
            Reiniciar
          </button>
        </div>
        <div className="workspace" data-expanded={expanded}>
          <section className="stage" aria-label="Dispositivo simulado">
            <div className="stageTop">
              <span>
                <Cpu />
                Hardware simulado
              </span>
              <button
                type="button"
                className="icon"
                aria-label={expanded ? "Restaurar tamanho" : "Ampliar dispositivo"}
                aria-pressed={expanded}
                onClick={() => setExpanded(!expanded)}
              >
                {expanded ? <Minimize /> : <Maximize />}
              </button>
            </div>
            <Screen device={device} />
            <span className="resolution">
              {viewport.width} × {viewport.height} px · provisório
            </span>
          </section>
          <aside>
            <section className="card interaction">
              <h2>
                <AudioLines />
                Interação
              </h2>
              <label htmlFor="phrase">Transcrição simulada</label>
              <div className="field">
                <textarea
                  ref={input}
                  id="phrase"
                  rows={3}
                  disabled={locked}
                  value={draft}
                  onChange={(e) => send({ type: "edit", text: e.target.value })}
                  placeholder={listening ? "Estou ouvindo…" : "Digite uma frase para o EiPet…"}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      talk();
                    }
                  }}
                />
                <span>{Array.from(draft).length}/280</span>
              </div>
              <button
                className="primary"
                type="button"
                onClick={talk}
                disabled={locked || (listening && !draft.trim())}
              >
                {listening ? <SendHorizontal /> : <Mic />}
                {listening ? "Enviar" : locked ? labels[phase] : "Falar"}
              </button>
              <div aria-live="polite">
                {error ? (
                  <p className="failure">{error}</p>
                ) : offline ? (
                  <p>Desative o modo offline para falar.</p>
                ) : reply ? (
                  <p className="answer">
                    <strong>{reply.title}</strong> <span>{reply.speech}</span>
                  </p>
                ) : null}
              </div>
            </section>
            <section className="card controls">
              <h2>
                <Settings2 />
                Controles
              </h2>
              <div className="setting">
                <WifiOff />
                Modo offline
                <Switch
                  label="Modo offline"
                  active={offline}
                  change={() => send({ type: offline ? "online" : "offline" })}
                />
              </div>
              <div className="setting">
                <Waves />
                Reduzir movimento
                <Switch
                  label="Reduzir movimento"
                  active={reduced}
                  change={() => setReduced(!reduced)}
                />
              </div>
              <button
                type="button"
                disabled={offline}
                className="setting fault"
                onClick={() => send({ type: "simulate" })}
              >
                <CircleAlert />
                Simular erro
                <ChevronRight />
              </button>
            </section>
          </aside>
        </div>
        <section className="card history">
          <div className="row">
            <h2>
              <History />
              Histórico de eventos
            </h2>
            <button
              type="button"
              disabled={!events.length}
              className="clear"
              onClick={() => setCleared(history[0].id)}
            >
              <Trash2 />
              Limpar
            </button>
          </div>
          <ol>
            {events.map((entry) => (
              <li key={entry.id}>
                <time>{entry.time}</time>
                <i />
                {entry.message}
              </li>
            ))}
          </ol>
          {!events.length && <p>Nenhum evento registrado.</p>}
        </section>
      </main>
    </div>
  );
}
