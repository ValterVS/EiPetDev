"use client";
import { ArrowLeft, Heart, Layers, Pause, Play, RotateCcw, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Character } from "../characters";
import { palettes } from "../newcomers";
import {
  catalog,
  defaults,
  faces,
  type Mascot,
  mascots,
  motions,
  type Pose,
  type Preferences,
  pose,
  scenes,
  states,
  styles,
} from "../pet";
import { Line, Pick } from "../pet-controls";
import { Scene } from "../scene";
import { profiles } from "./profiles";
import "./studio.css";

const ids = Object.keys(mascots) as Mascot[];
const key = "eipet.favoritos.v1";
type Style = Preferences["style"];
function Gallery({ selected, choose }: { selected: Mascot; choose: (id: Mascot) => void }) {
  const [stars, set] = useState<Mascot[]>([]);
  const [missing, temporary] = useState(false);
  const [filtered, filter] = useState(false);
  useEffect(() => {
    try {
      const data: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
      if (Array.isArray(data)) set(ids.filter((id) => data.includes(id)));
    } catch {
      temporary(true);
    }
  }, []);
  function favorite(id: Mascot) {
    const next = stars.includes(id) ? stars.filter((k) => k !== id) : [...stars, id];
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      temporary(false);
    } catch {
      temporary(true);
    }
  }
  return (
    <section aria-label="Grade de candidatos">
      <div className="galleryTitle">
        <h2>
          Candidatos <small>{ids.length}</small>
        </h2>
        <button type="button" aria-pressed={filtered} onClick={() => filter(!filtered)}>
          <Heart /> Favoritos ({stars.length})
        </button>
      </div>
      <div className="roster">
        {ids
          .filter((id) => !filtered || stars.includes(id))
          .map((id) => (
            <div className="portrait" key={id}>
              <button
                className="choose"
                type="button"
                aria-pressed={selected === id}
                onClick={() => choose(id)}
              >
                <svg aria-hidden="true" viewBox="-33 -31 66 62">
                  <Character id={id} pixel={false} pose={pose(defaults(id), "idle")} />
                </svg>
                {mascots[id]}
              </button>
              <button
                className="starPet"
                type="button"
                aria-pressed={stars.includes(id)}
                aria-label={`Favoritar ${mascots[id]}`}
                onClick={() => favorite(id)}
              >
                <Heart />
              </button>
            </div>
          ))}
      </div>
      {filtered && !stars.length && (
        <p>Volte à lista e marque um coração para guardar um favorito.</p>
      )}
      <p className="legend">
        {missing
          ? "Armazenamento indisponível. Favoritos apenas nesta aba."
          : "Os favoritos ficam neste navegador."}{" "}
        A prévia não altera o perfil do simulador.
      </p>
    </section>
  );
}
function Sheet({ id, style }: { id: Mascot; style: Style | "both" }) {
  const p = profiles[id];
  return (
    <article className="sheet">
      <h2>
        {mascots[id]} <small>{p.say}</small>
      </h2>
      <p>
        {p.kind} · {catalog[id].tone} · {style === "both" ? "Pixel art e cartoon" : styles[style]}
      </p>
      <p>{catalog[id].description}</p>
      <dl>
        <dt>Ponto forte</dt>
        <dd>{p.strength}</dd>
        <dt>Limite</dt>
        <dd>{p.limit}</dd>
        <dt>320 × 240</dt>
        <dd>{p.screen}</dd>
        <dt>ESP32-S3</dt>
        <dd>{p.chip}</dd>
        <dt>Outros nomes</dt>
        <dd>
          {p.alternatives.join(" · ")}
          <br />
          {p.association}
        </dd>
        <dt>Paleta</dt>
        <dd className="swatches">
          {palettes[id].map((c) => (
            <span key={c}>
              <i style={{ background: c }} />
              {c}
            </span>
          ))}
        </dd>
      </dl>
    </article>
  );
}
export default function Compare() {
  const [a, chooseA] = useState<Mascot>("rebim");
  const [b, chooseB] = useState<Mascot>("ziper");
  const [target, edit] = useState<"A" | "B">("A");
  const [dual, compare] = useState(false);
  const [scene, background] = useState<Preferences["scene"]>("studio");
  const [intensity, adjust] = useState(2);
  const [speed, pace] = useState(1);
  const [state, setState] = useState<Pose["state"]>("idle");
  const [expression, express] = useState<"auto" | Pose["face"]>("auto");
  const [motion, move] = useState<"auto" | Pose["motion"]>("auto");
  const [style, show] = useState<"both" | Style>("both");
  const [paused, pause] = useState(false);
  const [restart, reset] = useState(0);
  const [reduced, reduce] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    function update() {
      reduce(media.matches);
    }
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const summary = reduced
    ? "Movimento reduzido"
    : intensity === 0 || motion === "still"
      ? "Pose estática"
      : paused
        ? "Em pausa"
        : "Em movimento";
  const selected = target === "A" ? a : b;
  function choose(id: Mascot) {
    if (!dual) {
      chooseA(id);
      background(catalog[id].scene);
      return;
    }
    if (target === "A") {
      if (id === b) chooseB(a);
      chooseA(id);
    } else {
      if (id === a) chooseA(b);
      chooseB(id);
    }
  }
  const shared = style === "both" ? "cartoon" : style;
  const frames: [Mascot, Style][] = dual
    ? [
        [a, shared],
        [b, shared],
      ]
    : style === "both"
      ? [
          [a, "pixel"],
          [a, "cartoon"],
        ]
      : [[a, style]];
  return (
    <div className="app exhibit" data-reduced={reduced} data-paused={paused}>
      <header>
        <div className="wrap bar">
          <Link className="jump" href="/">
            <ArrowLeft /> Simulador
          </Link>
          <span className="proto">EiPetDev　/　Protótipos</span>
        </div>
      </header>
      <main className="wrap">
        <div className="intro">
          <div>
            <h1>Estúdio de mascotes</h1>
            <p>{ids.length} candidatos provisórios · A escolha final continua em aberto.</p>
          </div>
          <div className="transport">
            <span className="playing" data-live={summary === "Em movimento"} aria-live="polite">
              <i />
              {summary}
            </span>
            <button
              type="button"
              className="restart"
              aria-label="Reiniciar animação"
              title="Reiniciar animação"
              onClick={() => reset((n) => n + 1)}
            >
              <RotateCcw />
            </button>
            <button
              type="button"
              className="restart"
              aria-label={paused ? "Retomar animação" : "Pausar animação"}
              onClick={() => pause(!paused)}
            >
              {paused ? (
                <>
                  <Play /> Retomar
                </>
              ) : (
                <>
                  <Pause /> Pausar
                </>
              )}
            </button>
          </div>
        </div>
        <div className="exhibitGrid">
          <div className="preview">
            <div className="tabs">
              <button
                type="button"
                aria-pressed={!dual}
                onClick={() => {
                  compare(false);
                  edit("A");
                  show("both");
                }}
              >
                <Layers />
                Comparar estilos
              </button>
              <button
                type="button"
                aria-pressed={dual}
                onClick={() => {
                  if (a === b) chooseB(a === "rebim" ? "ziper" : "rebim");
                  compare(true);
                  show(shared);
                  edit("B");
                }}
              >
                <Users />
                Comparar mascotes
              </button>
            </div>
            <div className="pair" key={restart}>
              {frames.map(([id, art], i) => {
                const pet = { ...defaults(id), scene, style: art, intensity };
                const look = pose(pet, state);
                if (expression !== "auto") look.face = expression;
                if (motion !== "auto") look.motion = motion;
                return (
                  <figure key={id + art}>
                    <figcaption>
                      {dual ? (
                        <button
                          type="button"
                          aria-label={`Editar ${i ? "B" : "A"} · ${mascots[id]}`}
                          aria-pressed={target === (i ? "B" : "A")}
                          onClick={() => edit(i ? "B" : "A")}
                        >
                          {i ? "B" : "A"} · {mascots[id]}
                        </button>
                      ) : (
                        <strong>{mascots[id]}</strong>
                      )}
                      <small>{styles[art]} · 320 × 240</small>
                    </figcaption>
                    <Scene pet={pet} look={look} speed={speed} automatic={motion === "auto"} />
                  </figure>
                );
              })}
            </div>
            <p aria-live="polite">
              {dual
                ? `Selecione na grade para trocar ${target} · ${mascots[selected]}`
                : catalog[a].description}
            </p>
            <div className="poseBar">
              {(Object.keys(states) as Pose["state"][]).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-pressed={k === state}
                  onClick={() => {
                    setState(k);
                    express("auto");
                    move("auto");
                  }}
                >
                  {states[k]}
                </button>
              ))}
            </div>
          </div>
          <section aria-label="Ajustes da prévia" className="petForm">
            {dual ? (
              <Pick label="Estilo" values={styles} value={shared} change={show} />
            ) : (
              <Pick
                label="Estilo"
                values={{ both: "Lado a lado", ...styles }}
                value={style}
                change={show}
              />
            )}
            <Pick label="Cenário" values={scenes} value={scene} change={background} />
            <Pick
              label="Expressão"
              values={{ auto: "Do estado", ...faces }}
              value={expression}
              change={express}
            />
            <Pick
              label="Animação"
              values={{ auto: "Do estado", ...motions }}
              value={motion}
              change={move}
            />
            <Line field="intensity" value={intensity} change={adjust} />
            <label>
              <span>
                Velocidade<small>{speed.toLocaleString("pt-BR")}×</small>
              </span>
              <input
                aria-label="Velocidade"
                type="range"
                min="0.5"
                max="2"
                step="0.25"
                value={speed}
                onChange={(e) => pace(Number(e.target.value))}
              />
            </label>
          </section>
        </div>
        <Gallery selected={selected} choose={choose} />
        <section className="notes" aria-label="Ficha dos candidatos">
          <Sheet id={a} style={style} />
          {dual && <Sheet id={b} style={style} />}
        </section>
      </main>
    </div>
  );
}
