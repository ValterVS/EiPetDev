import { ArrowUpRight, PawPrint } from "lucide-react";
import { useState } from "react";
import {
  celebrations,
  defaults,
  faces,
  type Pose,
  pose,
  scenes,
  stage,
  styles,
  traits,
  validPet,
  voices,
} from "./pet";
import { Cast, Line, Pick } from "./pet-controls";
import { Scene } from "./scene";
import type { usePet } from "./use-pet";

export function PetSettings({
  profile,
  saving,
}: {
  profile: ReturnType<typeof usePet>;
  saving: boolean | undefined;
}) {
  const { pet, bond, change, pending, persist, notice, online } = profile;
  const [expanded, toggle] = useState(false);
  const [face, preview] = useState<Pose["face"]>("calm");
  return (
    <section className="card petSettings" id="mascote">
      <div className="petButtons">
        <button
          className="petToggle"
          type="button"
          onClick={() => toggle(!expanded)}
          aria-expanded={expanded}
        >
          <PawPrint /> {pet.name || "Mascote"} · Personalizar
        </button>
        <span>
          {bond === undefined
            ? "Vínculo indisponível"
            : `${stage(bond)} · ${bond} ${bond === 1 ? "ponto" : "pontos"}`}
          {saving === false ? " · Pausado" : ""}
        </span>
        <a target="_blank" href="/mascotes" rel="noreferrer" className="jump">
          Comparar protótipos <ArrowUpRight />
        </a>
      </div>
      {expanded && (
        <fieldset disabled={pending}>
          <legend>Escolha um mascote provisório</legend>
          <Cast
            pet={pet}
            change={(id) => change({ ...defaults(id), style: pet.style, voice: pet.voice })}
          />
          <div className="custom">
            <div>
              <Scene pet={pet} look={{ ...pose(pet, "idle"), face }} />
              <div className="petForm">
                <Pick label="Prévia de expressão" values={faces} value={face} change={preview} />
              </div>
            </div>
            <div>
              <div className="petForm">
                <label>
                  Nome do mascote
                  <input
                    value={pet.name}
                    maxLength={20}
                    onChange={(e) => change({ ...pet, name: e.target.value })}
                  />
                </label>
                <Pick
                  label="Estilo"
                  values={styles}
                  value={pet.style}
                  change={(style) => change({ ...pet, style })}
                />
                <Pick
                  label="Cenário"
                  values={scenes}
                  value={pet.scene}
                  change={(scene) => change({ ...pet, scene })}
                />
                <Pick
                  label="Fala"
                  values={voices}
                  value={pet.voice}
                  change={(voice) => change({ ...pet, voice })}
                />
                <Pick
                  label="Comemoração"
                  values={celebrations}
                  value={pet.celebration}
                  change={(celebration) => change({ ...pet, celebration })}
                />
                {(["frequency", "intensity"] as const).map((k) => (
                  <Line
                    key={k}
                    field={k}
                    value={pet[k]}
                    change={(n) => change({ ...pet, [k]: n })}
                  />
                ))}
              </div>
              <details>
                <summary>Traços de personalidade</summary>
                <div className="petForm">
                  {(Object.keys(traits) as (keyof typeof traits)[]).slice(0, 6).map((k) => (
                    <Line
                      key={k}
                      field={k}
                      value={pet[k]}
                      change={(n) => change({ ...pet, [k]: n })}
                    />
                  ))}
                </div>
              </details>
              {!validPet(pet) && (
                <p className="failure">
                  Use de 1 a 20 letras, números, espaços, hífens ou sublinhados. Comece com letra ou
                  número.
                </p>
              )}
              <p aria-live="polite">{online ? notice : "Sem conexão. A prévia fica nesta aba."}</p>
              <div className="petButtons">
                <button
                  type="button"
                  className="restart"
                  disabled={!online || !validPet(pet)}
                  onClick={() => persist("save")}
                >
                  Salvar preferências
                </button>
                <button type="button" onClick={() => change(defaults(pet.mascot))}>
                  Restaurar padrões
                </button>
                <button
                  type="button"
                  disabled={!online}
                  onClick={() => {
                    if (window.confirm("Apagar preferências e voltar ao Tamu?"))
                      void persist("remove");
                  }}
                >
                  Excluir personalização
                </button>
              </div>
            </div>
          </div>
          <p>
            Cada troca salva soma um ponto para todos os mascotes. O vínculo muda aos 10, 40 e 100
            pontos. Sem histórico, a contagem pausa. A personalização pode ser salva separadamente.
          </p>
          <button
            type="button"
            disabled={!online || !bond}
            onClick={() => {
              if (window.confirm("Zerar o vínculo de todos os mascotes?")) void persist("reset");
            }}
          >
            Zerar vínculo
          </button>
        </fieldset>
      )}
    </section>
  );
}
