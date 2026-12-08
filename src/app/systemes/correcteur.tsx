'use client';

/**
 * AutoLab — Onglet « Correcteur » (ÉTAPE 5)
 * Les structures du cours de Pr. Chatti (P, I, PI, PD, PID parallèle/série/mixte,
 * avance/retard de phase), les synthèses (mφ imposée, D% imposée, compensation
 * Ti = τ, placement de pôles du cahier) et la comparaison avant/après.
 * Le correcteur choisi s'applique à TOUS les onglets : la page travaille sur
 * la FTBO corrigée C(p)·G(p).
 */
import { useMemo, useState } from 'react';
import { TF } from '@/lib/engine/tf';
import { simulateStep } from '@/lib/engine/time';
import { freqResponse, margins } from '@/lib/engine/freq';
import { autoRange, numericPerf } from '@/lib/studio';
import Plot from '@/lib/components/Plot';
import type { Pt, PlotSeries } from '@/lib/components/Plot';
import {
  buildCorrecteur,
  eligiblePI,
  eligiblePD,
  correcteurFormule,
  correcteurLabel,
  dominantPoleTau,
  syntheseMphi,
  mFromDpct,
  gainPourAmortissement,
  placementPI,
  placementPD,
  avancePhimax,
  avanceWmax,
} from '@/lib/engine/correcteur';
import type { CorrecteurState, CorrStructure, PidForm } from '@/lib/engine/correcteur';

const ACCENT = '#38bdf8';
const AMBER = '#fbbf24';
const GREEN = '#34d399';

const STRUCTURES: { id: CorrStructure; label: string }[] = [
  { id: 'aucun', label: 'Aucun' },
  { id: 'P', label: 'P' },
  { id: 'I', label: 'I' },
  { id: 'PI', label: 'PI' },
  { id: 'PD', label: 'PD' },
  { id: 'PID', label: 'PID' },
  { id: 'avance', label: 'Avance φ' },
  { id: 'retard', label: 'Retard φ' },
];

const PID_FORMS: { id: PidForm; label: string; formule: string }[] = [
  { id: 'mixte', label: 'mixte', formule: 'Gr·(1 + 1/(Ti·p) + Td·p)' },
  { id: 'serie', label: 'série', formule: 'Gr·(1 + 1/(Ti·p))·(1 + Td·p)' },
  { id: 'parallele', label: 'parallèle', formule: 'Gr + 1/(Ti·p) + Td·p' },
];

function fmtFr(x: number, d = 2): string {
  if (!isFinite(x)) return '∞';
  if (Object.is(x, -0)) x = 0;
  const s = Math.abs(x) >= 1000 || (Math.abs(x) < 0.001 && x !== 0)
    ? x.toExponential(2)
    : x.toFixed(d);
  return s.replace('.', ',').replace(/0+$/, '').replace(/,$/, '').replace(/e([+-])(\d)/, '·10^$1$2');
}

/* ---------- petits contrôles ---------- */

function LogSlider(props: {
  label: string;
  unit?: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
  hint?: string;
}) {
  const { label, unit, value, min, max, onChange, hint } = props;
  const v = Math.min(Math.max(value, min), max);
  const toPos = (x: number) => Math.log(x / min) / Math.log(max / min);
  const toVal = (pos: number) => min * Math.pow(max / min, pos);
  return (
    <div className="slider-group" style={{ marginTop: 10 }}>
      <div className="slider-head">
        <span className="slider-label">{label}</span>
        <span className="slider-value">
          {fmtFr(v, 3)} {unit ?? ''}
        </span>
      </div>
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={toPos(v)}
        onChange={(e) => onChange(toVal(+e.target.value))}
      />
      {hint && (
        <p className="muted" style={{ margin: '3px 0 0', fontSize: 11.5 }}>
          {hint}
        </p>
      )}
    </div>
  );
}

function LinSlider(props: {
  label: string;
  unit?: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  hint?: string;
}) {
  const { label, unit, value, min, max, step, onChange, hint } = props;
  return (
    <div className="slider-group" style={{ marginTop: 10 }}>
      <div className="slider-head">
        <span className="slider-label">{label}</span>
        <span className="slider-value">
          {fmtFr(value, 3)} {unit ?? ''}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(Math.max(value, min), max)}
        onChange={(e) => onChange(+e.target.value)}
      />
      {hint && (
        <p className="muted" style={{ margin: '3px 0 0', fontSize: 11.5 }}>
          {hint}
        </p>
      )}
    </div>
  );
}

