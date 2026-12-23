import type { Device, Phase } from "./machine";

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
  return (
    <>
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#aaa7fa" />
          <stop offset=".52" stopColor="#eed6fc" />
          <stop offset=".78" stopColor="#ffdfb3" />
        </linearGradient>
      </defs>
      <rect width="120" height="80" fill="url(#sky)" />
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
const ink = "#302943";
function Face({ phase, curious }: { phase: Phase; curious: boolean }) {
  const sleeping = phase === "offline" || phase === "booting";
  const smiling = phase === "speaking" && !curious;
  return (
    <g fill={ink}>
      {sleeping ? (
        <path d="M-10 0h6v2h-6zM4 0h6v2H4z" />
      ) : phase === "error" ? (
        <path d="M-10 -4h2v2h2v-2h2v2h-2v2h2v2h-2V0h-2v2h-2V0h2v-2h-2zM4 -4h2v2h2v-2h2v2H8v2h2v2H8V0H6v2H4V0h2v-2H4z" />
      ) : smiling ? (
        <path d="M-10 0v-3h2v-2h2v2h2v3h-2v-2h-2v2zM4 0v-3h2v-2h2v2h2v3H8v-2H6v2z" />
      ) : (
        <g
          className="eyes"
          transform={
            ["thinking", "transcribing", "preparing"].includes(phase)
              ? "translate(1 -2)"
              : undefined
          }
        >
          <path d="M-9 -4h4v6h-4zM5 -4h4v6H5z" />
          <path fill="white" d="M-9 -4h2v2h-2zM5 -4h2v2H5z" />
          {(curious || ["listening", "recording", "requesting"].includes(phase)) && (
            <path d="M-10 -8h5v1h-5zM5 -8h5v1H5z" />
          )}
        </g>
      )}
      <path fill="#ff9d9b" d="M-13 2h5v2h-5zM8 2h5v2H8z" />
      {phase === "speaking" ? (
        <>
          <path d="M-3 2h6v4H2v1h-4V6h-1z" />
          <path fill="#ff918e" d="M-2 5h4v1h-4z" />
        </>
      ) : phase === "error" ? (
        <path d="M-3 5V3h1V2h4v1h1v2H1V4h-2v1z" />
      ) : ["thinking", "transcribing", "preparing"].includes(phase) || sleeping ? (
        <path d="M-2 3h4v1h-4z" />
      ) : ["listening", "recording", "requesting"].includes(phase) ? (
        <path d="M-2 2h4v4h-4z" />
      ) : (
        <path d="M-4 2h1v1h2V1h2v2h2V2h1v2H3v1H1V4h-2v1h-2V4h-1z" />
      )}
    </g>
  );
}
function Mascot({ device }: { device: Device }) {
  return (
    <g className="pet">
      <g stroke={ink} strokeWidth="1.8" fill="#fffbef" strokeLinejoin="miter">
        <path d="M68 56h8v-3h3v-6h5v2h2v8h-2v3h-5v2H68z" />
        <path d="M50 46h20v4h3v4h2v5h-3v5h-9v-2h-6v2h-9v-5h-3v-5h2v-4h3z" />
        <path d="M49 58h4v-5m18 5h-4v-5" fill="none" />
        <path d="M49 45h22v6h-6v2H55v-2h-6z" fill="#8b79fa" />
        <path d="M58 51h4v4h-4z" fill="#ffd364" strokeWidth="1.3" />
        <path d="M43 30V19h4v2h3v2h3v2h14v-2h3v-2h3v-2h4v11h2v4h2v9h-2v3h-4v2H45v-2h-4v-3h-2v-9h2v-4z" />
      </g>
      <path
        fill="#ddd9ec"
        d="M40 39h2v3h3v2h4v1h22v-1h4v-2h3v-3h2v3h-2v3h-4v2H46v-2h-4v-3h-2zM80 48h3v2h2v3h-5z"
      />
      <path fill="#ffaeab" d="M46 23h2v2h2v2h2v1h-6zM74 23h-2v2h-2v2h-2v1h6z" />
      <path
        stroke={ink}
        strokeWidth="1.6"
        fill="#91e699"
        d="M60 25v-6h-5v-2h-2v-4h5v2h2v3h2v-4h2v-2h5v5h-2v2h-5v2h-2"
      />
      <g transform="translate(60 37)">
        <Face
          phase={device.phase}
          curious={device.reply?.emotion === "curious" && device.phase === "speaking"}
        />
      </g>
    </g>
  );
}
export function Scene({ device }: { device: Device }) {
  const phase = device.phase;
  return (
    <svg
      className="scene"
      aria-hidden="true"
      viewBox="0 0 120 90"
      shapeRendering="crispEdges"
      preserveAspectRatio="none"
    >
      <g transform="translate(0 10)">
        <rect width="120" height="11" y="-10" fill="#aaa7fa" />
        <Landscape />
        <path fill="#549875" opacity=".55" d="M38 65h4v-1h9v-1h18v1h9v1h4v2h-6v1H44v-1h-6z" />
        <Mascot device={device} />
        <g fill="#fffedf" className="glints">
          <path d="M29 19h1v3h2v1h-2v3h-1v-3h-2v-1h2zM87 45h1v2h2v1h-2v2h-1v-2h-2v-1h2zM23 44h2v2h-2zM78 14h2v2h-2z" />
        </g>
        {["listening", "recording", "requesting"].includes(phase) && (
          <path
            stroke={ink}
            fill="none"
            d="M33 32v10m-3-8v6m-3-4v2M87 32v10m3-8v6m3-4v2"
            strokeWidth="1.5"
          />
        )}
        {(["thinking", "transcribing", "preparing"].includes(phase) || phase === "booting") && (
          <path fill={ink} d="M83 24h3v3h-3zM88 24h3v3h-3zM93 24h3v3h-3z" />
        )}
        {phase === "speaking" && device.reply?.reaction === "sparkle" && (
          <path fill="#fff670" stroke={ink} d="M90 13l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" />
        )}
        {phase === "error" && <path fill="#ae2344" d="M86 16h4v10h-4zM86 28h4v4h-4z" />}
      </g>
    </svg>
  );
}
