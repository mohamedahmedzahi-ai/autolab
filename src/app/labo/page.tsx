'use client';

/**
 * AutoLab — Le Labo (salle 1) : système du 2ᵉ ordre
 * H(p) = K/(1 + 2m·p/ω₀ + p²/ω₀²)
 * Réponse indicielle / rampe exacte (les 3 régimes du cours),
 * performances D%, t₁, Tp, t_r(5%) et carte des pôles — tout recalculé en direct.
 */
import { useMemo, useState } from 'react';
import { TF } from '@/lib/engine/tf';
import { step2nd, ramp2nd, metrics2nd, regimeOf, Point } from '@/lib/engine/time';
import { fmtC, cx } from '@/lib/engine/complex';

type Input = 'echelon' | 'rampe';

const PRESETS = [
  { label: 'Pseudo-périodique (m = 0,2)', m: 0.2 },
  { label: 'Optimal (m = 0,7)', m: 0.7 },
  { label: 'Critique (m = 1)', m: 1 },
  { label: 'Apériodique (m = 2)', m: 2 },
];

const f2 = (x: number | null | undefined, d = 2) =>
  x === null || x === undefined || !isFinite(x as number)
    ? '—'
    : (x as number).toFixed(d);

export default function LaboPage() {
  const [K, setK] = useState(1);
  const [m, setM] = useState(0.2);
  const [w0, setW0] = useState(1);
  const [input, setInput] = useState<Input>('echelon');

  const reg = regimeOf(m);
  const metrics = useMemo(() => metrics2nd(K, m, w0), [K, m, w0]);
  const tf = useMemo(() => TF.secondOrder(K, m, w0), [K, m, w0]);
  const poles = useMemo(() => tf.poles, [tf]);

  const tMax = useMemo(() => {
    const tr = m > 0 ? 3 / (m * w0) : 30;
    return Math.max(3 * tr, 6 / w0, 4);
  }, [m, w0]);

  const pts: Point[] = useMemo(
    () => (input === 'echelon' ? step2nd(K, m, w0, tMax, 600) : ramp2nd(K, m, w0, tMax, 1200)),
    [K, m, w0, tMax, input],
  );

  const yMin = 0;
  const yMax = useMemo(() => {
    if (input === 'rampe') return Math.max(...pts.map((p) => p.y)) * 1.08 + 1e-9;
    const peak = metrics.sPeak ?? K;
    return Math.max(K * 1.25, peak * 1.08);
  }, [pts, input, K, metrics]);

  const regLabel =
    reg === 'pseudo'
      ? 'Pseudo-périodique (m < 1)'
      : reg === 'critique'
        ? 'Critique (m = 1)'
        : 'Apériodique (m > 1)';

  return (
    <main className="container">
      <div style={{ paddingTop: 28 }}>
        <h1 style={{ fontSize: 26, margin: 0 }}>Le Labo — Système du 2ᵉ ordre</h1>
        <p className="muted" style={{ margin: '6px 0 16px' }}>
          Forme canonique : H(p) = K / (1 + 2m·p/ω₀ + p²/ω₀²) — réponses et performances
          recalculées à chaque mouvement de curseur (formules exactes du cours de Pr. Chatti).
        </p>
      </div>

      <div
        className="grid"
        style={{ gridTemplateColumns: 'minmax(300px, 380px) 1fr', alignItems: 'start' }}
      >
        {/* ------- Panneau de réglage ------- */}
        <div className="card">
          <h3 style={{ marginBottom: 0 }}>Paramètres</h3>

          <div className="slider-group">
            <div className="slider-head">
              <span className="slider-label">K — gain statique</span>
              <span className="slider-value">{f2(K)}</span>
            </div>
            <input
              type="range"
              min={0.1}
              max={3}
              step={0.05}
              value={K}
              onChange={(e) => setK(+e.target.value)}
            />
          </div>

          <div className="slider-group">
            <div className="slider-head">
              <span className="slider-label">m — coefficient d’amortissement</span>
              <span className="slider-value">{f2(m)}</span>
            </div>
            <input
              type="range"
              min={0.05}
              max={2}
              step={0.01}
              value={m}
              onChange={(e) => setM(+e.target.value)}
            />
          </div>

          <div className="slider-group">
            <div className="slider-head">
              <span className="slider-label">ω₀ — pulsation propre (rad/s)</span>
              <span className="slider-value">{f2(w0)}</span>
            </div>
            <input
              type="range"
              min={0.2}
              max={10}
              step={0.1}
              value={w0}
              onChange={(e) => setW0(+e.target.value)}
            />
          </div>

          <h3 style={{ marginTop: 20 }}>Régimes (presets du cours)</h3>
          <div className="preset-row">
            {PRESETS.map((p) => (
              <button
                key={p.m}
                className={`btn small ghost ${Math.abs(m - p.m) < 0.005 ? 'active' : ''}`}
                onClick={() => setM(p.m)}
              >
                {p.label}
              </button>
            ))}
          </div>

          <h3 style={{ marginTop: 16 }}>Entrée</h3>
          <div className="preset-row">
            <button
              className={`btn small ghost ${input === 'echelon' ? 'active' : ''}`}
              onClick={() => setInput('echelon')}
            >
              Échelon E₀ = 1
            </button>
            <button
              className={`btn small ghost ${input === 'rampe' ? 'active' : ''}`}
              onClick={() => setInput('rampe')}
            >
              Rampe E₀·t
            </button>
          </div>

          <div style={{ marginTop: 18 }}>
            <span className={`pill ${reg === 'critique' ? 'warn' : 'accent'}`}>{regLabel}</span>
          </div>

          <div className="formula" style={{ marginTop: 14 }}>
            H(p) = {f2(K)} / (1 + {f2((2 * m) / w0, 3)}·p + {f2(1 / (w0 * w0), 3)}·p²)
          </div>
          <div className="formula" style={{ marginTop: 8 }}>
            p₁, p₂ = {poles.map((z) => fmtC(z, 3)).join('   ;   ')}
          </div>
        </div>

        {/* ------- Réponse + métriques ------- */}
        <div style={{ display: 'grid', gap: 16 }}>
          <div className="card" style={{ paddingBottom: 10 }}>
            <div className="plot-caption" style={{ paddingLeft: 0, paddingRight: 0 }}>
              <span>
                {input === 'echelon' ? 'Réponse indicielle s(t)' : 'Réponse à une rampe s(t)'}
              </span>
              <span className="muted">t ∈ [0 ; {f2(tMax, 1)}] s</span>
            </div>
            <ResponseChart
              pts={pts}
              tMax={tMax}
              yMax={yMax}
              K={K}
              input={input}
              t1={metrics.t1 ?? null}
              sPeak={metrics.sPeak ?? null}
            />
          </div>

          <div className="card">
            <h3 style={{ marginBottom: 4 }}>Performances (entrée échelon)</h3>
            <table className="data">
              <tbody>
                <tr>
                  <th>Régime</th>
                  <td className="num">{regLabel}</td>
                </tr>
                <tr>
                  <th>Dépassement D%</th>
                  <td className="num">
                    {metrics.Dpct === null ? '—' : `${f2(metrics.Dpct, 1)} %`}
                    {metrics.Dpct !== null && (
                      <span className="muted"> = 100·e^(−πm/√(1−m²))</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>1ᵉʳ dépassement t₁</th>
                  <td className="num">
                    {metrics.t1 === null ? '—' : `${f2(metrics.t1, 3)} s`}
                  </td>
                </tr>
                <tr>
                  <th>Pseudo-période Tp = 2·t₁</th>
                  <td className="num">{metrics.Tp === null ? '—' : `${f2(metrics.Tp, 3)} s`}</td>
                </tr>
                <tr>
                  <th>t_r(5 %) — numérique</th>
                  <td className="num">{f2(metrics.tr5, 3)} s</td>
                </tr>
                <tr>
                  <th>t_r(5 %) — approx. cours</th>
                  <td className="num">
                    {metrics.tr5Approx === null ? '—' : `${f2(metrics.tr5Approx, 3)} s`}
                    <span className="muted"> ≈ 3/(m·ω₀)</span>
                  </td>
                </tr>
              </tbody>
            </table>
            {input === 'rampe' && (
              <p className="muted" style={{ marginBottom: 0, marginTop: 8 }}>
                Classe 0 : l’erreur de traînage ε_v(∞) = ∞ — la sortie ne rattrape jamais la
                rampe (écart qui croît) ; en pointillés : la rampe idéale K·t.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* ------- Carte des pôles + lecture ------- */}
      <div
        className="grid"
        style={{ gridTemplateColumns: 'minmax(300px, 380px) 1fr', alignItems: 'start', marginTop: 16 }}
      >
        <div className="card">
          <h3>Carte des pôles (plan de Laplace)</h3>
          <p className="muted" style={{ marginTop: 4 }}>
            Les deux pôles conjugués restent sur le cercle de rayon ω₀ quand m varie : p₁,₂ =
            −m·ω₀ ± j·ω₀·√(1−m²).
          </p>
          <PoleMap poles={poles} w0={w0} />
        </div>
        <div className="card">
          <h3>Comment lire ce Labo</h3>
          <ul className="muted" style={{ paddingLeft: 18, margin: '8px 0 0' }}>
            <li>
              <strong>m &lt; 1</strong> : régime pseudo-périodique — oscillations amorties,
              dépassement D% = 100·e^(−πm/√(1−m²)) (4,6 % pour m = 0,7, le « compromis » du
              cours).
            </li>
            <li>
              <strong>m = 1</strong> : régime critique — réponse la plus rapide sans
              dépassement : s(t) = 1 − (1 + ω₀t)·e^(−ω₀t).
            </li>
            <li>
              <strong>m &gt; 1</strong> : régime apériodique — formule en ch/sh du cours, deux
              pôles réels distincts.
            </li>
            <li>
              <strong>ω₀</strong> fixe l’échelle de temps (t₁ = π/(ω₀√(1−m²))) ;{' '}
              <strong>K</strong> fixe la valeur finale (gain statique).
            </li>
          </ul>
          <p className="muted" style={{ marginBottom: 0 }}>
            Suite du Labo : le <strong>Studio FTBO</strong> (Bode, Nyquist, Black, Routh interactif, impulsionnelle,
            précision) — puis les 8 systèmes réels en 2D et 3D, correcteurs P-PI-PD-PID et générateur d&rsquo;étude complète.
          </p>
        </div>
      </div>
    </main>
  );
}

/* ==================== Tracé de la réponse ==================== */

function ResponseChart({
  pts,
  tMax,
  yMax,
  K,
  input,
  t1,
  sPeak,
}: {
  pts: Point[];
  tMax: number;
  yMax: number;
  K: number;
  input: Input;
  t1: number | null;
  sPeak: number | null;
}) {
  const W = 640;
  const H = 300;
  const L = 50;
  const R = 14;
  const T = 12;
  const B = 30;
  const iw = W - L - R;
  const ih = H - T - B;

  const px = (t: number) => L + (t / tMax) * iw;
  const py = (y: number) => H - B - (y / yMax) * ih;

  const path = pts
    .map((p, i) => `${i ? 'L' : 'M'}${px(p.t).toFixed(2)},${py(Math.max(p.y, 0)).toFixed(2)}`)
    .join(' ');

  const xTicks = niceTicks(0, tMax, 6);
  const yTicks = niceTicks(0, yMax, 5);

  return (
    <div className="plot-wrap">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" style={{ display: 'block' }}>
        {/* grille */}
        {xTicks.map((t) => (
          <g key={`x${t}`}>
            <line x1={px(t)} y1={T} x2={px(t)} y2={H - B} stroke="rgba(56,189,248,0.08)" />
            <text x={px(t)} y={H - 10} fill="#8aa3c4" fontSize="10" textAnchor="middle">
              {fmtTick(t)}
            </text>
          </g>
        ))}
        {yTicks.map((y) => (
          <g key={`y${y}`}>
            <line x1={L} y1={py(y)} x2={W - R} y2={py(y)} stroke="rgba(56,189,248,0.08)" />
            <text x={L - 6} y={py(y) + 3} fill="#8aa3c4" fontSize="10" textAnchor="end">
              {fmtTick(y)}
            </text>
          </g>
        ))}

        {/* axes */}
        <line x1={L} y1={T} x2={L} y2={H - B} stroke="#2a3d5c" />
        <line x1={L} y1={py(0)} x2={W - R} y2={py(0)} stroke="#2a3d5c" />
        <text x={L - 34} y={T + 10} fill="#8aa3c4" fontSize="10">
          s(t)
        </text>
        <text x={W - R - 14} y={H - B - 4} fill="#8aa3c4" fontSize="10">
          t (s)
        </text>

        {/* référence */}
        {input === 'echelon' ? (
          <line
            x1={L}
            y1={py(K)}
            x2={W - R}
            y2={py(K)}
            stroke="#fbbf24"
            strokeDasharray="5 4"
            opacity={0.75}
          />
        ) : (
          <path
            d={`M${px(0)},${py(0)} L${px(tMax)},${py(K * tMax)}`}
            stroke="#fbbf24"
            strokeDasharray="5 4"
            opacity={0.75}
            fill="none"
          />
        )}

        {/* marqueur 1ᵉʳ dépassement */}
        {input === 'echelon' && t1 !== null && sPeak !== null && t1 <= tMax && (
          <g>
            <line
              x1={px(t1)}
              y1={py(sPeak)}
              x2={px(t1)}
              y2={py(0)}
              stroke="#a78bfa"
              strokeDasharray="3 3"
              opacity={0.7}
            />
            <circle cx={px(t1)} cy={py(sPeak)} r={4} fill="#a78bfa" />
            <text x={px(t1) + 6} y={py(sPeak) - 6} fill="#a78bfa" fontSize="10.5">
              t₁ = {t1.toFixed(2)} s
            </text>
          </g>
        )}

        {/* courbe */}
        <path d={path} fill="none" stroke="#38bdf8" strokeWidth={2.2} />
      </svg>
      <div className="plot-caption">
        <span>
          <span className="legend-dot" style={{ background: '#38bdf8' }} />
          s(t) — exact
        </span>
        <span>
          <span className="legend-dot" style={{ background: '#fbbf24' }} />
          {input === 'echelon' ? 'valeur finale K' : 'rampe idéale K·t'}
        </span>
        {input === 'echelon' && t1 !== null && (
          <span>
            <span className="legend-dot" style={{ background: '#a78bfa' }} />
            1ᵉʳ dépassement
          </span>
        )}
      </div>
    </div>
  );
}

/* ==================== Carte des pôles ==================== */

function PoleMap({ poles, w0 }: { poles: { re: number; im: number }[]; w0: number }) {
  const S = 260;
  const c = S / 2;
  const rMax = w0 * 1.25 || 1;
  const scale = (c - 18) / rMax;
  const X = (re: number) => c + re * scale;
  const Y = (im: number) => c - im * scale;

  return (
    <div className="plot-wrap">
      <svg viewBox={`0 0 ${S} ${S}`} width="100%" style={{ display: 'block', maxWidth: 300 }}>
        {/* cercle |p| = ω₀ */}
        <circle
          cx={c}
          cy={c}
          r={w0 * scale}
          fill="none"
          stroke="rgba(167,139,250,0.35)"
          strokeDasharray="4 4"
        />
        {/* axes */}
        <line x1={10} y1={c} x2={S - 10} y2={c} stroke="#2a3d5c" />
        <line x1={c} y1={10} x2={c} y2={S - 10} stroke="#2a3d5c" />
        <text x={S - 22} y={c - 6} fill="#8aa3c4" fontSize="10">
          Re
        </text>
        <text x={c + 5} y={16} fill="#8aa3c4" fontSize="10">
          Im
        </text>
        <text x={c + 4} y={c - w0 * scale - 4} fill="#a78bfa" fontSize="9.5">
          |p| = ω₀ = {w0.toFixed(1)}
        </text>
        {/* pôles */}
        {poles.map((p, i) => (
          <g key={i}>
            <line
              x1={X(p.re) - 5}
              y1={Y(p.im) - 5}
              x2={X(p.re) + 5}
              y2={Y(p.im) + 5}
              stroke="#f87171"
              strokeWidth={2.4}
            />
            <line
              x1={X(p.re) - 5}
              y1={Y(p.im) + 5}
              x2={X(p.re) + 5}
              y2={Y(p.im) - 5}
              stroke="#f87171"
              strokeWidth={2.4}
            />
          </g>
        ))}
      </svg>
    </div>
  );
}

/* ==================== utilitaires ==================== */

function niceTicks(a: number, b: number, count: number): number[] {
  const span = b - a;
  if (span <= 0) return [a];
  const step0 = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(step0)));
  const norm = step0 / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const out: number[] = [];
  for (let v = a; v <= b + step * 1e-9; v += step) out.push(Math.round(v / step) * step);
  return out.length ? out : [a];
}

function fmtTick(v: number): string {
  if (Math.abs(v) >= 100) return v.toFixed(0);
  if (Math.abs(v) >= 10) return v.toFixed(1).replace(/\.0$/, '');
  return v.toFixed(2).replace(/\.?0+$/, '');
}