function NumInput(props: { value: number; onChange: (v: number) => void; step?: number; width?: number }) {
  return (
    <input
      type="number"
      value={String(props.value).replace('.', ',')}
      step={props.step ?? 0.05}
      style={{
        width: props.width ?? 64,
        background: 'rgba(148,163,184,0.08)',
        border: '1px solid rgba(148,163,184,0.3)',
        borderRadius: 6,
        color: 'inherit',
        fontFamily: 'var(--font-mono, monospace)',
        fontSize: 12.5,
        padding: '3px 6px',
      }}
      onChange={(e) => {
        const v = parseFloat(e.target.value.replace(',', '.'));
        if (isFinite(v)) props.onChange(v);
      }}
    />
  );
}

/* ---------- métriques d'une FTBF ---------- */

interface StepMetrics {
  stable: boolean;
  yFinal: number;
  Dpct: number | null;
  tr5: number | null;
}

function stepMetrics(T: TF): { m: StepMetrics; pts: { t: number; y: number }[]; tMax: number } {
  const poles = T.poles;
  const stable = poles.every((p) => p.re < 1e-9);
  const taus = poles.filter((p) => p.re < -1e-9).map((p) => 1 / Math.abs(p.re));
  const tauDom = taus.length ? Math.max(...taus) : 1;
  const tMax = !stable
    ? Math.min(Math.max(3 / Math.max(Math.max(...poles.map((p) => p.re)), 1e-3), 0.6), 15)
    : Math.min(Math.max(5 * tauDom, 1), 300);
  const pts = simulateStep(T, tMax, 1400, 1);
  const perf = numericPerf(pts);
  return {
    m: { stable, yFinal: perf.yFinal, Dpct: perf.Dpct, tr5: perf.tr5 },
    pts,
    tMax,
  };
}

function epsPasEchelon(T: TF, stable: boolean): string {
  if (!stable) return '— (diverge)';
  if (T.classe >= 1) return '0 (classe ≥ 1)';
  const dcg = T.dcGain;
  if (!isFinite(dcg)) return '—';
  return fmtFr(Math.abs(1 - dcg), 3); // εₚ = 1 − T(0) = 1/(1+K) pour un retour unitaire
}

/* ================================ Onglet ================================ */

