import { type CSSProperties, useId } from "react";
import { Character } from "./characters";
import type { Pose, Preferences } from "./pet";

// Arte provisória em unidades de pixel. A escala é independente do painel físico.
function Cloud({ x, y }: { x: number; y: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill="#e2d8fa" d="M0 9h3V6h4V3h3V1h8v2h3v3h5v3h4v3H0z" />
      <path fill="#fff9f0" d="M0 9h3V6h4V3h3V1h8v2h3v3h5v2h3v2H0z" />
    </g>
  );
}
function Flower({ x, y, pink = false }: { x: number; y: number; pink?: boolean }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <path fill="#389573" d="M0 0h1v5H0V4h-2V2h2z" />
      <path fill={pink ? "#ff9caf" : "#fffadc"} d="M0 -2h2v1h1v2H2v1H0V1h-1v-2h1z" />
      <path fill="#ffad3f" d="M0 -1h2v2H0z" />
    </g>
  );
}
function Landscape() {
  const sky = useId();
  return (
    <>
      <defs>
        <linearGradient id={sky} x2="0" y2="1">
          <stop stopColor="#aaa7fa" />
          <stop offset=".52" stopColor="#eed6fc" />
          <stop offset=".78" stopColor="#ffdfb3" />
        </linearGradient>
      </defs>
      <rect width="120" height="80" fill={`url(#${sky})`} />
      <path fill="#ffeaa7" d="M92 23h8v2h3v3h2v8h-2v3h-3v2h-8v-2h-3v-3h-2v-8h2v-3h3z" />
      <Cloud x={-7} y={21} />
      <Cloud x={16} y={29} />
      <Cloud x={97} y={30} />
      <Cloud x={75} y={37} />
      <path
        fill="#bfade8"
        d="M0 41h6v2h6v3h4v3h9v-3h5v-3h5v-2h6v4h5v3h5v4h23v-4h7v-3h5v-2h5v3h6v3h7v-4h4v-3h5v-3h7v30H0z"
      />
      <path fill="#908cd4" d="M0 48h8v2h8v3h7v3h21v-2h7v-3h17v4h21v-3h5v-2h6v-2h5v-2h8v5h7v15H0z" />
      <path fill="#69b89e" d="M0 47h6v3h5v3h7v4h9v2h11v2h40v-2h9v-3h7v-2h10v-3h4v-3h6v-3h6v25H0z" />
      <path fill="#a6df90" d="M0 55h8v2h7v2h9v2h10v-2h11v-1h26v1h12v2h16v-2h8v-3h8v-2h5v26H0z" />
      <path fill="#d7f393" d="M16 63h12v-1h12v-1h35v1h17v1h13v2H89v1H67v2H37v-2H23v-1h-7z" />
      <path fill="#73ca87" d="M0 63h9v3h10v3h10v2h12v2h13v2h14v-2h15v-2h11v-4h15v-3h11v16H0z" />
      <path
        fill="#409b7d"
        d="M0 65h5v2h4v4h6v2h5v3h9v2h7v2H0zM120 62h-5v3h-3v6h-8v3h-6v2h-7v4h29z"
      />
      <path
        fill="#f1f4a1"
        d="M12 62h4v1h-4zM25 67h3v1h-3zM37 70h5v1h-5zM87 68h4v1h-4zM99 64h3v1h-3zM71 72h4v1h-4z"
      />
      <Flower x={9} y={67} />
      <Flower x={17} y={71} pink />
      <Flower x={32} y={74} />
      <Flower x={96} y={73} pink />
      <Flower x={107} y={67} />
      <Flower x={114} y={72} pink />
    </>
  );
}
function Backdrop({ scene }: { scene: Preferences["scene"] }) {
  const id = useId();
  if (scene === "valley")
    return (
      <g transform="translate(0 10)">
        <rect width="120" height="11" y="-10" fill="#aaa7fa" />
        <Landscape />
      </g>
    );
  if (scene === "studio")
    return (
      <>
        <rect width="120" height="90" fill="#9fceea" />
        <path fill="#d3efff" d="M0 8H120V48H0Z" />
        <path
          fill="#a2d7f2"
          d="M4 11h12v33H4zM19 11h17v33H19zM39 11h42v33H39zM84 11h17v33H84zM104 11h12v33H104z"
        />
        <Cloud x={8} y={23} />
        <Cloud x={81} y={15} />
        <path fill="#7b77af" d="M0 48h120v17H0z" />
        <path fill="#ffca8c" d="M0 62h120v28H0z" />
        <path stroke="#eb9f76" d="M0 71h120M0 85h120M13 71L5 85M81 85l4 5" />
        <path fill="#575681" d="M0 37h23v19H0zM8 56h6v6H8zM4 61h15v2H4z" />
        <path stroke="#71eed2" strokeWidth="1.5" fill="none" d="M6 43l3 3-3 3m5 0h5" />
        <path fill="#497e80" d="M103 52q-14-17-3-12l4 6q-4-22 4-12l-1 12q12-16 10-4l-8 11" />
        <path fill="#fe8568" d="M96 51h19l-3 13H99z" />
        <path fill="#fff2ca" d="M95 50h21v4H95z" />
      </>
    );
  const lake = scene === "lagoon";
  return (
    <>
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={lake ? "#47409c" : "#191b4b"} />
          <stop offset="1" stopColor={lake ? "#ffabd7" : "#9265cf"} />
        </linearGradient>
      </defs>
      <rect width="120" height="90" fill={`url(#${id})`} />
      <path
        fill="#fff9bf"
        d="M17 20h2v2h-2zM8 39h1v1H8zM41 13h1v1h-1zM80 20h1v1h-1zM109 37h2v2h-2zM54 7h2v2h-2zM87 44h1v1h-1z"
      />
      {lake ? (
        <>
          <circle cx="97" cy="26" r="10" fill="#fff7c8" />
          <path fill="#5b4faa" d="M0 32L29 56L40 45L78 59L99 42L108 49L120 36V65H0Z" />
          <path fill="#71bfdc" d="M0 58h120v32H0z" />
          <path
            stroke="#d4f7f0"
            strokeWidth="2"
            d="M82 62h30M90 67h12M12 73h11M94 75h12M28 85h10"
          />
          <path fill="#3c6497" d="M0 51l18 14H0zM120 44L96 62h24z" />
          <ellipse fill="#5b87b1" cx="60" cy="75" rx="33" ry="6" />
          <path
            fill="#453d87"
            d="M0 90V68L7 79L9 67L14 84L26 82L29 90ZM120 90V69L115 84L110 76L108 83L97 90Z"
          />
        </>
      ) : (
        <>
          <circle cx="99" cy="29" r="11" fill="#ffaf93" />
          <ellipse
            cx="99"
            cy="29"
            rx="18"
            ry="4"
            fill="none"
            transform="rotate(-23 99 29)"
            stroke="#ffe1a2"
            strokeWidth="2"
          />
          <circle cx="13" cy="48" r="6" fill="#7ec6e4" />
          <path fill="#9b90ed" d="M0 77Q63 42 120 77V90H0Z" />
          <path fill="#6c60bf" d="M0 82Q60 51 120 82V90H0Z" />
          <path fill="#9280dc" d="M9 84h14v2H9zM88 79h11v2H88zM31 74h9v2h-9z" />
        </>
      )}
    </>
  );
}
function Signal({ state, motion }: Pose) {
  const star = "M0-6L2-2L6 0L2 2L0 6L-2 2L-6 0L-2-2Z";
  if (state === "celebrate" || motion === "sparkle")
    return (
      <g fill="#fff07c" stroke="#a9532a" strokeWidth=".7">
        <path d={star} transform="translate(28 33)" />
        <path d={star} transform="translate(92 51) scale(.8)" />
        <path d={star} transform="translate(76 19) scale(.6)" />
        <path strokeWidth="2" stroke="#fffad8" d="M23 50l-5 3M88 24l4-5M100 60l4 2" />
      </g>
    );
  if (state === "listen" || state === "talk")
    return (
      <g stroke="#31274e" strokeWidth="4">
        <path d="M28 44v10m-5-8v6m-5-4v2M92 44v10m5-8v6m5-4v2" />
        <path stroke="#fff5c7" strokeWidth="2" d="M28 44v10m-5-8v6m-5-4v2M92 44v10m5-8v6m5-4v2" />
      </g>
    );
  if (state === "think")
    return (
      <>
        <rect x="77" y="20" width="22" height="11" rx="5" fill="white" />
        {[81, 87, 93].map((x) => (
          <rect key={x} className="dot" fill="#46346f" x={x} y="24" width="3" height="3" />
        ))}
      </>
    );
  if (state === "error")
    return (
      <>
        <circle cx="89" cy="31" r="8" fill="#bb244c" stroke="white" />
        <path fill="white" d="M88 26h2v6h-2zM88 33h2v2h-2z" />
      </>
    );
  if (state === "offline")
    return (
      <g stroke="#514d67" strokeWidth="2" fill="none">
        <circle fill="white" cx="92" cy="28" r="9" />
        <path d="M86 26Q92 20 98 26M89 29Q92 26 95 29M91 32h2M85 21l14 14" />
      </g>
    );
  if (state === "sleep")
    return <path stroke="#41335e" strokeWidth="2" fill="none" d="M84 35h5l-5 5h5m1-15h7l-7 7h7" />;
  return null;
}
export function Scene({
  pet,
  look,
  speed = 1,
  automatic = false,
}: {
  pet: Preferences;
  look: Pose;
  speed?: number;
  automatic?: boolean;
}) {
  const pixel = pet.style === "pixel";
  const rest =
    look.state === "error"
      ? "shake"
      : look.state === "sleep"
        ? "sleep"
        : look.state === "offline"
          ? "dim"
          : "breathe";
  const motion =
    pet.intensity === 0 ? "still" : automatic && look.motion === "still" ? rest : look.motion;
  const beat = (1.65 - pet.energy * 0.27) / speed;
  return (
    <svg
      className="scene"
      aria-hidden="true"
      viewBox="0 0 120 90"
      shapeRendering={pixel ? "crispEdges" : "geometricPrecision"}
      preserveAspectRatio="none"
      data-style={pet.style}
      data-id={pet.mascot}
      data-scene={pet.scene}
      data-face={look.face}
      data-state={look.state}
      data-motion={motion}
      style={
        {
          "--lift": `-${pet.intensity * 2}px`,
          "--tempo": `${beat}s`,
          "--scale": 1 + pet.intensity * 0.016,
          "--squash": 1 - pet.intensity * 0.028,
          "--gaze": `${pet.intensity * 0.85}px`,
          "--tilt": `${pet.intensity * 2}deg`,
        } as CSSProperties
      }
    >
      <Backdrop scene={pet.scene} />
      <ellipse className="ground" cx="60" cy="75" rx="23" ry="4" fill="#34205a" opacity=".25" />
      <g transform="translate(60 50)">
        <g className="stance">
          <g className="actor">
            <g className="pulse">
              <Character id={pet.mascot} pixel={pixel} pose={look} />
            </g>
          </g>
        </g>
      </g>
      <g className="cue">
        <Signal {...look} />
      </g>
    </svg>
  );
}
