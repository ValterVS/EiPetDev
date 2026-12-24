import { Character } from "./characters";
import { catalog, defaults, type Mascot, mascots, type Preferences, pose, traits } from "./pet";

export function Pick<K extends string>({
  label,
  values,
  value,
  change,
}: {
  label: string;
  values: Record<K, string>;
  value: K;
  change: (key: K) => void;
}) {
  return (
    <label>
      {label}
      <select value={value} onChange={(e) => change(e.target.value as K)}>
        {(Object.keys(values) as K[]).map((k) => (
          <option value={k} key={k}>
            {values[k]}
          </option>
        ))}
      </select>
    </label>
  );
}
export function Line({
  field,
  value,
  change,
}: {
  field: keyof typeof traits;
  value: number;
  change: (n: number) => void;
}) {
  const level = (
    field === "frequency"
      ? ["Desligada", "Rara", "Ocasional", "Frequente"]
      : ["Zero", "Baixa", "Média", "Alta"]
  )[value];
  return (
    <label>
      <span>
        {traits[field]} <small>{level}</small>
      </span>
      <input
        aria-label={traits[field]}
        type="range"
        min="0"
        max="3"
        step="1"
        value={value}
        aria-valuetext={level}
        onChange={(e) => change(Number(e.target.value))}
      />
    </label>
  );
}
export function Cast({ pet, change }: { pet: Preferences; change: (id: Mascot) => void }) {
  return (
    <div className="cast">
      {(Object.keys(mascots) as Mascot[]).map((id) => (
        <button type="button" key={id} onClick={() => change(id)} aria-pressed={pet.mascot === id}>
          <svg viewBox="-30 -30 60 60" aria-hidden="true">
            <Character id={id} pixel={false} pose={pose(defaults(id), "idle")} />
          </svg>
          <span>
            {mascots[id]}
            <small>{catalog[id].tone}</small>
          </span>
        </button>
      ))}
    </div>
  );
}
