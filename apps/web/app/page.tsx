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
  Square,
  Sun,
  Trash2,
  Volume2,
  Waves,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Conversation, money, Saved } from "./history";
import { type Device, labels } from "./machine";
import type { Pose, Preferences } from "./pet";
import { PetSettings } from "./pet-settings";
import { Scene } from "./scene";
import { usePose } from "./use-pet";
import { useSimulator } from "./use-simulator";

// Perfil lógico em paisagem. Ainda não homologado em bancada.
const viewport = { width: 320, height: 240 };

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
function Screen({
  device,
  pet,
  look,
  reduced,
}: {
  reduced: boolean;
  device: Device;
  pet: Preferences;
  look: Pose;
}) {
  return (
    <div className="case" data-phase={device.phase} data-reaction={device.reply?.reaction}>
      <div className="screen" style={{ aspectRatio: `${viewport.width}/${viewport.height}` }}>
        <Scene
          pet={pet}
          look={look}
          reduced={reduced}
          automatic={!!pet.frequency || look.state !== "idle"}
        />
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
        {pet.name || "EiPet"}
        <span />
      </div>
    </div>
  );
}
export default function Panel() {
  const {
    device,
    history,
    profile,
    connected,
    send,
    caps,
    record,
    volume,
    setVolume,
    muted,
    setMuted,
    refresh,
    thread,
    saving,
    setSaving,
    open,
  } = useSimulator();
  const { phase, draft, reply, error } = device;
  const input = useRef<HTMLTextAreaElement>(null);
  const [dark, setDark] = useState<boolean>();
  const [reduced, setReduced] = useState(false);
  const look = usePose(profile.pet, device, reduced, connected, !!thread);
  const [actual, setActual] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [cleared, setCleared] = useState(0);
  const offline = phase === "offline";
  const listening = phase === "listening" || phase === "review";
  const archived = thread?.idea.stage === "archived";
  const locked = !["listening", "review", "idle", "error"].includes(phase);
  const playing = phase === "preparing" || phase === "speaking";
  const active = locked && !offline && phase !== "booting";
  const recording = phase === "recording";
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
          <div>
            <h1>Avaliador de ideias</h1>
            <span className="provider">
              {caps
                ? `${caps.external ? "OpenAI" : "Simulado"} · ${caps.evaluation} / ${caps.transcription}`
                : "Conectando ao provedor…"}
            </span>
          </div>
          <div>
            <a className="jump" href="#biblioteca">
              Ideias salvas
            </a>
            <button type="button" className="restart" onClick={() => send({ type: "restart" })}>
              <RotateCcw />
              Reiniciar
            </button>
          </div>
        </div>
        <div className="workspace" data-expanded={expanded}>
          <section className="stage" data-actual={actual} aria-label="Dispositivo simulado">
            <div className="stageTop">
              <span>
                <Cpu />
                Hardware simulado
              </span>
              <button
                type="button"
                className="icon scale"
                aria-pressed={actual}
                aria-label="Escala 1:1"
                onClick={() => setActual(!actual)}
              >
                1:1
              </button>
              <button
                type="button"
                className="icon"
                aria-label={expanded ? "Restaurar tamanho" : "Ampliar dispositivo"}
                aria-pressed={expanded}
                onClick={() => {
                  setActual(false);
                  setExpanded(!expanded);
                }}
              >
                {expanded ? <Minimize /> : <Maximize />}
              </button>
            </div>
            <Screen reduced={reduced} device={device} look={look} pet={profile.pet} />
            <div className="ideaTools">
              <button type="button" disabled={locked} onClick={() => open()}>
                ＋ Nova ideia
              </button>
              {thread && !archived && (
                <button type="button" disabled={locked} onClick={() => input.current?.focus()}>
                  Continuar
                </button>
              )}
            </div>
            <span className="resolution">
              {viewport.width} × {viewport.height} px · provisório
            </span>
          </section>
          <aside>
            <section className="card interaction">
              <h2>
                <AudioLines />
                {thread?.idea.title ?? "Sua ideia"}
              </h2>
              {thread && (
                <p className="contextLine">
                  {archived
                    ? "Arquivada · Reative na biblioteca"
                    : thread.idea.id === null || saving === false
                      ? "Conversa temporária · Só nesta aba"
                      : `Em conversa · ${thread.items.length} ${thread.items.length === 1 ? "interação" : "interações"}`}
                </p>
              )}
              {caps?.external && (
                <p className="notice">
                  A OpenAI processará o áudio ao parar e o texto e o contexto ao avaliar. Reservas
                  máximas de {money(caps.transcriptionReserve)} e {money(caps.evaluationReserve)},
                  respectivamente.
                </p>
              )}
              <label htmlFor="phrase">
                {phase === "review" ? "Revise a transcrição antes de enviar" : "Texto da ideia"}
              </label>
              <div className="field">
                <textarea
                  ref={input}
                  id="phrase"
                  rows={3}
                  disabled={locked || archived}
                  value={draft}
                  onChange={(e) => send({ type: "edit", text: e.target.value })}
                  placeholder={
                    thread
                      ? "Responda ou explore outra possibilidade…"
                      : listening
                        ? "Conte sua ideia…"
                        : "Que problema você quer resolver?"
                  }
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
                <span>{Array.from(draft).length}/1000</span>
              </div>
              <div className="actions">
                {active ? (
                  <button
                    type="button"
                    className="primary"
                    onClick={() => send({ type: playing ? "finish" : "cancel" })}
                  >
                    {playing ? "Interromper fala" : "Cancelar"}
                  </button>
                ) : (
                  <button
                    className="primary"
                    type="button"
                    onClick={talk}
                    disabled={locked || archived || !caps || (listening && !draft.trim())}
                  >
                    <SendHorizontal />
                    {listening ? "Avaliar" : locked ? labels[phase] : "Escrever"}
                  </button>
                )}
                {(!active || recording) && (
                  <button
                    type="button"
                    className={recording ? "restart recording" : "restart"}
                    disabled={!caps || archived || offline || phase === "booting"}
                    onClick={record}
                  >
                    {recording ? <Square /> : <Mic />}
                    {recording ? "Parar" : "Gravar"}
                  </button>
                )}
              </div>
              {recording && (
                <p role="alert" className="failure">
                  Microfone ativo · até 30 s
                </p>
              )}
              {thread && (
                <p>
                  <a href="#conversa" className="jump">
                    Ver conversa e análise ↓
                  </a>
                </p>
              )}
              {device.notice && <p>{device.notice}</p>}
              {phase === "review" && caps?.provider === "simulated" && (
                <p>Transcrição de exemplo. Edite o texto para usar sua ideia.</p>
              )}
              <div aria-live="polite">
                {error ? (
                  <p className="failure">{error}</p>
                ) : offline ? (
                  <p>Desative o modo offline para falar.</p>
                ) : reply ? (
                  <p className="answer" key={thread?.items.at(-1)?.id}>
                    <strong>{profile.pet.name || "EiPet"}</strong> <span>{reply.speech}</span>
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
                <Volume2 />
                Voz sintetizada
                <input
                  type="range"
                  aria-label="Volume"
                  min="0"
                  max="1"
                  step="0.1"
                  value={volume}
                  disabled={muted}
                  onChange={(e) => setVolume(Number(e.target.value))}
                />
                <Switch label="Silenciar" active={muted} change={() => setMuted(!muted)} />
                <span className="muteLabel">Mudo</span>
              </div>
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
        <PetSettings profile={profile} saving={saving} />
        {thread && <Conversation thread={thread} />}
        <Saved
          processing={phase === "thinking" || phase === "transcribing"}
          refresh={refresh}
          offline={offline}
          active={thread}
          select={open}
          enabled={saving}
          enable={setSaving}
          locked={locked}
        />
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
