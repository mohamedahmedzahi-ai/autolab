'use client';

/**
 * AutoLab — Studio FTBO : onglets d'analyse
 * Bode (exact + asymptotique à la M. Chatti), Nyquist, Black (abaque),
 * Routh interactif, réponses temporelles (échelon / impulsion / rampe),
 * précision (classe 0/1/2).
 */
import { useMemo, useState } from 'react';
import { TF } from '@/lib/engine/tf';
import { freqResponse, bodeAsymptotic, unwrapDeg } from '@/lib/engine/freq';
import type { FreqPoint, Margins } from '@/lib/engine/freq';
import { blackAbaque } from '@/lib/engine/black';
import { routhTable, closedLoopDen, criticalK } from '@/lib/engine/routh';
import { simulateStep, impulseResponse, simulateRamp, metrics2nd } from '@/lib/engine/time';
import type { Point } from '@/lib/engine/time';
import { closedLoopStepAuto } from '@/lib/engine/loopsim';
import { erreurTable } from '@/lib/engine/errors';
import { fmtC } from '@/lib/engine/complex';
import Plot from '@/lib/components/Plot';
import type { Pt, PlotSeries, PlotMarker, PlotRefLine } from '@/lib/components/Plot';
import { fmt, numericPerf } from '@/lib/studio';

const ACCENT = '#38bdf8';
const AMBER = '#fbbf24';
const VIOLET = '#a78bfa';
const GREEN = '#34d399';
const RED = '#f87171';

/** Point de données le plus proche d'une pulsation. */
function nearest(freq: FreqPoint[], w: number): FreqPoint {
  let best = freq[0];
  let bd = Infinity;
  const lw = Math.log10(Math.max(w, 1e-12));
  for (const p of freq) {
    const d = Math.abs(Math.log10(Math.max(p.w, 1e-12)) - lw);
    if (d < bd) {
      bd = d;
      best = p;
    }
  }
  return best;
}

/** Phase dépliée à la pulsation w. */
function unwrapAt(freq: FreqPoint[], w: number): number {
  const ph = unwrapDeg(freq.map((p) => p.phaseDeg));
  const i = freq.indexOf(nearest(freq, w));
  return ph[i] ?? nearest(freq, w).phaseDeg;
}

export interface TabProps {
  G: TF;
  freq: FreqPoint[];
  marg: Margins;
  wMin: number;
  wMax: number;
}

/* ================================ BODE ================================ */

