'use client';

/**
 * AutoLab — Composant de tracé réutilisable (SVG)
 * Axes linéaires ou logarithmiques (abscisse), séries, lignes de référence,
 * marqueurs, conservation d'aspect (Nyquist), curseur de lecture.
 */

export interface Pt {
  x: number;
  y: number;
}

export interface PlotSeries {
  pts: Pt[];
  color: string;
  width?: number;
  dash?: string;
  opacity?: number;
}

export interface PlotRefLine {
  /** 'x' : verticale à x = at ; 'y' : horizontale à y = at. */
  axis: 'x' | 'y';
  at: number;
  color?: string;
  dash?: string;
  label?: string;
}

export interface PlotMarker {
  x: number;
  y: number;
  color: string;
  label?: string;
  r?: number;
  shape?: 'dot' | 'cross';
  /** Décalage du label (px SVG). */
  dx?: number;
  dy?: number;
}

export interface PlotProps {
  width?: number;
  height?: number;
  margin?: { l?: number; r?: number; t?: number; b?: number };
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  /** Échelle logarithmique en abscisse (Bode). */
  xLog?: boolean;
  /** Conserver les proportions (cercles ronds) en centrant la zone utile. */
  keepAspect?: boolean;
  xLabel?: string;
  yLabel?: string;
  series: PlotSeries[];
  refLines?: PlotRefLine[];
  markers?: PlotMarker[];
  /** Ticks imposés (linéaire). */
  yTicksValues?: number[];
  xTicksValues?: number[];
  /** Rappel avec les coordonnées données du pointeur (null en sortie). */
  onPointerData?: (pt: Pt | null) => void;
}

const SUP: Record<string, string> = {
  '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴',
  '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '-': '⁻',
};

function sup(n: number): string {
  return String(n)
    .split('')
    .map((c) => SUP[c] ?? c)
    .join('');
}

/** Ticks « propres » pour un axe linéaire. */
export function niceTicks(a: number, b: number, count: number): number[] {
  const span = b - a;
  if (span <= 0) return [a];
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const norm = step0 / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const out: number[] = [];
  const start = Math.ceil(a / step) * step;
  for (let v = start; v <= b + step * 1e-9; v += step)
    out.push(Math.abs(v) < step * 1e-9 ? 0 : v);
  return out.length ? out : [a];
}

/** Formatage compact d'un tick. */
export function fmtTick(v: number): string {
  if (Math.abs(v) >= 1000) return String(Math.round(v));
  if (Math.abs(v) >= 10) return v.toFixed(0);
  if (Math.abs(v) >= 1) return v.toFixed(1).replace(/\.0$/, '');
  return v.toFixed(2).replace(/\.?0+$/, '');
}

/** Ticks d'une décennie log : valeurs + étiquettes. */
function logTicks(xMin: number, xMax: number): { v: number; label: string }[] {
  const e0 = Math.floor(Math.log10(xMin));
  const e1 = Math.ceil(Math.log10(xMax));
  const decades = e1 - e0;
  const stride = decades > 12 ? 4 : decades > 8 ? 2 : 1;
  const out: { v: number; label: string }[] = [];
  for (let e = e0; e <= e1; e += stride) {
    const v = Math.pow(10, e);
    const label = Math.abs(e) <= 3 ? fmtTick(v) : `10${sup(e)}`;
    out.push({ v, label });
  }
  return out;
}

