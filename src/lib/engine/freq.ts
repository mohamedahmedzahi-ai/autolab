/**
 * AutoLab — Analyse fréquentielle
 * F(jω), diagrammes de Bode (exact + asymptotes à la M. Chatti),
 * Nyquist, Black, marges de gain et de phase, critère du revers.
 * Automatique Continue — cours de Pr. Chatti (INSAT)
 */
import { TF } from './tf';
import { C, cx, cAbs, cArg } from './complex';

export interface FreqPoint {
  w: number;
  modDB: number;
  phaseDeg: number;
  re: number;
  im: number;
}

/** Échantillonne H(jω) sur une grille logarithmique. */
export function freqResponse(tf: TF, wMin = 1e-2, wMax = 1e2, n = 400): FreqPoint[] {
  const pts: FreqPoint[] = [];
  const lwMin = Math.log10(wMin);
  const lwMax = Math.log10(wMax);
  for (let i = 0; i <= n; i++) {
    const w = Math.pow(10, lwMin + ((lwMax - lwMin) * i) / n);
    const h = tf.evalJw(w);
    pts.push({
      w,
      modDB: 20 * Math.log10(Math.max(cAbs(h), 1e-12)),
      phaseDeg: (cArg(h) * 180) / Math.PI,
      re: h.re,
      im: h.im,
    });
  }
  return pts;
}

// ---------- Tracé asymptotique de Bode (gain) — les briques du cours ----------

export interface AsymSegment {
  /** Début du segment (rad/s). */
  wStart: number;
  /** Fin du segment (rad/s). */
  wEnd: number;
  /** Pente en dB/décade (0, ±20, ±40…). */
  slope: number;
  /** Niveau (dB) au début du segment. */
  dBStart: number;
}

export interface BodeAsymptotic {
  segments: AsymSegment[];
  /** Pulsations de coupure (cassures) : ωc = 1/τ de chaque brique. */
  corners: number[];
  /** Classe α (nombre d'intégrations). */
  alpha: number;
}

/**
 * Asymptotes du gain : décomposition en briques k, 1/p^α, (1+τp), 1/(1+τp),
 * paires complexes (±40 dB/déc après la cassure).
 */
export function bodeAsymptotic(tf: TF, wMin = 1e-3, wMax = 1e4): BodeAsymptotic {
  const alpha = [...tf.den].filter((c, i) => i < tf.den.length && Math.abs(c) < 1e-12).length > 0
    ? (() => {
        let a = 0;
        for (const c of tf.den) {
          if (Math.abs(c) < 1e-12) a++;
          else break;
        }
        return a;
      })()
    : 0;

  // Pôles et zéros non nuls → cassures
  const corners: number[] = [];
  const events: { w: number; dslope: number }[] = [];
  for (const z of tf.zeros) {
    if (Math.abs(z.re) > 1e-9 && Math.abs(z.im) < 1e-9) {
      // zéro réel en −1/τ → cassure ω = |z| = 1/τ
      const w = Math.abs(z.re);
      corners.push(w);
      events.push({ w, dslope: 20 });
    } else if (Math.abs(z.im) > 1e-9) {
      const w = Math.hypot(z.re, z.im);
      corners.push(w);
      events.push({ w, dslope: 40 });
    }
  }
  for (const p of tf.poles) {
    if (Math.abs(p.re) > 1e-9 && Math.abs(p.im) < 1e-9) {
      // pôle réel en −1/τ → cassure ω = |p| = 1/τ
      const w = Math.abs(p.re);
      corners.push(w);
      events.push({ w, dslope: -20 });
    } else if (Math.abs(p.im) > 1e-9) {
      const w = Math.hypot(p.re, p.im);
      corners.push(w);
      events.push({ w, dslope: -40 });
    }
  }
  events.sort((a, b) => a.w - b.w);

  // Gain d'ancrage : en dessous de la 1ʳᵉ cassure, |H| ≈ K_eff/ω^α
  const w0ref = events.length ? events[0].w / 10 : 1;
  const href = cAbs(tf.evalJw(w0ref));
  const kEff = href * Math.pow(w0ref, alpha); // |H| = K_eff/ω^α
  const dB = (x: number) => 20 * Math.log10(Math.max(x, 1e-12));

  const segments: AsymSegment[] = [];
  let slope = -20 * alpha;
  let startW = wMin;
  let startDB = dB(kEff) + slope * Math.log10(wMin / w0ref);
  // Pour α=0, ancrer directement sur le gain statique
  if (alpha === 0) startDB = dB(kEff);

  for (const ev of events) {
    if (ev.w <= wMin) {
      slope += ev.dslope;
      continue;
    }
    const endDB = startDB + slope * Math.log10(ev.w / startW);
    segments.push({ wStart: startW, wEnd: ev.w, slope, dBStart: startDB });
    startW = ev.w;
    startDB = endDB;
    slope += ev.dslope;
  }
  segments.push({ wStart: startW, wEnd: wMax, slope, dBStart: startDB });
  return { segments, corners: corners.sort((a, b) => a - b), alpha };
}