export function BodeTab({ G, freq, marg, wMin, wMax }: TabProps) {
  const [showAsym, setShowAsym] = useState(true);
  const [showExact, setShowExact] = useState(true);
  const [showCorners, setShowCorners] = useState(true);
  const [hoverW, setHoverW] = useState<number | null>(null);

  const asym = useMemo(() => bodeAsymptotic(G, wMin, wMax), [G, wMin, wMax]);
  const phases = useMemo(() => unwrapDeg(freq.map((p) => p.phaseDeg)), [freq]);

  // asymptotes densifiées (6 points / décade)
  const asymPts: Pt[] = useMemo(() => {
    const out: Pt[] = [];
    for (const seg of asym.segments) {
      if (seg.wEnd <= seg.wStart || seg.wStart <= 0) continue;
      const n = Math.max(1, Math.ceil(Math.log10(seg.wEnd / seg.wStart) * 6));
      for (let i = 0; i < n; i++) {
        const w = seg.wStart * Math.pow(seg.wEnd / seg.wStart, i / n);
        out.push({ x: w, y: seg.dBStart + seg.slope * Math.log10(w / seg.wStart) });
      }
    }
    return out;
  }, [asym]);

  const exactPts = useMemo(() => freq.map((p) => ({ x: p.w, y: p.modDB })), [freq]);
  const phasePts = useMemo(() => freq.map((p, i) => ({ x: p.w, y: phases[i] })), [freq, phases]);

  const dbs = freq.map((p) => p.modDB);
  let gMin = Math.floor((Math.min(...dbs) - 6) / 20) * 20;
  let gMax = Math.ceil((Math.max(...dbs) + 6) / 20) * 20;
  if (gMax - gMin < 40) gMax = gMin + 40;
  let pMin = Math.floor((Math.min(...phases, -180) - 12) / 45) * 45;
  let pMax = Math.ceil((Math.max(...phases, 0) + 12) / 45) * 45;
  if (pMax - pMin < 90) pMax = pMin + 90;

  const hover = hoverW !== null ? nearest(freq, hoverW) : null;
  const atGain = marg.wGain !== null ? nearest(freq, marg.wGain) : null;
  const atPhase = marg.wPhase !== null ? nearest(freq, marg.wPhase) : null;

  const gainSeries: PlotSeries[] = [
    ...(showExact ? [{ pts: exactPts, color: ACCENT, width: 2.2 }] : []),
    ...(showAsym ? [{ pts: asymPts, color: AMBER, width: 1.8, dash: '7 5' }] : []),
  ];
  const phaseSeries: PlotSeries[] = [{ pts: phasePts, color: ACCENT, width: 2.2 }];

  const gainRefs: PlotRefLine[] = [
    { axis: 'y', at: 0, color: 'rgba(138,163,196,0.6)', dash: '3 4', label: '0 dB' },
    ...(showCorners
      ? asym.corners.slice(0, 8).map((w) => ({
          axis: 'x' as const,
          at: w,
          color: 'rgba(251,191,36,0.30)',
          dash: '2 5',
        }))
      : []),
    ...(hoverW !== null
      ? [{ axis: 'x' as const, at: hoverW, color: 'rgba(167,139,250,0.8)', dash: '4 3' }]
      : []),
  ];
  const phaseRefs: PlotRefLine[] = [
    { axis: 'y', at: -180, color: AMBER, dash: '5 4', label: '−180°' },
    ...(marg.wGain !== null
      ? [{ axis: 'x' as const, at: marg.wGain, color: 'rgba(251,191,36,0.5)', dash: '4 4' }]
      : []),
    ...(hoverW !== null
      ? [{ axis: 'x' as const, at: hoverW, color: 'rgba(167,139,250,0.8)', dash: '4 3' }]
      : []),
  ];

  const gainMarkers: PlotMarker[] = [];
  if (atGain && marg.mPhiDeg !== null)
    gainMarkers.push({ x: atGain.w, y: 0, color: GREEN, label: `mφ = ${fmt(marg.mPhiDeg, 1)}°`, dy: -10 });
  if (atPhase && marg.mGDdB !== null)
    gainMarkers.push({
      x: atPhase.w,
      y: atPhase.modDB,
      color: GREEN,
      label: `mG = ${fmt(marg.mGDdB, 1)} dB`,
      dy: -10,
    });
  const phaseMarkers: PlotMarker[] = [];
  if (atGain && marg.mPhiDeg !== null)
    phaseMarkers.push({
      x: atGain.w,
      y: unwrapAt(freq, atGain.w),
      color: GREEN,
      label: `mφ = ${fmt(marg.mPhiDeg, 1)}°`,
      dy: -10,
    });
  if (atPhase && marg.mGDdB !== null)
    phaseMarkers.push({ x: atPhase.w, y: -180, color: GREEN, label: `mG = ${fmt(marg.mGDdB, 1)} dB`, dy: -10 });

  // résonance (brique 2ᵉ ordre du cours) — valeur exacte à ω_r :
  // |H(jω_r)| = K/(2m√(1−m²)) = K·Q  (K/2m est la valeur à ω₀, pas à ω_r)
  const c2 = G.canonical2();
  const res =
    c2 && c2.m < Math.SQRT1_2 - 1e-9
      ? {
          wr: c2.w0 * Math.sqrt(Math.max(0, 1 - 2 * c2.m * c2.m)),
          mod: c2.K / (2 * c2.m * Math.sqrt(Math.max(1e-12, 1 - c2.m * c2.m))),
        }
      : null;

  const mphiOK = marg.mPhiDeg === null || marg.mPhiDeg > 0;
  const mgOK = marg.mGDdB === null || marg.mGDdB > 0;
  const verdict =
    marg.mPhiDeg === null && marg.mGDdB === null
      ? { pill: 'muted', txt: 'Pas de croisement 0 dB ni −180°' }
      : !mphiOK || !mgOK
        ? { pill: 'bad', txt: 'Critère du revers violé → BF instable' }
        : { pill: 'good', txt: 'Critère du revers respecté → BF stable' };

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="preset-row" style={{ margin: 0 }}>
        <button className={`btn small ghost ${showExact ? 'active' : ''}`} onClick={() => setShowExact(!showExact)}>
          Courbe exacte
        </button>
        <button className={`btn small ghost ${showAsym ? 'active' : ''}`} onClick={() => setShowAsym(!showAsym)}>
          Asymptotes (briques)
        </button>
        <button
          className={`btn small ghost ${showCorners ? 'active' : ''}`}
          onClick={() => setShowCorners(!showCorners)}
        >
          Cassures 1/τ
        </button>
        {res && (
          <span className="pill warn">
            Résonance : ω_r = {fmt(res.wr, 2)} rad/s · |H(jω_r)| = K/(2m√(1−m²)) = {fmt(res.mod, 2)} (
            {fmt(20 * Math.log10(res.mod), 1)} dB)
          </span>
        )}
      </div>

      <div className="card" style={{ paddingBottom: 8 }}>
        <div className="plot-caption" style={{ paddingLeft: 2 }}>
          <span>Diagramme de gain (dB)</span>
          <span className="muted">
            ω ∈ [{fmt(wMin, 3)} ; {fmt(wMax, 2)}] rad/s
            {hover
              ? ` · ω = ${fmt(hover.w, 3)} rad/s · |G| = ${fmt(hover.modDB, 1)} dB`
              : ' · survolez les courbes'}
          </span>
        </div>
        <Plot
          width={720}
          height={230}
          xLog
          xMin={wMin}
          xMax={wMax}
          yMin={gMin}
          yMax={gMax}
          xLabel="ω (rad/s)"
          yLabel="|G| (dB)"
          series={gainSeries}
          refLines={gainRefs}
          markers={gainMarkers}
          onPointerData={(p) => setHoverW(p ? p.x : null)}
        />
        <div className="plot-caption">
          <span>
            <span className="legend-dot" style={{ background: ACCENT }} /> |G(jω)| exacte
          </span>
          <span>
            <span className="legend-dot" style={{ background: AMBER }} /> asymptotes (pentes des briques)
          </span>
          <span>
            <span className="legend-dot" style={{ background: GREEN }} /> marges
          </span>
        </div>
      </div>

      <div className="card" style={{ paddingBottom: 8 }}>
        <div className="plot-caption" style={{ paddingLeft: 2 }}>
          <span>Diagramme de phase (°)</span>
          <span className="muted">
            {hover ? `φ(${fmt(hover.w, 3)}) = ${fmt(hover.phaseDeg, 1)}°` : 'phase dépliée (sans sauts ±360°)'}
          </span>
        </div>
        <Plot
          width={720}
          height={230}
          xLog
          xMin={wMin}
          xMax={wMax}
          yMin={pMin}
          yMax={pMax}
          xLabel="ω (rad/s)"
          yLabel="φ (°)"
          series={phaseSeries}
          refLines={phaseRefs}
          markers={phaseMarkers}
          onPointerData={(p) => setHoverW(p ? p.x : null)}
        />
      </div>

      <div className="card">
        <h3>Marges de stabilité</h3>
        <table className="data">
          <tbody>
            <tr>
              <th>Marge de phase mφ</th>
              <td className="num">
                {marg.mPhiDeg === null ? '— (pas de croisement 0 dB)' : `${fmt(marg.mPhiDeg, 1)}°`}
                <span className="muted"> = 180° + φ(ω_0dB)</span>
              </td>
            </tr>
            <tr>
              <th>Pulsation ω (|G| = 0 dB)</th>
              <td className="num">{marg.wGain === null ? '—' : `${fmt(marg.wGain, 3)} rad/s`}</td>
            </tr>
            <tr>
              <th>Marge de gain mG</th>
              <td className="num">
                {marg.mGDdB === null ? '∞ (φ ne passe jamais à −180°)' : `${fmt(marg.mGDdB, 1)} dB`}
                <span className="muted"> = −20·log|G(jω_−180°)|</span>
              </td>
            </tr>
            <tr>
              <th>Pulsation ω (φ = −180°)</th>
              <td className="num">{marg.wPhase === null ? '—' : `${fmt(marg.wPhase, 3)} rad/s`}</td>
            </tr>
          </tbody>
        </table>
        <div style={{ marginTop: 10 }}>
          <span className={`pill ${verdict.pill}`}>{verdict.txt}</span>
        </div>
      </div>
    </div>
  );
}

