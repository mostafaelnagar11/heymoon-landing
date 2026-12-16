/* MockCurve (SPEC §5.8): where the run ends, the climb rather than the cheque. v1's smooth path from the
   floor through each rung's bound multiple, a rule per phase, a point per phase that lands as the line
   reaches it, and one number kept: the last multiple, in a pill on the point where it lands. `drawn`
   sets data-drawn, and the globals.css .draw / .draw-fill rules do the drawing (reduced: drawn).

   The chart is 146px tall at every width and its outer svg has no viewBox, so its user units are CSS
   px: the labels stay 11px and the points 3.75px in a 280px panel and in a 430px one alike. Everything
   placed along the width (rules, points, pill, labels) sits at a percentage, so the server and no-JS
   render already span the card. Only the line and its fill need a number: they sit in a nested svg
   whose viewBox follows the rendered width 1:1 (useBox) and stretches to it before the first measure,
   so the stroke is a true 2.5px once measured and never narrower than the card before. */
import { useId, useRef } from "react";
import type { MockCurveProps } from "../contracts";
import { siteLabels } from "../copy";
import { CARD, drawStroke, FRAME, svgId, useBox } from "./parts";

/** A monotone cubic through the points (Fritsch–Carlson), with its tangents eased to EASE of their
    value. Like v1's path it never overshoots a rung, and it still settles a little at each one, so the
    climb reads phase by phase; unlike v1's flat tangents it never stalls into a step, and unlike the
    plain monotone curve it does not straighten into a polyline when the multiples climb evenly. */
function smoothPath(pts: [number, number][]) {
  const n = pts.length;
  const f = (v: number) => +v.toFixed(2);
  if (n < 2) return `M ${f(pts[0][0])} ${f(pts[0][1])}`;
  const d: number[] = [];
  for (let i = 0; i < n - 1; i++)
    d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  const m: number[] = [d[0]];
  for (let i = 1; i < n - 1; i++)
    m.push(d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2);
  m.push(d[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / d[i],
      b = m[i + 1] / d[i],
      h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  for (let i = 0; i < n; i++) m[i] *= EASE;
  let path = `M ${f(pts[0][0])} ${f(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i],
      [x1, y1] = pts[i + 1],
      h = (x1 - x0) / 3;
    path += ` C ${f(x0 + h)} ${f(y0 + m[i] * h)} ${f(x1 - h)} ${f(y1 - m[i + 1] * h)} ${f(x1)} ${f(y1)}`;
  }
  return path;
}

const EASE = 0.42;
const H = 146;
const FLOOR = 118;
/** Phase 1 sits 13% of the way in and the last phase 15% from the end, so its pill and label never
    touch the edge (the same places v1's 290-unit drawing used, as fractions of the width). */
const X0 = 0.13;
const X1 = 0.85;
/** The desktop run panel's chart width (524 panel, 32px frame inset, 16px card padding): the
    server's guess for the path, exact at 1440 and stretched to fit everywhere else until measured. */
const SERVER_W = 428;

export function MockCurve({ rungs, label, drawn }: MockCurveProps) {
  const id = svgId(useId());
  const ref = useRef<SVGSVGElement>(null);
  const [W] = useBox(ref, [SERVER_W, H]);
  if (rungs.length === 0) return null;

  /* Room above the top point for the pill, and a floor the curve leaves from. */
  const top = Math.max(...rungs.map((r) => r.multiple)) * 1.12;
  const fx = (i: number) =>
    X0 + i * ((X1 - X0) / Math.max(1, rungs.length - 1));
  const pc = (i: number) => `${+(fx(i) * 100).toFixed(3)}%`;
  const y = (m: number) => 112 - (m / top) * 82;
  const pts: [number, number][] = [
    [6, FLOOR],
    ...rungs.map((r, i): [number, number] => [fx(i) * W, y(r.multiple)]),
  ];
  const line = smoothPath(pts);
  const lastI = rungs.length - 1;
  const last = rungs[lastI];
  const pillW = 16 + last.multipleText.length * 6.6;

  return (
    /* A chart: phases run left to right in both languages, so the labels stay under their points. */
    <div aria-hidden dir="ltr" className={FRAME}>
      <div
        className={`overflow-hidden rounded-[18px] px-4 pb-3 pt-3.5 ${CARD}`}
      >
        <p className="mono-caps text-lp-ink/60">{label}</p>
        <svg
          aria-hidden="true"
          ref={ref}
          className="mt-2 block h-[146px] w-full overflow-visible"
          {...(drawn ? { "data-drawn": "" } : {})}
        >
          <defs>
            <linearGradient
              id={`${id}l`}
              x1="0"
              y1="0"
              x2={W}
              y2="0"
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#4D2FB0" />
              <stop offset="0.55" stopColor="#7C5CE0" />
              <stop offset="1" stopColor="#F0559D" />
            </linearGradient>
            <linearGradient
              id={`${id}f`}
              x1="0"
              y1="0"
              x2="0"
              y2={FLOOR}
              gradientUnits="userSpaceOnUse"
            >
              <stop stopColor="#7C5CE0" stopOpacity="0.18" />
              <stop offset="1" stopColor="#7C5CE0" stopOpacity="0" />
            </linearGradient>
          </defs>

          {rungs.map((r, i) => (
            <line
              key={r.phaseNo}
              x1={pc(i)}
              y1="10"
              x2={pc(i)}
              y2={FLOOR}
              stroke="rgb(18 21 27 / .06)"
              strokeWidth="1"
              shapeRendering="crispEdges"
            />
          ))}
          <line
            x1="0"
            y1={FLOOR + 0.5}
            x2="100%"
            y2={FLOOR + 0.5}
            stroke="rgb(18 21 27 / .10)"
            strokeWidth="1"
          />

          <svg
            aria-hidden="true"
            width="100%"
            height={H}
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="overflow-visible"
          >
            <path
              className="draw-fill"
              d={`${line} L ${fx(lastI) * W} ${FLOOR} L 6 ${FLOOR} Z`}
              fill={`url(#${id}f)`}
            />
            <path
              className="draw"
              pathLength={1}
              d={line}
              fill="none"
              stroke={`url(#${id}l)`}
              strokeWidth="2.5"
              strokeLinecap="round"
              style={drawStroke(drawn)}
            />
          </svg>

          {rungs.map((r, i) => (
            <circle
              key={r.phaseNo}
              cx={pc(i)}
              cy={y(r.multiple)}
              r="3.75"
              fill="#fff"
              stroke="#7C5CE0"
              strokeWidth="2"
              className="draw-fill"
              style={{ transitionDelay: `${360 + i * 300}ms` }}
            />
          ))}

          <g
            className="draw-fill"
            style={{ transitionDelay: `${360 + rungs.length * 300}ms` }}
          >
            <svg
              aria-hidden="true"
              x={pc(lastI)}
              y={y(last.multiple) - 32}
              className="overflow-visible"
            >
              <rect
                x={-pillW / 2}
                y="0"
                width={pillW}
                height="21"
                rx="10.5"
                fill="#12151B"
              />
              <text
                x="0"
                y="14.5"
                textAnchor="middle"
                className="num"
                fill="#fff"
                style={{ fontSize: 11.5, fontWeight: 600 }}
              >
                {last.multipleText}
              </text>
            </svg>
          </g>

          {rungs.map((r, i) => (
            <text
              key={r.phaseNo}
              x={pc(i)}
              y="139"
              textAnchor="middle"
              className="num fill-lp-ink/60"
              style={{ fontSize: 11 }}
            >
              {siteLabels().brands.phase(r.phaseNo)}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}