export default function Plot({
  width = 640,
  height = 280,
  margin,
  xMin,
  xMax,
  yMin,
  yMax,
  xLog = false,
  keepAspect = false,
  xLabel,
  yLabel,
  series,
  refLines = [],
  markers = [],
  yTicksValues,
  xTicksValues,
  onPointerData,
}: PlotProps) {
  const L = margin?.l ?? 52;
  const R = margin?.r ?? 14;
  const T = margin?.t ?? 12;
  const B = margin?.b ?? 30;
  let iw = width - L - R;
  let ih = height - T - B;
  let ox = L;
  let oy = T;

  const logMin = Math.log10(xMin);
  const logMax = Math.log10(xMax);

  if (keepAspect) {
    const sx = iw / (xMax - xMin);
    const sy = ih / (yMax - yMin);
    const s = Math.min(sx, sy);
    iw = (xMax - xMin) * s;
    ih = (yMax - yMin) * s;
    ox = L + (width - L - R - iw) / 2;
    oy = T + (height - T - B - ih) / 2;
  }

  const px = (x: number) =>
    xLog
      ? ox + ((Math.log10(Math.max(x, xMin)) - logMin) / (logMax - logMin)) * iw
      : ox + ((x - xMin) / (xMax - xMin)) * iw;
  const py = (y: number) => oy + ih - ((y - yMin) / (yMax - yMin)) * ih;

  // découpe les séries sur les points invalides / hors cadre
  const paths = series.map((s) => {
    const segs: Pt[][] = [];
    let cur: Pt[] = [];
    for (const p of s.pts) {
      const ok =
        isFinite(p.x) &&
        isFinite(p.y) &&
        p.x >= xMin &&
        p.x <= xMax &&
        (xLog ? p.x > 0 : true) &&
        p.y >= yMin - 1e-9 &&
        p.y <= yMax + 1e-9;
      if (ok) cur.push(p);
      else {
        if (cur.length) segs.push(cur);
        cur = [];
      }
    }
    if (cur.length) segs.push(cur);
    const d = segs
      .map((seg) =>
        seg.map((p, i) => `${i ? 'L' : 'M'}${px(p.x).toFixed(2)},${py(p.y).toFixed(2)}`).join(' '),
      )
      .join(' ');
    return { d, s };
  });

  const xTicks: { v: number; label: string }[] = xLog
    ? logTicks(xMin, xMax)
    : (xTicksValues ?? niceTicks(xMin, xMax, 7)).map((v) => ({ v, label: fmtTick(v) }));
  const yTicks = yTicksValues ?? niceTicks(yMin, yMax, 5);

  const invX = (svgX: number): number =>
    xLog
      ? Math.pow(10, logMin + ((svgX - ox) / iw) * (logMax - logMin))
      : xMin + ((svgX - ox) / iw) * (xMax - xMin);
  const invY = (svgY: number): number => yMin + ((oy + ih - svgY) / ih) * (yMax - yMin);

  return (
    <div className="plot-wrap">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width="100%"
        style={{ display: 'block' }}
        onMouseMove={
          onPointerData
            ? (e) => {
                const r = e.currentTarget.getBoundingClientRect();
                const sxv = ((e.clientX - r.left) / r.width) * width;
                const syv = ((e.clientY - r.top) / r.height) * height;
                if (sxv < ox || sxv > ox + iw || syv < oy || syv > oy + ih) {
                  onPointerData(null);
                  return;
                }
                onPointerData({ x: invX(sxv), y: invY(syv) });
              }
            : undefined
        }
        onMouseLeave={onPointerData ? () => onPointerData(null) : undefined}
      >
        {/* grille */}
        {xTicks.map(({ v, label }) => (
          <g key={`x${label}`}>
            <line x1={px(v)} y1={oy} x2={px(v)} y2={oy + ih} stroke="rgba(56,189,248,0.08)" />
            <text x={px(v)} y={oy + ih + 16} fill="#8aa3c4" fontSize="10" textAnchor="middle">
              {label}
            </text>
          </g>
        ))}
        {yTicks.map((v) => (
          <g key={`y${v}`}>
            <line x1={ox} y1={py(v)} x2={ox + iw} y2={py(v)} stroke="rgba(56,189,248,0.08)" />
            <text x={ox - 6} y={py(v) + 3} fill="#8aa3c4" fontSize="10" textAnchor="end">
              {fmtTick(v)}
            </text>
          </g>
        ))}

        {/* lignes de référence */}
        {refLines.map((rl, i) => {
          const c = rl.color ?? '#fbbf24';
          const dash = rl.dash ?? '5 4';
          const insideX = rl.axis === 'x' && rl.at >= xMin && rl.at <= xMax;
          const insideY = rl.axis === 'y' && rl.at >= yMin && rl.at <= yMax;
          if (!insideX && !insideY) return null;
          return (
            <g key={`ref${i}`}>
              {rl.axis === 'x' ? (
                <line x1={px(rl.at)} y1={oy} x2={px(rl.at)} y2={oy + ih} stroke={c} strokeDasharray={dash} opacity={0.8} />
              ) : (
                <line x1={ox} y1={py(rl.at)} x2={ox + iw} y2={py(rl.at)} stroke={c} strokeDasharray={dash} opacity={0.8} />
              )}
              {rl.label && (
                <text
                  x={rl.axis === 'x' ? px(rl.at) + 4 : ox + iw - 4}
                  y={rl.axis === 'x' ? oy + 10 : py(rl.at) - 4}
                  fill={c}
                  fontSize="9.5"
                  textAnchor={rl.axis === 'x' ? 'start' : 'end'}
                >
                  {rl.label}
                </text>
              )}
            </g>
          );
        })}

        {/* séries */}
        {paths.map(({ d, s }, i) => (
          <path
            key={`s${i}`}
            d={d}
            fill="none"
            stroke={s.color}
            strokeWidth={s.width ?? 2.2}
            strokeDasharray={s.dash}
            opacity={s.opacity ?? 1}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ))}

        {/* marqueurs */}
        {markers
          .filter(
            (m) =>
              isFinite(m.x) && isFinite(m.y) && m.x >= xMin && m.x <= xMax && m.y >= yMin && m.y <= yMax,
          )
          .map((m, i) => {
            const X = px(m.x);
            const Y = py(m.y);
            const r = m.r ?? 4;
            return (
              <g key={`m${i}`}>
                {m.shape === 'cross' ? (
                  <>
                    <line x1={X - r} y1={Y - r} x2={X + r} y2={Y + r} stroke={m.color} strokeWidth={2.2} />
                    <line x1={X - r} y1={Y + r} x2={X + r} y2={Y - r} stroke={m.color} strokeWidth={2.2} />
                  </>
                ) : (
                  <circle cx={X} cy={Y} r={r} fill={m.color} stroke="#070b13" strokeWidth={1} />
                )}
                {m.label && (
                  <text x={X + (m.dx ?? 6)} y={Y + (m.dy ?? -6)} fill={m.color} fontSize="10.5">
                    {m.label}
                  </text>
                )}
              </g>
            );
          })}

        {/* axes */}
        <line x1={ox} y1={oy} x2={ox} y2={oy + ih} stroke="#2a3d5c" />
        <line x1={ox} y1={oy + ih} x2={ox + iw} y2={oy + ih} stroke="#2a3d5c" />
        {xLabel && (
          <text x={ox + iw - 2} y={oy + ih - 5} fill="#8aa3c4" fontSize="10" textAnchor="end">
            {xLabel}
          </text>
        )}
        {yLabel && (
          <text x={ox + 4} y={oy + 11} fill="#8aa3c4" fontSize="10">
            {yLabel}
          </text>
        )}
      </svg>
    </div>
  );
}