// ---------- Marges de stabilité ----------

export interface Margins {
  /** Marge de phase (°) — au point où |H| = 1 (0 dB). */
  mPhiDeg: number | null;
  /** Marge de gain (dB) — au point où φ = −180°. */
  mGDdB: number | null;
  /** Pulsation de gain (|H| = 1). */
  wGain: number | null;
  /** Pulsation de phase (φ = −180°). */
  wPhase: number | null;
}

/** Déplie une série de phases (°) pour supprimer les sauts ±360° de atan2. */
export function unwrapDeg(phases: number[]): number[] {
  const out = [...phases];
  for (let i = 1; i < out.length; i++) {
    let d = out[i] - out[i - 1];
    while (d > 180) {
      out[i] -= 360;
      d = out[i] - out[i - 1];
    }
    while (d < -180) {
      out[i] += 360;
      d = out[i] - out[i - 1];
    }
  }
  return out;
}

/**
 * Marges mφ et mG par balayage + interpolation.
 * mφ = 180° + arg H(jω_gain) ; mG = −20·log|H(jω_phase)|.
 * Retourne la pire (plus petite) marge si plusieurs croisements.
 */
export function margins(tf: TF, wMin = 1e-3, wMax = 1e4, n = 6000): Margins {
  const pts = freqResponse(tf, wMin, wMax, n);
  // déplier la phase : sinon le passage de −180° à +180° masque les croisements
  const phases = unwrapDeg(pts.map((p) => p.phaseDeg));
  let mPhiDeg: number | null = null;
  let wGain: number | null = null;
  let mGDdB: number | null = null;
  let wPhase: number | null = null;

  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const phiA = phases[i - 1];
    const phiB = phases[i];

    // croisement 0 dB du module
    if ((a.modDB - 0) * (b.modDB - 0) <= 0 && Math.abs(a.modDB) < 80) {
      const r = a.modDB / (a.modDB - b.modDB);
      const w = Math.exp(
        Math.log(a.w) + r * (Math.log(b.w) - Math.log(a.w)),
      );
      const ph = phiA + r * (phiB - phiA);
      const mphi = 180 + ph;
      if (mPhiDeg === null || mphi < mPhiDeg) {
        mPhiDeg = mphi;
        wGain = w;
      }
    }

    // croisement de −180° (et −540° pour les systèmes à grand retard)
    // NB : <= 0 et non < 0 — un échantillon peut tomber EXACTEMENT sur −180°
    // (antenne à ω = 78 rad/s : φ = −180,0000000°) et le produit s'annule.
    for (const target of [-180, -540]) {
      const dA = phiA - target;
      const dB = phiB - target;
      if (dA * dB <= 0 && (dA !== 0 || dB !== 0)) {
        const r0 = dA / (dA - dB);
        const r = Number.isFinite(r0) ? r0 : 0.5;
        const w = Math.exp(Math.log(a.w) + r * (Math.log(b.w) - Math.log(a.w)));
        const mod = a.modDB + r * (b.modDB - a.modDB);
        const mg = -mod;
        if (mGDdB === null || mg < mGDdB) {
          mGDdB = mg;
          wPhase = w;
        }
      }
    }
  }
  return { mPhiDeg, mGDdB, wGain, wPhase };
}