/* =============================== NYQUIST =============================== */

export function NyquistTab({ G, freq, marg }: TabProps) {
  const [showMirror, setShowMirror] = useState(true);
  const [showCircle, setShowCircle] = useState(true);

  const pos = useMemo(() => freq.map((p) => ({ x: p.re, y: p.im })), [freq]);
  const mods = freq.map((p) => Math.hypot(p.re, p.im));
  // fenêtre bornée : au-delà de |G| ≈ 8, le lieu part au loin (classe ≥ 1) et écrase le cercle unité
  const R = Math.min(Math.max(...mods) * 1.05, 8);
  const vis = pos.filter((p) => Math.hypot(p.x, p.y) <= R);
  let xMin = Math.min(-1.35, ...vis.map((p) => p.x));
  let xMax = Math.max(0.55, ...vis.map((p) => p.x));
  let yA = Math.min(Math.max(1.25, ...vis.map((p) => Math.abs(p.y))) * 1.12, 4.6);
  const padx = 0.08 * (xMax - xMin);
  xMin -= padx;
  xMax += padx;

  const circle: Pt[] = useMemo(() => {
    const out: Pt[] = [];
    for (let i = 0; i <= 90; i++) {
      const t = (2 * Math.PI * i) / 90;
      out.push({ x: Math.cos(t), y: Math.sin(t) });
    }
    return out;
  }, []);

  const atGain = marg.wGain !== null ? nearest(freq, marg.wGain) : null;
  const atPhase = marg.wPhase !== null ? nearest(freq, marg.wPhase) : null;

  const series: PlotSeries[] = [
    ...(showCircle ? [{ pts: circle, color: 'rgba(138,163,196,0.45)', width: 1, dash: '4 5' }] : []),
    ...(showMirror
      ? [{ pts: pos.map((p) => ({ x: p.x, y: -p.y })), color: VIOLET, width: 1.4, dash: '6 5', opacity: 0.75 }]
      : []),
    { pts: pos, color: ACCENT, width: 2.4 },
  ];

  const markers: PlotMarker[] = [
    { x: -1, y: 0, color: RED, shape: 'cross', r: 5, label: '−1 (point critique)', dx: 8, dy: 14 },
  ];
  if (atGain) markers.push({ x: atGain.re, y: atGain.im, color: AMBER, label: '|G| = 1', dx: 8, dy: -8 });
  if (atPhase && marg.mGDdB !== null)
    markers.push({
      x: atPhase.re,
      y: atPhase.im,
      color: GREEN,
      label: `mG = ${fmt(marg.mGDdB, 1)} dB`,
      dx: 8,
      dy: 16,
    });

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="preset-row" style={{ margin: 0 }}>
        <button className={`btn small ghost ${showMirror ? 'active' : ''}`} onClick={() => setShowMirror(!showMirror)}>
          Miroir ω &lt; 0
        </button>
        <button className={`btn small ghost ${showCircle ? 'active' : ''}`} onClick={() => setShowCircle(!showCircle)}>
          Cercle unité
        </button>
        {G.delay > 0 && (
          <span className="pill warn">
            Retard Tr = {fmt(G.delay, 2)} s : le lieu spiralise vers l&rsquo;origine (phase sans limite)
          </span>
        )}
      </div>
      <div className="card" style={{ paddingBottom: 8 }}>
        <div className="plot-caption" style={{ paddingLeft: 2 }}>
          <span>Lieu de Nyquist — G(jω)</span>
          <span className="muted">
            ω croissant de {fmt(freq[0].w, 3)} à {fmt(freq[freq.length - 1].w, 1)} rad/s
          </span>
        </div>
        <Plot
          width={560}
          height={520}
          keepAspect
          xMin={xMin}
          xMax={xMax}
          yMin={-yA}
          yMax={yA}
          xLabel="Re(G)"
          yLabel="Im(G)"
          series={series}
          markers={markers}
        />
        <div className="plot-caption">
          <span>
            <span className="legend-dot" style={{ background: ACCENT }} /> ω &gt; 0 (sens de parcours)
          </span>
          <span>
            <span className="legend-dot" style={{ background: VIOLET }} /> miroir ω &lt; 0
          </span>
          <span>
            <span className="legend-dot" style={{ background: RED }} /> point critique
          </span>
        </div>
      </div>
      <div className="card">
        <h3>Critère du revers</h3>
        <p className="muted" style={{ margin: '4px 0 0' }}>
          En parcourant le lieu dans le sens des ω croissants, le point critique (−1 ; 0) doit rester{' '}
          <strong>à gauche</strong> du lieu : la boucle fermée est alors stable. La marge de gain se lit sur l&rsquo;axe
          réel : mG = distance (en dB) entre le point −1 et le croisement du lieu avec l&rsquo;axe réel.
        </p>
      </div>
    </div>
  );
}

