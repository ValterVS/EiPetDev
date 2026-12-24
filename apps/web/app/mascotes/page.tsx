"use client";
import { ArrowLeft, Grid2x2, Pause, PenTool, Play } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import {
  catalog,
  defaults,
  faces,
  mascots,
  motions,
  type Pose,
  type Preferences,
  pose,
  scenes,
  states,
  styles,
} from "../pet";
import { Cast, Line, Pick } from "../pet-controls";
import { Scene } from "../scene";

export default function Compare() {
  const [pet, set] = useState(defaults());
  const [state, setState] = useState<Pose["state"]>("idle");
  const [expression, express] = useState<"auto" | Pose["face"]>("auto");
  const [motion, move] = useState<"auto" | Pose["motion"]>("auto");
  const [style, show] = useState<"both" | Preferences["style"]>("both");
  const [paused, pause] = useState(false);
  const look = pose(pet, state);
  if (expression !== "auto") look.face = expression;
  if (motion !== "auto") look.motion = motion;
  const options = (Object.keys(styles) as Preferences["style"][]).filter(
    (k) => style === "both" || style === k,
  );
  return (
    <div className="app exhibit" data-reduced={paused}>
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
            <p>Compare as duas versões na mesma cena. A escolha final continua em aberto.</p>
          </div>
          <button type="button" className="restart" onClick={() => pause(!paused)}>
            {paused ? <Play /> : <Pause />}
            {paused ? "Retomar animação" : "Pausar animação"}
          </button>
        </div>
        <Cast
          pet={pet}
          change={(id) => {
            set({ ...defaults(id), intensity: pet.intensity });
          }}
        />
        <div className="exhibitGrid">
          <div className="preview">
            <div className="pair">
              {options.map((k) => (
                <figure key={k}>
                  <figcaption>
                    {k === "pixel" ? <Grid2x2 /> : <PenTool />}
                    {styles[k]}
                    <small>320 × 240</small>
                  </figcaption>
                  <Scene look={look} pet={{ ...pet, style: k }} />
                </figure>
              ))}
            </div>
            <p aria-live="polite">
              <strong>{mascots[pet.mascot]}</strong> · {catalog[pet.mascot].description}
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
            <Pick
              label="Estilo"
              values={{ both: "Lado a lado", ...styles }}
              value={style}
              change={show}
            />
            <Pick
              label="Cenário"
              values={scenes}
              value={pet.scene}
              change={(scene) => set({ ...pet, scene })}
            />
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
            <Line
              field="intensity"
              value={pet.intensity}
              change={(intensity) => set({ ...pet, intensity })}
            />
          </section>
        </div>
        <p className="legend">
          Prévia local · Nenhuma alteração aqui modifica seu perfil ou envia uma mensagem.
        </p>
      </main>
    </div>
  );
}
