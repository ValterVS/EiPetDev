import type { Mascot } from "./pet";

export const palettes = {
  rebim: ["#e8f6ff", "#89add9", "#ff8659"],
  tamu: ["#ffb057", "#cb6040", "#42ca93"],
  lumia: ["#c3a0ff", "#8660d3", "#ffcc62"],
  ziper: ["#b0ed70", "#47bd8f", "#9a87ff"],
  brotim: ["#bbeb63", "#45b677", "#f48761"],
  fagulha: ["#ff9448", "#b74041", "#79f5ef"],
  quina: ["#ffdc5c", "#ff9455", "#fca8ed"],
  molin: ["#78e1de", "#3975a5", "#ffb647"],
  marola: ["#ff97b4", "#d95696", "#8ef1ea"],
  pirua: ["#fff1bd", "#f29145", "#28b6bc"],
  malha: ["#9af2ff", "#6575dd", "#fb7199"],
  dobra: ["#fff9e7", "#b3a0ec", "#f47968"],
} as const satisfies Record<Mascot, readonly [string, string, string]>;
export type FirstFour = "rebim" | "tamu" | "lumia" | "ziper";
const ink = "#292441",
  paper = "#fff8ea";

// O contorno em passos e o curvo usam a mesma origem para olhos, boca e articulações.
export function Newcomer({ id, pixel }: { id: Exclude<Mascot, FirstFour>; pixel: boolean }) {
  const [base, shade, accent] = palettes[id];
  const line = (steps: string, curve: string) => (pixel ? steps : curve);
  const sides = [-1, 1];
  switch (id) {
    case "brotim":
      return (
        <>
          <path
            fill={accent}
            d={line(
              "M-13 11H13v6h-2v5H8v2H-8v-2h-3v-5h-2Z",
              "M-13 11H13L10 21Q9 24 6 24H-6Q-9 24-10 21Z",
            )}
          />
          <path d="M-5 20H5" stroke="#ffc998" />
          <g className="tuft">
            <path
              fill={shade}
              d={line("M-1-12v-8h-4v-3h-12v6h4v3h7v2Z", "M0-12Q-1-26-18-23Q-15-11 0-12Z")}
            />
            <path
              fill={base}
              d={line("M0-12v-9h4v-4h12v7h-3v4H6v2Z", "M0-12Q-2-27 17-25Q15-10 0-12Z")}
            />
            <path d="M0-12l8-8" fill="none" />
          </g>
          <path
            fill={base}
            d={line(
              "M-18 6V-5h3v-5h5v-3h20v3h5v5h3V6h-3v5h-30V6Z",
              "M-17 8C-27-20 27-22 17 8Q14 14 0 14T-17 8Z",
            )}
          />
          <path fill={shade} stroke="none" d="M-15 5Q0 13 15 5L12 11H-12Z" />
          {sides.map((k) => (
            <g key={k} transform={`scale(${k} 1)`}>
              <path
                fill={shade}
                d={line("M14 12V7h4V4h7v6h-3v3Z", "M13 12Q16 2 26 4Q23 16 13 12Z")}
              />
            </g>
          ))}
          <rect fill={accent} x="-15" y="10" width="30" height="6" rx={pixel ? 0 : 2} />
          <path d="M-11 13h7" stroke="#ffe5aa" />
        </>
      );
    case "fagulha":
      return (
        <>
          <path fill={shade} d={line("M8 10h8V7h9v11h-4v4H8Z", "M7 15Q14 12 25 4Q31 24 8 23Z")} />
          <path fill={base} d="M-10 8H10L12 21H7V24H2V20H-2V24H-8V21H-12Z" />
          <path fill={paper} d="M-9 9H9L0 20Z" />
          {sides.map((k) => (
            <g key={k} transform={`scale(${k} 1)`}>
              <path fill={base} d={line("M4-12v-4h4v-4h5v-4h5v20H5Z", "M3-11L17-25Q21-14 17-3Z")} />
              <path fill={ink} d="M10-12L16-19V-9Z" />
              <path stroke={accent} d="M14-14v4" className="lamp" />
            </g>
          ))}
          <path
            fill={base}
            d={line(
              "M-17-9h6v-4h22v4h6v6h4v7h-4v4h-6v3H4v2h-8v-2h-7V8h-6V4h-4v-7h4Z",
              "M-17-7Q0-20 17-7L22 3Q16 10 0 14Q-16 10-22 3Z",
            )}
          />
          <path stroke="none" fill={paper} d="M-20 3L-13 1L-7 5L0 1L7 5L13 1L20 3Q0 21-20 3" />
          <path fill={ink} d="M-1 0h2L0 1Z" />
          <path d="M-19-2h4l3-4M19-2h-4l-3-4" strokeWidth="3.5" fill="none" />
          <path d="M-19-2h4l3-4M19-2h-4l-3-4" stroke={accent} strokeWidth="1.5" fill="none" />
        </>
      );
    case "quina":
      return (
        <>
          <g className="tuft">
            <path
              fill={shade}
              d={line(
                "M-4-23H4v5h3v6h5v3h13v6h-4v5h-5v4h-3v7h3v9H9v-3H4v-3h-8v3h-5v3h-7v-9h3V6h-3V2h-5v-5h-4v-6h13v-3h5v-6h3Z",
                "M-4-22Q0-30 4-22L10-11L23-9Q30-8 24-2L14 6L17 18Q19 26 11 22L0 16L-11 22Q-19 26-17 18L-14 6L-24-2Q-30-8-23-9L-10-11Z",
              )}
            />
            <path
              stroke="none"
              fill={base}
              d={line(
                "M-3-22H3v5h3v6h5v3h13v4h-5v4h-5v4h-3v7h2v6H8v-3H4v-2h-8v2h-4v3h-5v-6h2V4h-3V0h-5v-4h-5v-4h13v-3h5v-6h3Z",
                "M-3-22Q0-27 3-22L9-10L23-8Q27-8 22-4L11 4L14 17L0 11L-14 17L-11 4L-22-4Q-27-8-23-8L-9-10Z",
              )}
            />
          </g>
          <path fill="none" strokeWidth="4" d="M-21 6Q-33 23-4 14T22 1" />
          <path fill="none" strokeWidth="2" stroke={accent} d="M-21 6Q-33 23-4 14T22 1" />
          <circle cx="-20" cy="15" r="3.2" fill={paper} />
          <path stroke={paper} d="M0-19l-2 5" />
        </>
      );
    case "molin":
      return (
        <>
          <path strokeWidth="4" d="M0-10V-19M-6 11l12 3-12 3 12 3" fill="none" />
          <path stroke={base} strokeWidth="1.5" d="M-6 11l12 3-12 3 12 3" fill="none" />
          <g className="tuft" fill={accent}>
            {sides.map((k) => (
              <circle key={k} cx={5 * k} cy="-21" r="5" />
            ))}
            <path d="M-6-21h2M4-21h2" />
          </g>
          <rect x="-12" y="20" width="24" height="5" rx={pixel ? 0 : 2} fill={shade} />
          <path fill={shade} d="M-24-6H24V6H-24Z" />
          <path
            fill={base}
            d={line(
              "M-20-8h5v-5h30v5h5V7h-5v5h-30V7h-5Z",
              "M-20-5L-12-13H12L20-5V5L12 13H-12L-20 5Z",
            )}
          />
          <rect x="-14" y="-8" width="28" height="16" rx={pixel ? 0 : 7} fill={paper} />
          <path stroke={accent} d="M-17-3v6M17-3v6" strokeWidth="2.6" />
        </>
      );
    case "marola":
      return (
        <>
          <g className="frill">
            {sides.map((k) => (
              <g key={k} transform={`scale(${k} 1)`} fill={shade}>
                <path
                  d={line(
                    "M3 8h12v5h5V9h5v9h-4v3H10v-5H3Z",
                    "M4 10Q20 16 19 10C19 4 29 9 24 17Q17 25 7 17Z",
                  )}
                />
                <path
                  fill={base}
                  d={line("M0 9h9v9h5v5H3v-4H0Z", "M0 10H10Q9 16 14 18Q17 25 8 23Q1 22 0 15Z")}
                />
              </g>
            ))}
          </g>
          <path
            fill={base}
            d={line(
              "M-19-7h3v-7h5v-4h5v-2H6v2h5v4h5v7h3V6h-3v5H9v2H-9v-2h-7V6h-3Z",
              "M-19 2C-20-27 20-27 19 2C19 17-19 17-19 2Z",
            )}
          />
          <path d="M-12-11l4-4M-5-16h1" stroke={paper} strokeWidth="2.5" />
          <path fill={accent} d="M11-17l3-6 2 6 6 2-6 2-2 6-3-5-5-3Z" strokeWidth="1.3" />
        </>
      );
    case "pirua":
      return (
        <>
          <path
            className="tuft"
            fill={shade}
            d={line(
              "M-6-11v-9h-4v-5h7v4h4v-3h9v5H6v8Z",
              "M-6-10Q-5-19-12-24Q-3-27 1-19Q3-24 11-23Q4-17 6-10Z",
            )}
          />
          <path d="M-10 23h5v-6M10 23H5v-6" fill="none" strokeWidth="3" />
          <path
            fill={accent}
            d={line(
              "M-17-5h3v-7h7v-3H7v3h7v7h3v17h-5v6h-24v-6h-5Z",
              "M-17 2C-17-22 17-22 17 2Q18 20 0 20Q-18 20-17 2Z",
            )}
          />
          <path fill={base} stroke="none" d="M0-6C-17-17-20 10-9 9Q0 26 9 9C20 10 17-17 0-6" />
          {sides.map((k) => (
            <g key={k} transform={`scale(${k} 1)`}>
              <path
                className="frill"
                fill={accent}
                d={line("M14 4h6V1h5v9h-4v4h-7Z", "M14 4Q20 5 26-2Q28 12 15 15Z")}
              />
            </g>
          ))}
          <path fill={shade} d="M-4 2L0 0L4 2L0 6Z" />
        </>
      );
    case "malha":
      return (
        <>
          <g className="tuft">
            <path d="M0-22L23 0L0 22L-23 0Z" fill="none" strokeWidth="2.5" />
            {sides.map((k) => (
              <g key={k}>
                <rect fill={accent} x={k * 23 - 4} y="-4" width="8" height="8" rx={pixel ? 0 : 2} />
                <rect fill={paper} y={k * 22 - 4} x="-4" width="8" height="8" rx={pixel ? 0 : 2} />
              </g>
            ))}
          </g>
          <path
            fill={shade}
            d={line(
              "M-16-6h5v-5h6v-4H5v4h6v5h5V8h-5v4H5v4H-5v-4h-6V8h-5Z",
              "M0-16L17-6V8L0 17L-17 8V-6Z",
            )}
          />
          <path fill={base} stroke="none" d="M-15-5L0-14L15-5V6L0 12L-15 6Z" />
          <path stroke={paper} d="M-8-7l7-4" />
        </>
      );
    case "dobra":
      return (
        <>
          <path
            fill={shade}
            d={line("M-21-13H21v26h-9v4H3v4H-4v-4h-8v-4h-9Z", "M-21-13H21V12L0 22L-21 12Z")}
          />
          <path
            fill={base}
            d={line("M-21-13H21V6h-5v4H9v3H-9v-3h-7V6h-5Z", "M-21-13H21L16 8L0 15L-16 8Z")}
          />
          <path fill={shade} d="M-21-13L-10-5V-13Z" />
          <path
            className="tuft"
            fill={accent}
            d={line("M5-13v-6h7v-5h8v11Z", "M4-13L20-24V-13Z")}
          />
          <path fill={accent} d="M-4 12L0 9L4 12L0 16Z" strokeWidth="1.2" />
        </>
      );
  }
}