/* ================================ BLACK ================================ */

export function BlackTab({ G, freq, marg }: TabProps) {
  const ph = useMemo(
    () => unwrapDeg(freq.map((p) => p.phaseDeg)).map((v) => (v > 0 ? v - 360 : v)),
    [freq],
  );
  const curve = useMemo(
    () => freq.map((p, i) => ({ x: ph[i], y: p.modDB })).filter((p) => p.x >= -360 && p.x <= 0),
    [freq, ph],
  );

  const dbs = curve.map((p) => p.y);
  let gMin = Math.max(-100, Math.floor((Math.min(...dbs) - 10) / 10) * 10);
  let gMax = Math.min(80, Math.ceil((Math.max(...dbs) + 10) / 10) * 10);
  if (gMax - gMin < 60) gMax = gMin + 60;

  const aba = useMemo(() => blackAbaque({ gainMin: gMin, gainMax: gMax }), [gMin, gMax]);

  const series: PlotSeries[] = [];
  const markers: PlotMarker[] = [];
  /** point de la polyligne le plus éloigné du point critique (−180° ; 0 dB). */
  const labelPoint = (piece: { phaseDeg: number; gainDB: number }[]) => {
    let best = piece[0];
    let bd = -1;
    for (const p of piece) {
      const d = Math.max(Math.abs(p.phaseDeg + 180) / 180, Math.abs(p.gainDB) / 12);
      if (d > bd) {
        bd = d;
        best = p;
      }
    }
    return best;
  };
  for (const c of aba.isoModule) {
    for (const piece of c.pieces) {
      series.push({
        pts: piece.map((p) => ({ x: p.phaseDeg, y: p.gainDB })),
        color: 'rgba(52,211,153,0.45)',
        width: 1,
      });
      if (piece.length > 5) {
        const q = labelPoint(piece);
        markers.push({ x: q.phaseDeg, y: q.gainDB, color: GREEN, label: c.label, r: 1.2, dx: 4, dy: -3 });
      }
    }
  }
  for (const c of aba.isoPhase) {
    for (const piece of c.pieces) {
      series.push({
        pts: piece.map((p) => ({ x: p.phaseDeg, y: p.gainDB })),
        color: 'rgba(167,139,250,0.4)',
        width: 1,
      });
      if (piece.length > 5) {
        const q = labelPoint(piece);
        markers.push({ x: q.phaseDeg, y: q.gainDB, color: VIOLET, label: c.label, r: 1.2, dx: 4, dy: -3 });
      }
    }
  }
  series.push({ pts: curve, color: ACCENT, width: 2.4 });

  const atGain = marg.wGain !== null ? nearest(freq, marg.wGain) : null;
  const atPhase = marg.wPhase !== null ? nearest(freq, marg.wPhase) : null;
  markers.push({ x: -180, y: 0, color: RED, shape: 'cross', r: 5, label: '−180° / 0 dB', dx: 8, dy: 12 });
  if (atGain && marg.mPhiDeg !== null)
    markers.push({ x: unwrapAt(freq, atGain.w), y: atGain.modDB, color: GREEN, label: `mφ = ${fmt(marg.mPhiDeg, 1)}°`, dx: 7, dy: -8 });
  if (atPhase && marg.mGDdB !== null)
    markers.push({ x: -180, y: atPhase.modDB, color: GREEN, label: `mG = ${fmt(marg.mGDdB, 1)} dB`, dx: 7, dy: 14 });

  const xTicks: number[] = [];
  for (let v = -360; v <= 0; v += 45) xTicks.push(v);

  return (
    <div className="card" style={{ paddingBottom: 8 }}>
      <div className="plot-caption" style={{ paddingLeft: 2 }}>
        <span>Lieu de Black — abaque de Black-Nichols</span>
        <span className="muted">T = G/(1+G) se lit directement sur l&rsquo;abaque</span>
      </div>
      <Plot
        width={720}
        height={480}
        xMin={-360}
        xMax={0}
        yMin={gMin}
        yMax={gMax}
        xLabel="φ(G) (°)"
        yLabel="|G| (dB)"
        series={series}
        markers={markers}
        xTicksValues={xTicks}
      />
      <div className="plot-caption">
        <span>
          <span className="legend-dot" style={{ background: ACCENT }} /> G(jω)
        </span>
        <span>
          <span className="legend-dot" style={{ background: GREEN }} /> iso-modules |T| (dB)
        </span>
        <span>
          <span className="legend-dot" style={{ background: VIOLET }} /> iso-phases arg T (°)
        </span>
        <span>
          <span className="legend-dot" style={{ background: RED }} /> point critique
        </span>
      </div>
    </div>
  );
}

