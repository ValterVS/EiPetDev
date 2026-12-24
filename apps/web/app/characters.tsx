import type { Mascot, Pose } from "./pet";

const ink = "#292441",
  cream = "#fff8de",
  gold = "#ffcb53",
  foam = "#6ff6db";

import { type FirstFour, Newcomer, palettes } from "./newcomers";

// Coordenadas locais. As silhuetas compartilham apenas as âncoras da face.
function Pixel({ id }: { id: FirstFour }) {
  const [coat, shade, mark] = palettes[id];
  if (id === "rebim")
    return (
      <>
        <path fill={shade} d="M-12 8h24v13h-3v3h-7v-3h-4v3h-7v-3h-3zM-1-15v-7h2v7z" />
        <path fill={gold} d="M-3-26h6v6h-6z" />
        <path fill={coat} d="M-9 10h18v9h-18zM-16 10h5v8h-5zM11 10h5v8h-5z" />
        <path fill={mark} d="M-22-7h44v13h-44z" />
        <path fill={coat} d="M-19-10h3v-4h4v-2h24v2h4v4h3V6h-3v4h-4v2h-24v-2h-4V6h-3z" />
        <path fill={ink} d="M-15-7h3v-2h24v2h3V5h-3v2h-24V5h-3z" />
        <path fill={shade} stroke="none" d="M-14 8h28v2h-28zM-6-14h12v2h-12z" />
        <path fill={mark} stroke="none" d="M-5 14h3v3h-3zM-1 14h6v3h-6z" />
      </>
    );
  if (id === "tamu")
    return (
      <>
        <path fill={shade} d="M8 16h9v-4h3V6h6v10h-3v4h-5v2H8z" />
        <path fill={coat} d="M-11 6h22v5h2v8h-1v5h-9v-2h-6v2h-9v-5h-1v-8h2z" />
        <path fill={cream} stroke="none" d="M-5 13H5v3h2v5H-7v-5h2z" />
        <path fill={mark} d="M-11 8h22v5H5v3H-5v-3h-6z" />
        {[-1, 1].map((k) => (
          <g key={k} transform={`scale(${k} 1)`}>
            <path fill={coat} d="M7-20h3v-3h11v3h3v10h-3v4H7z" />
            <path stroke="none" fill="#ff856f" d="M12-18h2v-2h5v2h2v6h-9z" />
            <path fill={coat} d="M7 12h5v6H7z" />
          </g>
        ))}
        <path
          fill={coat}
          d="M-18-5h2v-5h4v-3h6v-2H6v2h6v3h4v5h2v5h2v7h-4v3h-6v2h-20v-2h-6V7h-4V0h2z"
        />
        <path
          fill={cream}
          stroke="none"
          d="M-18 2h7v2h5V1h3v-2h6v2h3v3h5V2h7v4h-4v2h-5v2H-9V8h-5V6h-4z"
        />
        <path className="tuft" fill={mark} d="M-1-15v-5h3v-3h7v5H6v3z" />
      </>
    );
  if (id === "lumia")
    return (
      <>
        <path fill={shade} d="M-11 20h-8v-3h-4v-4h-3V6h6v4h8z" />
        {[-1, 1].map((k) => (
          <g key={k} transform={`scale(${k} 1)`}>
            <path fill={mark} d="M7-11v-9h4v-5h4v12h-3v2z" />
            <path fill={coat} d="M9-6h7v-4h5v-3h6v7h-4v5h2v4h-5v3h-8z" />
            <path fill={shade} stroke="none" d="M15-4h5v-2h3v2h-2v3h-6z" />
          </g>
        ))}
        <path fill={coat} d="M-11 7h22v6h2v6h-3v4H3v-2h-6v2h-7v-4h-3v-6h2z" />
        <path fill={cream} stroke="none" d="M-5 10h10v4h2v5H-7v-5h2z" />
        <path fill={coat} d="M-17-5h2v-6h5v-3h6v-3h8v3h6v3h5v6h2V5h-3v4h-4v2h-20V9h-4V5h-3z" />
        <path fill={shade} stroke="none" d="M-11 7h22v2h-22z" />
        <path fill={mark} strokeWidth="1" d="M-1-15h2v3h3v2H1v3h-2v-3h-3v-2h3z" />
      </>
    );
  return (
    <>
      <path fill={mark} d="M-20 0v-12h3v-5h6v-3h22v3h6v5h3V0h-4v-10h-32V0z" />
      <path
        fill={coat}
        d="M-17-6h3v-5h4v-3h20v3h4v5h3v19h4v5h-7v4H8v-4H3v6h-6v-6h-5v4h-6v-4h-7v-5h4z"
      />
      <path fill={shade} stroke="none" d="M-16 9h5v3h22V9h5v7h-32z" />
      <path fill={mark} d="M-23-5h6V7h-6zM17-5h6V7h-6z" />
      <path fill={ink} stroke="none" d="M-2 10h2v2h2v2H0v2h-2v-2h2v-2h-2zM3 14h5v2H3z" />
      <path fill={gold} d="M5-20h6v4H8v3H5v3H2v-6h3z" />
    </>
  );
}
function Cartoon({ id }: { id: FirstFour }) {
  const [coat, shade, mark] = palettes[id];
  switch (id) {
    case "rebim":
      return (
        <>
          <path fill={shade} d="M-12 6Q-15 24 0 23Q15 24 12 6ZM0-15V-22" />
          <circle fill={gold} cy="-23" r="3.5" />
          <rect x="-9" y="8" width="18" height="11" rx="5" fill={coat} />
          <path d="M-4 15H1M4 15h.2" stroke={mark} />
          {[-1, 1].map((k) => (
            <g key={k} transform={`scale(${k} 1)`}>
              <rect x="14" y="-7" rx="3" width="9" height="13" fill={mark} />
              <path className="frill" fill={coat} d="M12 11C19 6 20 18 15 19Q10 19 12 11Z" />
            </g>
          ))}
          <rect x="-19" y="-16" width="38" height="28" rx="11" fill={coat} />
          <path fill={shade} stroke="none" d="M-18 1Q-13 9 0 8T18 1Q18 11 8 11H-8Q-18 11-18 1" />
          <rect x="-15" y="-10" width="30" height="17" rx="7.5" fill={ink} />
          <path stroke={shade} d="M-4-13h8" />
          <path stroke="#515677" d="M-12-6q1-2 4-2" />
        </>
      );
    case "tamu":
      return (
        <>
          <path fill="none" strokeWidth="5" d="M10 19Q27 21 23 8" />
          <path fill="none" stroke="#ff9782" strokeWidth="2" d="M10 19Q27 21 23 8" />
          <ellipse rx="13" ry="12" cy="12" fill={coat} />
          <ellipse rx="8" ry="8" cy="15" fill={cream} stroke="none" />
          <path fill={mark} d="M-12 7H12V13L1 17Q-11 15-12 12Z" />
          {[-1, 1].map((k) => (
            <g key={k} transform={`scale(${k} 1)`}>
              <circle cx="14" cy="-13" r="10" fill={coat} />
              <circle cx="14" cy="-13" r="6.5" stroke="none" fill="#ff827b" />
              <ellipse rx="5" ry="3" cx="8" cy="21" fill={coat} />
              <ellipse rx="3.5" ry="4" cx="10" cy="14" fill={coat} />
            </g>
          ))}
          <path fill={coat} d="M-16-5C-14-20 14-20 16-5C27 10 12 12 0 12S-27 10-16-5Z" />
          <path fill={cream} stroke="none" d="M-18 3C-10 8-6-3 0-1S10 8 18 3Q18 11 0 11T-18 3" />
          <path className="tuft" fill={mark} d="M-1-15Q0-24 10-24Q10-15-1-15Z" />
          <path fill="none" d="M-2-15l-3-4" />
        </>
      );
    case "lumia":
      return (
        <>
          <path fill={shade} d="M-6 21Q-25 25-25 6Q-18 15-5 12Z" />
          <ellipse fill={coat} cy="12" rx="12" ry="11" />
          <ellipse fill={cream} stroke="none" cy="14" rx="7" ry="7" />
          {[-1, 1].map((k) => (
            <g key={k} transform={`scale(${k} 1)`}>
              <path fill={gold} d="M6-11Q6-18 15-25Q12-17 15-9Z" />
              <path className="frill" fill={coat} d="M11-5Q20-6 27-15Q29-7 23-2L26 0Q21 8 12 5Z" />
              <path stroke={shade} d="M15 0l6-3" />
              <ellipse fill={shade} cx="8" cy="20" rx="5" ry="3" />
            </g>
          ))}
          <path fill={coat} d="M-17 1C-17-21 17-21 17 1Q17 12 0 11Q-17 12-17 1Z" />
          <path fill={mark} strokeWidth="1" d="M0-19Q0-12 6-12Q0-12 0-6Q0-12-6-12Q0-12 0-19" />
          <path stroke="#f7e3ff" d="M-12-8l2-2M10-10l2 2" />
        </>
      );
    case "ziper":
      return (
        <>
          <path fill="none" strokeWidth="6" d="M-19 0C-20-27 20-27 19 0" />
          <path fill="none" stroke={mark} strokeWidth="3" d="M-19 0C-20-27 20-27 19 0" />
          <path
            fill={coat}
            d="M-17 0C-17-20 17-20 17 0Q17 10 21 16Q19 21 11 17Q8 25 2 19Q-2 27-8 19Q-17 24-20 17Q-16 10-17 0Z"
          />
          <path
            fill={shade}
            stroke="none"
            d="M-16 10Q0 17 16 10L19 16Q16 19 10 15Q8 23 2 17Q-2 25-8 17Q-16 22-18 17Z"
          />
          <rect x="-24" y="-6" rx="4" width="8" height="14" fill={mark} />
          <rect x="16" y="-6" rx="4" width="8" height="14" fill={mark} />
          <path fill="none" d="M-5 10l3 2-3 2M1 14h4" />
          <path className="tuft" fill={gold} d="M6-21H13L8-16H11L2-8L5-15H2Z" />
        </>
      );
  }
}
function Expression({ id, pose }: { id: Mascot; pose: Pose }) {
  const { face, state } = pose;
  const line = id === "rebim" ? foam : ink;
  const smile = face === "happy";
  return (
    <g fill={line} stroke={line} strokeWidth="1.6">
      <g className="eyes" data-blink={face !== "closed" && face !== "oops"}>
        <g className="gaze">
          <g transform={face === "side" ? "translate(2 -1)" : undefined}>
            {[-1, 1].map((k) => (
              <g key={k} transform={`translate(${7 * k} -2) scale(${k} 1)`}>
                {face === "closed" || (face === "wink" && k === 1) ? (
                  <path d="M-2 1h4" />
                ) : face === "oops" ? (
                  <path
                    fill="none"
                    d={
                      {
                        rebim: "M-2-2l4 4m0-4l-4 4",
                        tamu: "M-2 0l4-2m-4 2 4 2",
                        lumia: "M-2-1l2 3 2-3",
                        ziper: "M-2-2h4l-4 4h4",
                        brotim: "M-2 0h4",
                        fagulha: "M-2 2l4-4",
                        quina: "M-2 2l2-4 2 4",
                        molin: "M-2-2h4v4h-4Z",
                        marola: "M-2 2Q0-2 2 2",
                        pirua: "M-2-2L2 0L-2 2",
                        malha: "M-2 0L0-2L2 0L0 2Z",
                        dobra: "M-2-1l4 2",
                      }[id]
                    }
                  />
                ) : smile ? (
                  <path fill="none" d="M-2 1Q0-4 2 1" />
                ) : (
                  <>
                    <rect
                      x="-1.4"
                      y="-2"
                      width="2.8"
                      height={face === "thoughtful" ? 2 : 4}
                      rx="1.4"
                    />
                    {id !== "rebim" && (
                      <circle stroke="none" fill="white" cx="-.7" cy="-1" r=".85" />
                    )}
                    {face === "curious" && <path d={k === 1 ? "M-2-5L2-7" : "M-2-5H2"} />}
                  </>
                )}
              </g>
            ))}
          </g>
        </g>
      </g>
      <path d="M-13 2h3M10 2h3" stroke={id === "rebim" ? "#549aa9" : "#ff897d"} strokeWidth="2" />
      {id === "tamu" && <path d="M-1 0h2L0 1Z" />}
      {face === "curious" && id === "lumia" && <path stroke="#fff5ac" d="M-3-12h6M0-15v6" />}
      {id === "rebim" && (
        <path
          strokeWidth="3"
          className="lamp"
          stroke={state === "error" ? "#ff5364" : state === "listen" ? foam : gold}
          d="M-1-23h2"
        />
      )}
      {id === "pirua" ? (
        <path
          className="mouth"
          d="M-3 2L0 5L3 2Z"
          fill={state === "talk" ? ink : "#ffba49"}
          strokeWidth="1"
        />
      ) : state === "talk" || smile ? (
        <g className="mouth">
          <path d="M-3 2H3Q2 8 0 7Q-2 8-3 2Z" fill={ink} />
          <path d="M-1 5H1" stroke="#ff888d" />
        </g>
      ) : face === "curious" ? (
        <circle cy="3" r="1.4" />
      ) : (
        <path
          fill="none"
          d={
            face === "oops"
              ? "M-3 5Q0 1 3 5"
              : face === "closed" || face === "thoughtful"
                ? "M-2 3h4"
                : id === "tamu"
                  ? "M-3 3Q-1 5 0 2Q1 5 3 3"
                  : "M-3 2Q0 5 3 2"
          }
        />
      )}
    </g>
  );
}
export function Character({ id, pixel, pose }: { id: Mascot; pixel: boolean; pose: Pose }) {
  const tilt = pose.face === "curious" ? (id === "tamu" ? -8 : 5) : pose.face === "oops" ? -5 : 0;
  return (
    <g
      stroke={ink}
      strokeWidth={pixel ? 2 : 1.65}
      strokeLinejoin={pixel ? "miter" : "round"}
      strokeLinecap={pixel ? "butt" : "round"}
      transform={pixel ? undefined : `rotate(${tilt})`}
    >
      {id === "tamu" || id === "lumia" || id === "ziper" || id === "rebim" ? (
        pixel ? (
          <Pixel id={id} />
        ) : (
          <Cartoon id={id} />
        )
      ) : (
        <Newcomer id={id} pixel={pixel} />
      )}
      {id === "ziper" && (
        <path className="lamp" d="M-20-2v5M20-2v5" stroke="#fff7cd" strokeWidth="2" />
      )}
      {id === "tamu" && <path d="M-15 3l-6-1m6 3-6 2M15 3l6-1m-6 3 6 2" strokeWidth="1" />}
      {id === "lumia" && <path className="lamp" d="M0-14v4M-2-12h4" stroke="#fffcba" />}
      <Expression id={id} pose={pose} />
    </g>
  );
}