export function CorrecteurTab({
  G,
  corr,
  setCorr,
}: {
  G: TF;
  corr: CorrecteurState;
  setCorr: (c: CorrecteurState) => void;
}) {
  const [mphiCible, setMphiCible] = useState(45);
  const [dpctCible, setDpctCible] = useState(20);
  const [mCible, setMCible] = useState(0.7);
  const [w0Cible, setW0Cible] = useState(5);
  const [synthMsg, setSynthMsg] = useState<string | null>(null);

  const C = useMemo(() => buildCorrecteur(corr), [corr]);
  const Gc = useMemo(() => (C ? C.series(G) : G), [C, G]);

  const dom = useMemo(() => dominantPoleTau(G), [G]);
  const structPI = useMemo(() => eligiblePI(G), [G]);
  const structPD = useMemo(() => eligiblePD(G), [G]);

  // avant / après
  const av = useMemo(() => stepMetrics(G.feedback()), [G]);
  const ap = useMemo(() => (C ? stepMetrics(Gc.feedback()) : av), [C, Gc, av]);
  const mAv = useMemo(() => {
    const [a, b] = autoRange(G);
    return margins(G, a / 1.5, b * 1.5, 6000);
  }, [G]);
  const mAp = useMemo(() => {
    if (!C) return mAv;
    const [a, b] = autoRange(Gc);
    return margins(Gc, a / 1.5, b * 1.5, 6000);
  }, [C, Gc, mAv]);

  const tMaxPlot = Math.max(av.tMax, ap.tMax);
  const series: PlotSeries[] = [
    { pts: av.pts.map((p): Pt => ({ x: p.t, y: Math.max(-2.5, Math.min(2.5, p.y)) })), color: AMBER, width: 1.8, dash: '7 5' },
    ...(C
      ? [{ pts: ap.pts.map((p): Pt => ({ x: p.t, y: Math.max(-2.5, Math.min(2.5, p.y)) })), color: ACCENT, width: 2.4 }]
      : []),
    { pts: [{ x: 0, y: 1 }, { x: tMaxPlot, y: 1 }], color: 'rgba(148,163,184,0.55)', width: 1.2, dash: '3 4' },
  ];
  const ys = series.flatMap((s) => s.pts.map((p) => p.y)).concat([1, 0]);
  const pad = 0.14 * (Math.max(...ys) - Math.min(...ys) || 1);

  const T = G.feedback();
  const Tc = Gc.feedback();

  const setStruct = (s: CorrStructure) => setCorr({ ...corr, structure: s });

  /* ---------- synthèses ---------- */

  const faireMphiP = () => {
    const r = syntheseMphi(G, mphiCible);
    if (!r) {
      setSynthMsg(`mφ = ${fmtFr(mphiCible, 1)}° inatteignable sur ce système (la phase de G ne descend jamais à −180° + mφ).`);
      return;
    }
    setCorr({ ...corr, structure: 'P', gr: r.k });
    setSynthMsg(
      `Correcteur P — mφ imposée (TD n°4) : arg G(jω₀) = −180° + ${fmtFr(mphiCible, 1)}° = ${fmtFr(-180 + mphiCible, 1)}° ⟹ ω₀ = ${fmtFr(r.w0, 2)} rad/s ; |k·G(jω₀)| = 1 ⟹ k = 1/|G(jω₀)| = ${fmtFr(r.k, 3)}.`,
    );
  };

  const faireDpct = () => {
    const m = mFromDpct(dpctCible);
    const r = gainPourAmortissement(G, m);
    if (!r) {
      setSynthMsg(`D% = ${fmtFr(dpctCible, 1)} % non atteignable : même à la limite de stabilité, le dépassement reste inférieur.`);
      return;
    }
    setCorr({ ...corr, structure: 'P', gr: r.kp });
    setSynthMsg(
      `Correcteur P — D% imposée (TD n°4 Ex1) : D% = ${fmtFr(dpctCible, 1)} % ⟹ m = ln(100/D%)/√(π² + ln²) = ${fmtFr(m, 3)} ; ` +
        (r.methode === 'identification'
          ? `identification de D(p) à p² + 2mω₀·p + ω₀² (FTBF d'ordre 2) ⟹ k = ${fmtFr(r.kp, 3)}.`
          : `mesure numérique du dépassement de la FTBF ⟹ k = ${fmtFr(r.kp, 3)}.`),
    );
  };

  const faireCompensation = () => {
    if (!dom) return;
    setCorr({ ...corr, structure: 'PI', ti: dom.tau });
    setSynthMsg(
      `Compensation du pôle dominant (TD n°4 Ex2) : pôle le plus lent de G en −1/τ = ${fmtFr(-1 / dom.tau, 2)} rad/s ⟹ Ti = τ = ${fmtFr(dom.tau, 3)} s : le zéro du PI (−1/Ti) annule ce pôle. Ensuite, régler kp (bouton « mφ imposée » ci-dessous).`,
    );
  };

  const faireMphiPI = () => {
    if (!dom) return;
    const L = TF.PI(dom.tau).series(G);
    const r = syntheseMphi(L, mphiCible);
    if (!r) {
      setSynthMsg(`mφ = ${fmtFr(mphiCible, 1)}° inatteignable même après compensation.`);
      return;
    }
    setCorr({ ...corr, structure: 'PI', ti: dom.tau, gr: r.k });
    setSynthMsg(
      `PI compensé — mφ imposée (TD n°4 Ex2) : Ti = τ = ${fmtFr(dom.tau, 3)} s (compensation) ; G₁ = K·(1+Ti·p)/(Ti·p)·G — arg G₁(jω₀′) = ${fmtFr(-180 + mphiCible, 1)}° ⟹ ω₀′ = ${fmtFr(r.w0, 2)} rad/s ; K₂ = ${fmtFr(r.k, 3)}.`,
    );
  };

  const fairePlacementPI = () => {
    const r = placementPI(G, mCible, w0Cible);
    if (!r) {
      setSynthMsg(
        `Placement PI impossible ici : la méthode du cahier s'applique à une FTBO du type b₀/(a₀ + a₁·p) (ordre 1, numérateur constant, sans retard). Utiliser plutôt la compensation + mφ imposée.`,
      );
      return;
    }
    setCorr({ ...corr, structure: 'PI', gr: r.kp, ti: r.ti! });
    setSynthMsg(
      `Placement de pôles PI (cahier — moteur asservi en vitesse) : D(p) = Ti·p·(a₀+a₁p) + kp(1+Ti·p)·b₀, monique : p² + ${fmtFr(r.d1, 3)}·p + ${fmtFr(r.d0, 3)} ≡ p² + 2mω₀·p + ω₀² ⟹ 2·${fmtFr(mCible, 2)}·${fmtFr(w0Cible, 1)} = ${fmtFr(2 * mCible * w0Cible, 2)} et ω₀² = ${fmtFr(w0Cible * w0Cible, 2)} ⟹ kp = ${fmtFr(r.kp, 3)} , Ti = kp·b₀/(a₁·ω₀²) = ${fmtFr(r.ti!, 4)}.`,
    );
  };

  const fairePlacementPD = () => {
    const r = placementPD(G, mCible, w0Cible);
    if (!r) {
      setSynthMsg(
        `Placement PD impossible ici : la méthode s'applique à une FTBO d'ordre 2 à numérateur constant (D(p) = A(p) + kp(1+Td·p)·b₀).`,
      );
      return;
    }
    setCorr({ ...corr, structure: 'PD', gr: r.kp, td: r.td! });
    setSynthMsg(
      `Placement de pôles PD (même identification) : D(p) = A + kp(1+Td·p)·b₀, monique : p² + ${fmtFr(r.d1, 3)}·p + ${fmtFr(r.d0, 3)} ≡ p² + 2mω₀·p + ω₀² ⟹ kp = (ω₀²·a₂ − a₀)/b₀ = ${fmtFr(r.kp, 3)} ; Td = (2mω₀·a₂ − a₁)/(kp·b₀) = ${fmtFr(r.td!, 4)}.`,
    );
  };

  const phiAv = corr.aPh > 1 ? avancePhimax(corr.aPh) : avancePhimax(corr.aPh);

  /* ---------- rendu ---------- */

  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="card">
        <h3>Correcteur — structures du cours</h3>
        <p className="muted" style={{ margin: '6px 0 10px', fontSize: 12.5 }}>
          Le correcteur C(p) s'insère en cascade après le comparateur : la FTBO devient C(p)·G(p) et
          alimente <b>tous les onglets</b> (Bode, Nyquist, Black, Routh, Temporel, Précision, 3D).
        </p>
        <div className="preset-row">
          {STRUCTURES.map((s) => (
            <button
              key={s.id}
              className={`btn small ${corr.structure === s.id ? '' : 'ghost'}`}
              onClick={() => setStruct(s.id)}
            >
              {s.label}
            </button>
          ))}
        </div>

        {corr.structure === 'PID' && (
          <div style={{ marginTop: 10 }}>
            <p className="muted" style={{ margin: '0 0 6px', fontSize: 12 }}>
              Structure interne du régulateur (polycopié « Correcteurs », p. 13-14) :
            </p>
            <div className="preset-row">
              {PID_FORMS.map((f) => (
                <button
                  key={f.id}
                  className={`btn small ${corr.pidForm === f.id ? '' : 'ghost'}`}
                  title={f.formule}
                  onClick={() => setCorr({ ...corr, pidForm: f.id })}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <p className="muted" style={{ margin: '6px 0 0', fontSize: 11.5, fontFamily: 'var(--font-mono, monospace)' }}>
              {PID_FORMS.find((f) => f.id === corr.pidForm)?.formule}
              {corr.pidForm === 'serie' && ` — coefficient d'interaction α = (Ti+Td)/Ti = ${fmtFr((corr.ti + corr.td) / corr.ti, 3)}`}
            </p>
          </div>
        )}

        {/* --- réglages --- */}
        <div style={{ marginTop: 12 }}>
          {(corr.structure === 'P' || corr.structure === 'PI' || corr.structure === 'PD' || corr.structure === 'PID') && (
            <LogSlider label="Gr — gain (kp)" value={corr.gr} min={0.01} max={100} onChange={(v) => setCorr({ ...corr, gr: v })} />
          )}
          {(corr.structure === 'I' || corr.structure === 'PI' || corr.structure === 'PID') && (
            <LogSlider
              label="Ti — action intégrale"
              unit="s"
              value={corr.ti}
              min={0.01}
              max={100}
              onChange={(v) => setCorr({ ...corr, ti: v })}
              hint={
                dom
                  ? `Pôle dominant de G : −1/τ = ${fmtFr(-1 / dom.tau, 2)} rad/s ⟹ compensation : Ti = τ = ${fmtFr(dom.tau, 3)} s`
                  : 'Aucun pôle réel dominant à compenser sur ce système.'
              }
            />
          )}
          {(corr.structure === 'PD' || corr.structure === 'PID') && (
            <LinSlider label="Td — action dérivée" unit="s" value={corr.td} min={0} max={5} step={0.005} onChange={(v) => setCorr({ ...corr, td: v })} />
          )}
          {(corr.structure === 'avance' || corr.structure === 'retard') && (
            <>
              <LogSlider
                label="a"
                value={corr.aPh}
                min={0.05}
                max={20}
                onChange={(v) => setCorr({ ...corr, aPh: v })}
                hint={
                  corr.aPh > 1
                    ? `a > 1 : avance de phase — φmax = arcsin((a−1)/(a+1)) = ${fmtFr(phiAv, 1)}° à ω = 1/(T√a) = ${fmtFr(avanceWmax(corr.aPh, corr.tPh), 2)} rad/s (examen 2019)`
                    : 'a < 1 : retard de phase — la phase recule, le gain statique est conservé'
                }
              />
              <LogSlider label="T" unit="s" value={corr.tPh} min={0.01} max={10} onChange={(v) => setCorr({ ...corr, tPh: v })} />
            </>
          )}
        </div>

        {corr.structure !== 'aucun' && (
          <div className="formula" style={{ marginTop: 12, fontSize: 12.5 }}>
            {correcteurFormule(corr)}
            <br />
            FTBO corrigée : C(p)·G(p) = {Gc.toString()}
          </div>
        )}
      </div>

      {/* ---------- Synthèse ---------- */}
      <div className="card">
        <h3>Synthèse — les méthodes du cours</h3>
        <p className="muted" style={{ margin: '6px 0 10px', fontSize: 12.5 }}>
          Un cahier des charges (mφ, D%, pôles visés) se traduit en paramètres du correcteur — la
          démarche de Pr. Chatti : lire le cahier, choisir la structure, calculer, vérifier.
        </p>

        <div style={{ display: 'grid', gap: 10 }}>
          {/* P : mφ imposée */}
          <div className="brique-row" style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="pill">P</span>
              <span style={{ fontSize: 13 }}>mφ imposée :</span>
              <NumInput value={mphiCible} onChange={setMphiCible} step={5} width={58} />
              <span style={{ fontSize: 13 }}>°</span>
              <button className="btn small" onClick={faireMphiP}>
                Synthétiser k
              </button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 11.5 }}>
              arg G(jω₀) = −180° + mφ ⟹ ω₀ ; |k·G(jω₀)| = 1 ⟹ k = 1/|G(jω₀)| (TD n°4 Ex1 : ω₀ = 7,1 rad/s, k = 0,75).
            </p>
          </div>

          {/* P : D% imposée */}
          <div className="brique-row" style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="pill">P</span>
              <span style={{ fontSize: 13 }}>D% imposé :</span>
              <NumInput value={dpctCible} onChange={setDpctCible} step={5} width={58} />
              <span style={{ fontSize: 13 }}>%</span>
              <button className="btn small" onClick={faireDpct}>
                Synthétiser k
              </button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 11.5 }}>
              D% → m ; identification de D(p) à p² + 2mω₀·p + ω₀² (TD n°4 Ex1 : D% = 20 % → m = 0,456 → k = 0,44).
            </p>
          </div>

          {/* PI : compensation */}
          <div className="brique-row" style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="pill">PI</span>
              <span style={{ fontSize: 13 }}>Compensation du pôle dominant</span>
              <button className="btn small" onClick={faireCompensation} disabled={!dom}>
                Ti = τ
              </button>
              <span style={{ fontSize: 13 }}>puis mφ imposée :</span>
              <NumInput value={mphiCible} onChange={setMphiCible} step={5} width={58} />
              <span style={{ fontSize: 13 }}>°</span>
              <button className="btn small" onClick={faireMphiPI} disabled={!dom}>
                Synthétiser kp
              </button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 11.5 }}>
              Ti = τ du pôle le plus lent : le zéro du PI l'annule — la classe monte, εₚ = 0 (TD n°4 Ex2 : Ti = 1, ω₀′ = 8 rad/s, K₂ = 11,31).
            </p>
          </div>

          {/* PI : placement de pôles */}
          <div className="brique-row" style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="pill">PI</span>
              <span style={{ fontSize: 13 }}>Placement de pôles : m =</span>
              <NumInput value={mCible} onChange={setMCible} step={0.05} width={54} />
              <span style={{ fontSize: 13 }}>ω₀ =</span>
              <NumInput value={w0Cible} onChange={setW0Cible} step={1} width={54} />
              <span style={{ fontSize: 13 }}>rad/s</span>
              <button className="btn small" onClick={fairePlacementPI} disabled={!structPI}>
                Synthétiser kp, Ti
              </button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 11.5 }}>
              D(p) corrigé identifié à p² + 2mω₀·p + ω₀² (cahier : pôles doubles à −5 → kp = 8,8, Ti = 0,35 ; m = 0,7, ω₀ = 10 → kp = 12,8, Ti = 0,128).
              {!structPI && ' — FTBO actuelle non éligible (ordre 1 à numérateur constant requis).'}
            </p>
          </div>

          {/* PD : placement */}
          <div className="brique-row" style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              <span className="pill">PD</span>
              <span style={{ fontSize: 13 }}>Placement de pôles : m =</span>
              <NumInput value={mCible} onChange={setMCible} step={0.05} width={54} />
              <span style={{ fontSize: 13 }}>ω₀ =</span>
              <NumInput value={w0Cible} onChange={setW0Cible} step={1} width={54} />
              <span style={{ fontSize: 13 }}>rad/s</span>
              <button className="btn small" onClick={fairePlacementPD} disabled={!structPD}>
                Synthétiser kp, Td
              </button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 11.5 }}>
              Même identification sur D(p) = A + kp(1+Td·p)·b₀ (FTBO d'ordre 2, B constant).
              {!structPD && ' — FTBO actuelle non éligible (ordre 2 à numérateur constant requis).'}
            </p>
          </div>
        </div>

        {synthMsg && (
          <div className="formula" style={{ marginTop: 12, fontSize: 12.5, borderColor: 'rgba(52,211,153,0.35)' }}>
            {synthMsg}
          </div>
        )}
      </div>

      {/* ---------- Avant / Après ---------- */}
      <div className="card">
        <h3>Avant / après — réponse indicielle de la FTBF</h3>
        <div className="preset-row" style={{ margin: '8px 0 6px' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
            <span className="legend-dot" style={{ background: AMBER }} /> sans correcteur (T = G/(1+G))
          </span>
          {C && (
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}>
              <span className="legend-dot" style={{ background: ACCENT }} /> avec {correcteurLabel(corr)} (T = C·G/(1+C·G))
            </span>
          )}
        </div>
        <Plot
          xMin={0}
          xMax={tMaxPlot}
          yMin={Math.min(...ys) - pad}
          yMax={Math.max(...ys) + pad}
          height={230}
          xLabel="t (s)"
          yLabel="s(t) — échelon unitaire"
          series={series}
        />
        <table className="data" style={{ marginTop: 12 }}>
          <thead>
            <tr>
              <th></th>
              <th>sans correcteur</th>
              <th style={{ color: C ? ACCENT : undefined }}>avec correcteur</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>Classe</th>
              <td className="num">{G.classe}</td>
              <td className="num" style={{ color: C ? ACCENT : undefined }}>
                {Gc.classe}
              </td>
            </tr>
            <tr>
              <th>εₚ (échelon unitaire)</th>
              <td className="num">{epsPasEchelon(T, av.m.stable)}</td>
              <td className="num" style={{ color: C ? ACCENT : undefined }}>
                {epsPasEchelon(Tc, ap.m.stable)}
              </td>
            </tr>
            <tr>
              <th>D%</th>
              <td className="num">{av.m.Dpct === null ? '—' : `${fmtFr(av.m.Dpct, 1)} %`}</td>
              <td className="num" style={{ color: C ? ACCENT : undefined }}>
                {ap.m.Dpct === null ? '—' : `${fmtFr(ap.m.Dpct, 1)} %`}
              </td>
            </tr>
            <tr>
              <th>t₅% (temps de réponse à 5 %)</th>
              <td className="num">{av.m.tr5 === null ? '—' : `${fmtFr(av.m.tr5, 2)} s`}</td>
              <td className="num" style={{ color: C ? ACCENT : undefined }}>
                {ap.m.tr5 === null ? '—' : `${fmtFr(ap.m.tr5, 2)} s`}
              </td>
            </tr>
            <tr>
              <th>mφ (marge de phase)</th>
              <td className="num">{mAv.mPhiDeg === null ? '—' : `${fmtFr(mAv.mPhiDeg, 1)}°`}</td>
              <td className="num" style={{ color: C ? ACCENT : undefined }}>
                {mAp.mPhiDeg === null ? '—' : `${fmtFr(mAp.mPhiDeg, 1)}°`}
              </td>
            </tr>
            <tr>
              <th>mG (marge de gain)</th>
              <td className="num">{mAv.mGDdB === null ? '—' : `${fmtFr(mAv.mGDdB, 1)} dB`}</td>
              <td className="num" style={{ color: C ? ACCENT : undefined }}>
                {mAp.mGDdB === null ? '—' : `${fmtFr(mAp.mGDdB, 1)} dB`}
              </td>
            </tr>
          </tbody>
        </table>
        {(!av.m.stable || (C && !ap.m.stable)) && (
          <div className="banner warn" style={{ marginTop: 10 }}>
            FTBF instable : réduisez Gr (onglet Routh pour la limite exacte) — la maquette 3D sature.
          </div>
        )}
      </div>

      {/* ---------- Panoplie ---------- */}
      <div className="card">
        <h3>Quel remède pour quel symptôme ? (Séance 19)</h3>
        <table className="data" style={{ marginTop: 8 }}>
          <thead>
            <tr>
              <th>Action</th>
              <th>Précision</th>
              <th>Stabilité / amortissement</th>
              <th>Rapidité</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th>P — Gr</th>
              <td>εₚ diminue si Gr↑</td>
              <td>dégrade (mφ↓) si Gr↑</td>
              <td>augmente</td>
            </tr>
            <tr>
              <th>I — 1/(Ti·p)</th>
              <td>εₚ = 0 (monte la classe)</td>
              <td>déstabilise (retard de phase)</td>
              <td>diminue</td>
            </tr>
            <tr>
              <th>D — Td·p</th>
              <td>aucun effet en statique</td>
              <td>stabilise, amortit</td>
              <td>augmente (anticipe)</td>
            </tr>
            <tr>
              <th>Avance de phase</th>
              <td>—</td>
              <td>mφ↑ (jusqu'à ~60°)</td>
              <td>cassure 1/(T√a)</td>
            </tr>
            <tr>
              <th>Retour tachymétrique</th>
              <td>ne change pas la classe</td>
              <td>amortit (boucle interne)</td>
              <td>—</td>
            </tr>
          </tbody>
        </table>
        <p className="muted" style={{ margin: '10px 0 0', fontSize: 12.5, lineHeight: 1.6 }}>
          <b>Stratégie</b> : εₚ ≠ 0 → monter la classe (I) ; stabilité insuffisante → D, avance de
          phase ou baisser Gr ; trop lent → compensation du pôle dominant (Ti = τ) ; D% imposé →
          m cible → placement de pôles. Le retour tachymétrique (correction parallèle) du suiveur
          solaire : D = 20 % ⟹ k = 4,64 (corrigé officiel) — réglable dans les paramètres du
          panneau PV. Les correcteurs à avance de phase (examen 2019) et le retard pur
          e^(−Tr·p) de la soufflerie complètent la panoplie.
        </p>
      </div>
    </div>
  );
}