/* ================================ ROUTH ================================ */

export function RouthTab({
  G,
  kValue,
  onK,
  kLabel,
}: {
  G: TF;
  /** Mode contrôlé : K du système (ex. gain A de l'antenne). */
  kValue?: number;
  onK?: (k: number) => void;
  kLabel?: string;
}) {
  const kcrit = useMemo(() => criticalK(G), [G]);
  const kMax =
    kcrit !== null && isFinite(kcrit)
      ? Math.max(kcrit * 1.6, kValue !== undefined ? kValue * 1.15 : 0, 1.6)
      : Math.max(kValue !== undefined ? kValue * 1.15 : 0, 20);
  const [Klocal, setK] = useState(Math.min(1, kMax / 2));
  const controlled = kValue !== undefined && onK !== undefined;
  const K = controlled ? Math.min(kValue, kMax) : Klocal;
  const setKCmd = (v: number) => (controlled ? onK(Math.max(0, v)) : setK(Math.max(0, v)));

  const D = useMemo(() => {
    const d = closedLoopDen(G, K);
    const lc = d[d.length - 1];
    return d.map((c) => c / lc);
  }, [G, K]);
  const rt = useMemo(() => routhTable(D), [D]);

  const maxCols = Math.max(...rt.rows.map((r) => r.coeffs.length), 1);

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {G.delay > 0 && (
        <div className="card" style={{ borderColor: 'rgba(251,191,36,0.4)' }}>
          <span className="pill warn">Routh inapplicable</span>
          <p className="muted" style={{ margin: '8px 0 0' }}>
            G(p) contient un retard e^(−Tr·p) : D(p) = 1 + K·G(p) n&rsquo;est plus un polynôme. L&rsquo;étude passe par
            le lieu de Nyquist (le retard fait chuter la phase sans limite).
          </p>
        </div>
      )}
      <div className="card">
        <h3>Étude de D(p) = 1 + K·G(p)</h3>
        <div className="formula" style={{ marginTop: 8 }}>
          D(p) = {polyDesc(D)}
        </div>
        <div className="slider-group">
          <div className="slider-head">
            <span className="slider-label">{kLabel ? `${kLabel} — gain de boucle` : 'K — gain de boucle'}</span>
            <span className="slider-value">{fmt(K, 3)}</span>
          </div>
          <input
            type="range"
            min={0}
            max={kMax}
            step={kMax / 600}
            value={Math.min(K, kMax)}
            onChange={(e) => setKCmd(+e.target.value)}
          />
        </div>
        {controlled && (
          <p className="muted" style={{ margin: '6px 0 0', fontSize: 12.5 }}>
            Le curseur pilote directement le paramètre {kLabel} du système (panneau de gauche) — D(p) et le tableau
            se recalculent en direct.
          </p>
        )}
        <div className="preset-row">
          {kcrit === null ? (
            <span className="pill bad">Aucun K &gt; 0 stable trouvé</span>
          ) : isFinite(kcrit) ? (
            <>
              <span className="pill warn">K critique = {fmt(kcrit, 3)}</span>
              <button className="btn small ghost" onClick={() => setKCmd(Math.max(0, kcrit * 0.999))}>
                K ≈ K_crit
              </button>
              <button className="btn small ghost" onClick={() => setKCmd(Math.max(0, kcrit * 0.5))}>
                K = K_crit/2
              </button>
            </>
          ) : (
            <span className="pill good">Stable pour tout K &gt; 0 (K critique = ∞)</span>
          )}
        </div>
      </div>

      {rt.rows.length > 0 && (
        <div className="card">
          <h3>Tableau de Routh</h3>
          <table className="data">
            <tbody>
              {rt.rows.map((row, i) => (
                <tr key={i} style={{ background: row.note ? 'rgba(251,191,36,0.05)' : undefined }}>
                  <th style={{ whiteSpace: 'nowrap' }}>{row.label}</th>
                  {Array.from({ length: maxCols }).map((_, j) => {
                    const v = row.coeffs[j];
                    if (v === undefined) return <td key={j} />;
                    const abs = Math.abs(v);
                    const txt = abs < 1e-5 ? 'ε' : abs >= 1e4 ? v.toExponential(1) : fmt(v, 3);
                    const color =
                      j !== 0
                        ? 'var(--text)'
                        : abs < 1e-5
                          ? 'var(--amber)'
                          : v > 0
                            ? 'var(--good)'
                            : 'var(--bad)';
                    return (
                      <td
                        key={j}
                        className="num"
                        style={{ color, background: row.note ? 'rgba(251,191,36,0.07)' : undefined }}
                      >
                        {txt}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ marginTop: 10, marginBottom: 0 }}>
            {rt.message}
          </p>
          <div style={{ marginTop: 10 }}>
            {rt.stable ? (
              <span className="pill good">Stable en boucle fermée (K = {fmt(K, 3)})</span>
            ) : rt.special === 'zero-row' && rt.signChanges === 0 ? (
              <span className="pill warn">Limite de stabilité — oscillateur</span>
            ) : (
              <span className="pill bad">Instable en boucle fermée (K = {fmt(K, 3)})</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function polyDesc(a: number[]): string {
  const n = a.length - 1;
  const parts: string[] = [];
  for (let i = n; i >= 0; i--) {
    const c = a[i];
    if (Math.abs(c) < 1e-12) continue;
    const cs = Math.abs(c) >= 1e4 ? Math.abs(c).toExponential(1) : fmt(Math.abs(c), 3);
    const sign = c < 0 ? '− ' : parts.length ? '+ ' : '';
    const pow = i === 0 ? '' : i === 1 ? 'p' : `p^${i}`;
    parts.push(`${sign}${cs}${pow ? (Math.abs(Math.abs(c) - 1) < 1e-12 ? pow : '·' + pow) : ''}`);
  }
  return parts.join(' ') || '0';
}

/* ============================== TEMPOREL ============================== */

type Signal = 'echelon' | 'impulsion' | 'rampe';

export function TemporelTab({ G }: { G: TF }) {
  const [signal, setSignal] = useState<Signal>('echelon');
  // FTBF EXACTE retard compris (F5) : quand G porte un retard, T = G/(1+G)
  // n'est pas rationnelle — on simule la vraie boucle (DDE : le retard est
  // DANS la boucle), pas le ratio polynomial + retard de sortie.
  const simBF = useMemo(() => (G.delay > 0 ? closedLoopStepAuto(G, 1, 1600) : null), [G]);
  const T = useMemo(() => G.feedback(), [G]);
  const poles = useMemo(() => T.poles, [T]);
  const stable = simBF ? simBF.stable : poles.every((p) => p.re < 1e-9);
  const maxRe = Math.max(...poles.map((p) => p.re), 0);
  const taus = poles.filter((p) => p.re < -1e-9).map((p) => 1 / Math.abs(p.re));
  const tauDom = taus.length ? Math.max(...taus) : 1;
  const tMax = useMemo(() => {
    if (simBF) return simBF.tMax;
    if (maxRe > 1e-9) return Math.min(Math.max(3 / maxRe, 1), 20);
    return Math.min(Math.max(5 * tauDom, 2), 80);
  }, [simBF, maxRe, tauDom]);

  const pts: Point[] = useMemo(() => {
    if (simBF) {
      // boucle exacte : l'impulsion est la dérivée de l'indicielle, la rampe
      // son intégrale (système LTI) — mêmes points, zéro coût supplémentaire.
      if (signal === 'echelon') return simBF.pts;
      if (signal === 'impulsion') {
        const s = simBF.pts;
        const h: Point[] = [];
        for (let i = 0; i < s.length; i++) {
          const a = s[Math.max(0, i - 1)];
          const b = s[Math.min(s.length - 1, i + 1)];
          h.push({ t: s[i].t, y: (b.y - a.y) / Math.max(1e-12, b.t - a.t) });
        }
        return h;
      }
      const s = simBF.pts;
      const r: Point[] = [{ t: 0, y: 0 }];
      for (let i = 1; i < s.length; i++)
        r.push({
          t: s[i].t,
          y: r[i - 1].y + ((s[i].t - s[i - 1].t) * (s[i].y + s[i - 1].y)) / 2,
        });
      return r;
    }
    return signal === 'echelon'
      ? simulateStep(T, tMax, 1600)
      : signal === 'impulsion'
        ? impulseResponse(T, tMax, 2000)
        : simulateRamp(T, tMax, 2400);
  }, [simBF, T, tMax, signal]);
  const perf = useMemo(() => numericPerf(pts), [pts]);
  const c2 = T.canonical2();
  const met = c2 && signal === 'echelon' ? metrics2nd(c2.K, c2.m, c2.w0) : null;

  const refSeries: PlotSeries[] = [];
  if (signal === 'echelon')
    refSeries.push({ pts: [{ x: 0, y: 1 }, { x: tMax, y: 1 }], color: AMBER, width: 1.6, dash: '6 4' });
  if (signal === 'rampe')
    refSeries.push({ pts: [{ x: 0, y: 0 }, { x: tMax, y: tMax }], color: AMBER, width: 1.6, dash: '6 4' });

  const vals = pts
    .map((p) => p.y)
    .concat(signal === 'echelon' ? [1] : signal === 'rampe' ? [tMax] : []);
  let yMin = Math.min(0, ...vals);
  let yMax = Math.max(...vals, 0.1);
  const pad = 0.08 * (yMax - yMin) || 0.1;
  yMin -= pad;
  yMax += pad;

  const labels: Record<Signal, string> = {
    echelon: 'Réponse indicielle s(t) — entrée échelon E₀ = 1',
    impulsion: 'Réponse impulsionnelle h(t) — entrée Dirac (aire = 1)',
    rampe: 'Réponse à une rampe s(t) — entrée E₀·t (pente 1)',
  };

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      {G.delay > 0 && (
        <div className="card" style={{ borderColor: 'rgba(251,191,36,0.4)' }}>
          <span className="pill warn">Retard Tr = {fmt(G.delay, 2)} s simulé</span>
          <p className="muted" style={{ margin: '8px 0 0' }}>
            La boucle fermée est simulée <strong>exactement</strong> avec le retard <strong>dans la boucle</strong>
            (équation à retard : la mesure revient au comparateur avec Tr secondes de retard). La sortie reste
            plate pendant Tr = {fmt(G.delay, 2)} s (temps de vol du transport), puis suit la dynamique
            <em> réelle</em> de la boucle : oscillations, et divergence dès que le gain dépasse k
            <sub>crit</sub> — exactement ce que fait une soufflerie. L&rsquo;étude harmonique, elle, tient
            compte de e^(−Tr·p) à toute pulsation (Nyquist, marges).
          </p>
        </div>
      )}
      <div className="preset-row" style={{ margin: 0 }}>
        <button className={`btn small ghost ${signal === 'echelon' ? 'active' : ''}`} onClick={() => setSignal('echelon')}>
          Échelon
        </button>
        <button
          className={`btn small ghost ${signal === 'impulsion' ? 'active' : ''}`}
          onClick={() => setSignal('impulsion')}
        >
          Impulsion
        </button>
        <button className={`btn small ghost ${signal === 'rampe' ? 'active' : ''}`} onClick={() => setSignal('rampe')}>
          Rampe
        </button>
        {stable ? <span className="pill good">BF stable</span> : <span className="pill bad">BF instable — divergence</span>}
      </div>

      <div className="card" style={{ paddingBottom: 8 }}>
        <div className="plot-caption" style={{ paddingLeft: 2 }}>
          <span>{labels[signal]}</span>
          <span className="muted">t ∈ [0 ; {fmt(tMax, 2)}] s (RK4)</span>
        </div>
        <Plot
          width={720}
          height={300}
          xMin={0}
          xMax={tMax}
          yMin={yMin}
          yMax={yMax}
          xLabel="t (s)"
          series={[...refSeries, { pts: pts.map((p) => ({ x: p.t, y: p.y })), color: ACCENT, width: 2.2 }]}
        />
        <div className="plot-caption">
          <span>
            <span className="legend-dot" style={{ background: ACCENT }} /> sortie s(t)
          </span>
          {signal !== 'impulsion' && (
            <span>
              <span className="legend-dot" style={{ background: AMBER }} /> entrée{' '}
              {signal === 'echelon' ? 'échelon' : 'rampe'}
            </span>
          )}
        </div>
      </div>

      <div className="card">
        <div className="formula" style={{ marginTop: 0 }}>
          FTBF : T(p) = G/(1+G) = {T.toString()}
        </div>
        <p className="muted" style={{ margin: '8px 0 0' }}>
          Pôles de T : {poles.map((p) => fmtC(p, 3)).join('  ;  ')}
          {G.delay > 0 && (
            <> — pôles de la partie polynomiale seulement : le retard e^(−Tr·p) ajoute une infinité
            de pôles ; la stabilité se lit sur Nyquist/les marges, et la simulation ci-dessus est exacte.</>
          )}
          {T.num.length === T.den.length && signal === 'impulsion' && (
            <> — FT bipropre : la réponse contient un Dirac en t = 0 (le pic numérique le représente).</>
          )}
        </p>
        <table className="data" style={{ marginTop: 10 }}>
          <tbody>
            {signal === 'echelon' && (
              <>
                {met && met.regime === 'pseudo' && (
                  <>
                    <tr>
                      <th>Régime</th>
                      <td className="num">
                        Pseudo-périodique — D% = 100·e^(−πm/√(1−m²)) = {fmt(met.Dpct ?? 0, 1)} %
                      </td>
                    </tr>
                    <tr>
                      <th>t₁ / Tp</th>
                      <td className="num">
                        {fmt(met.t1 ?? 0, 3)} s / {fmt(met.Tp ?? 0, 3)} s
                      </td>
                    </tr>
                  </>
                )}
                <tr>
                  <th>Temps de réponse t_r (5 %)</th>
                  <td className="num">
                    {fmt(perf.tr5 ?? 0, 3)} s
                    {met && met.tr5Approx !== null && (
                      <span className="muted"> ≈ 3/(m·ω₀) = {fmt(met.tr5Approx, 3)} s</span>
                    )}
                  </td>
                </tr>
                <tr>
                  <th>Valeur finale s(∞)</th>
                  <td className="num">
                    {fmt(perf.yFinal, 4)}
                    {isFinite(T.dcGain) && <span className="muted"> (gain statique : {fmt(T.dcGain, 4)})</span>}
                  </td>
                </tr>
                {perf.Dpct !== null && (
                  <tr>
                    <th>Dépassement numérique</th>
                    <td className="num">{fmt(perf.Dpct, 1)} %</td>
                  </tr>
                )}
              </>
            )}
            {signal === 'impulsion' && (
              <>
                <tr>
                  <th>Aire sous la courbe ∫h·dt</th>
                  <td className="num">
                    {fmt(perf.area, 4)}
                    {isFinite(T.dcGain) && <span className="muted"> (gain statique de T : {fmt(T.dcGain, 4)})</span>}
                  </td>
                </tr>
                <tr>
                  <th>Premier pic</th>
                  <td className="num">
                    {fmt(Math.max(...pts.map((p) => p.y)), 3)} à t = {fmt(perf.tPeak ?? 0, 3)} s
                  </td>
                </tr>
              </>
            )}
            {signal === 'rampe' && (
              <tr>
                <th>Écart à la rampe e(t) = t − s(t)</th>
                <td className="num">
                  à t = {fmt(tMax, 1)} s : {fmt(tMax - perf.yFinal, 4)}
                  {G.classe === 0 && <span className="muted"> — théorique : εv = ∞ (classe 0, écart croissant)</span>}
                  {G.classe === 1 && (
                    <span className="muted"> (théorique : εv = 1/Kv = {fmt(1 / kvOf(G), 4)})</span>
                  )}
                  {G.classe === 2 && <span className="muted"> (théorique : εv = 0 — classe 2)</span>}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Kv = lim p·G(p) pour une classe 1. */
function kvOf(g: TF): number {
  const strip = g.den.slice(1);
  if (!strip.length) return NaN;
  return g.num[0] / strip[0];
}

/* ============================== PRÉCISION ============================== */

export function PrecisionTab({ G }: { G: TF }) {
  const alpha = G.classe;
  const strip = G.den.slice(alpha);
  const K = alpha === 0 ? G.dcGain : G.num[0] / (strip[0] ?? NaN);
  const err = erreurTable(alpha, isFinite(K) ? K : 1);
  const kLabel = ['Kp = G(0)', 'Kv = lim p·G(p)', 'Ka = lim p²·G(p)'];
  const sym = [
    ['1/(1+Kp)', '∞', '∞'],
    ['0', '1/Kv', '∞'],
    ['0', '0', '1/Ka'],
  ];

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="card">
        <h3>FTBO — classe et gain statique</h3>
        <div className="preset-row" style={{ marginTop: 8 }}>
          <span className="pill accent">Classe {alpha}</span>
          <span className="pill">{G.delay > 0 ? `retard Tr = ${fmt(G.delay, 2)} s` : 'sans retard'}</span>
          <span className="pill">
            {kLabel[alpha]} = {isFinite(K) ? fmt(K, 4) : '—'}
          </span>
        </div>
        <p className="muted" style={{ margin: '8px 0 0' }}>
          G(p) = {G.toString()} — classe α = {alpha} (α intégrations en chaîne directe). Le tableau du cours donne
          l&rsquo;erreur statique de la boucle fermée (retour unitaire) selon la classe et l&rsquo;entrée.
        </p>
      </div>
      <div className="card">
        <h3>Tableau des erreurs statiques (cours)</h3>
        <table className="data">
          <thead>
            <tr>
              <th>Classe</th>
              <th>Position εp (échelon)</th>
              <th>Vitesse εv (rampe)</th>
              <th>Accélération εa (parabole)</th>
            </tr>
          </thead>
          <tbody>
            {([0, 1, 2] as const).map((cl) => {
              const cur = cl === alpha;
              const row = erreurTable(cl, isFinite(K) ? K : 1);
              const f = (v: number | null) => (v === null ? '∞' : fmt(v, 4));
              return (
                <tr key={cl} style={{ background: cur ? 'var(--accent-soft)' : undefined }}>
                  <td className="num">
                    {cl}
                    {cur ? ' ← FTBO courante' : ''}
                  </td>
                  <td className="num">{cur ? f(row.ep) : sym[cl][0]}</td>
                  <td className="num">{cur ? f(row.ev) : sym[cl][1]}</td>
                  <td className="num">{cur ? f(row.ea) : sym[cl][2]}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="muted" style={{ margin: '10px 0 0' }}>
          Ligne courante calculée avec {kLabel[alpha]} = {isFinite(K) ? fmt(K, 4) : '—'}. Pour annuler l&rsquo;erreur de
          vitesse εv il faut au moins une intégration (classe ≥ 1) ; pour εa, deux (classe 2) — c&rsquo;est le rôle du
          correcteur I (PI, PID). Erreur de position courante : εp = {err.ep === null ? '∞' : fmt(err.ep, 4)}.
        </p>
      </div>
    </div>
  );
}
