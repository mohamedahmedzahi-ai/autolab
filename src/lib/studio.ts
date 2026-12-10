/**
 * AutoLab — Studio FTBO : logique (briques de M. Chatti, composition, presets)
 * Une FTBO est composée de « briques » du cours :
 *   gain K · 1/p^α · 1/(1+τp) · (1+τp) · 1/(1+2mp/ω₀+p²/ω₀²) · e^{−Tr·p}
 */
import { TF } from './engine/tf';
import { bodeAsymptotic } from './engine/freq';
import { Point } from './engine/time';

export type BriqueType = 'gain' | 'int' | 'pole1' | 'zero1' | 'pole2' | 'delay';

export interface Brique {
  id: number;
  type: BriqueType;
  K?: number;
  tau?: number;
  m?: number;
  w0?: number;
  tr?: number;
}

export const BRIQUE_LABEL: Record<BriqueType, string> = {
  gain: 'Gain K',
  int: 'Intégrateur 1/p',
  pole1: 'Pôle 1/(1+τp)',
  zero1: 'Zéro (1+τp)',
  pole2: 'Pôle 2ᵉ ordre',
  delay: 'Retard e^(−Tr·p)',
};

export const BRIQUE_FORMULE: Record<BriqueType, string> = {
  gain: 'K',
  int: '1/p',
  pole1: '1/(1+τ·p)',
  zero1: '(1+τ·p)',
  pole2: '1/(1+2m·p/ω₀+p²/ω₀²)',
  delay: 'e^(−Tr·p)',
};

let nextId = 1;
export function newBrique(type: BriqueType): Brique {
  const b: Brique = {
    id: nextId++,
    type,
    K: 1,
    tau: 0.5,
    m: 0.2,
    w0: 1,
    tr: 0.3,
  };
  return b;
}

export function briqueTF(b: Brique): TF {
  switch (b.type) {
    case 'gain':
      return TF.K(b.K ?? 1);
    case 'int':
      return TF.integrator();
    case 'pole1':
      return TF.firstOrder(1, b.tau ?? 0.5);
    case 'zero1':
      return new TF([1, b.tau ?? 0.5], [1]);
    case 'pole2':
      return TF.secondOrder(1, b.m ?? 0.2, b.w0 ?? 1);
    case 'delay':
      return TF.delayTF(Math.max(0, b.tr ?? 0.3));
  }
}

/** Compose la FTBO : produit (série) de toutes les briques. */
export function compose(briques: Brique[]): TF {
  let g = TF.K(1);
  for (const b of briques) g = g.series(briqueTF(b));
  return g;
}

/** Résumé littéral, ex. « 10 · 1/p · 1/(1+0,2p) ». */
export function briquesStr(briques: Brique[]): string {
  return (
    briques
      .map((b) => {
        switch (b.type) {
          case 'gain':
            return fmt(b.K ?? 1);
          case 'int':
            return '1/p';
          case 'pole1':
            return `1/(1+${fmt(b.tau ?? 0.5)}p)`;
          case 'zero1':
            return `(1+${fmt(b.tau ?? 0.5)}p)`;
          case 'pole2':
            return `1/(1+2·${fmt(b.m ?? 0.2)}p/${fmt(b.w0 ?? 1)}+p²/${fmt((b.w0 ?? 1) ** 2)})`;
          case 'delay':
            return `e^(−${fmt(b.tr ?? 0.3)}p)`;
        }
      })
      .join(' · ') || '1'
  );
}

export function fmt(x: number, d = 2): string {
  if (!isFinite(x)) return '∞';
  return x.toFixed(d).replace(/\.?0+$/, '');
}

/** Presets — les briques canoniques du cours + cas d'école. */
export interface Preset {
  /** Identifiant stable pour les liens profonds (/studio?preset=…). */
  id?: string;
  label: string;
  briques: Array<Partial<Brique> & { type: BriqueType }>;
  note?: string;
}

export const PRESETS: Preset[] = [
  {
    label: 'Brique 1 — gain pur',
    briques: [{ type: 'gain', K: 5 }],
  },
  {
    label: 'Brique 2 — intégrateur K/p',
    briques: [{ type: 'gain', K: 2 }, { type: 'int' }],
  },
  {
    label: 'Brique 3 — 1ᵉʳ ordre',
    briques: [{ type: 'gain', K: 2 }, { type: 'pole1', tau: 0.5 }],
  },
  {
    label: 'Brique 4 — K/[p(1+τp)]',
    briques: [{ type: 'gain', K: 10 }, { type: 'int' }, { type: 'pole1', tau: 0.2 }],
    note: 'Classe 1 : εp = 0, εv = 1/K — la forme « asservissement de position » du cours.',
  },
  {
    label: '2ᵉ ordre (m = 0,2)',
    briques: [{ type: 'gain', K: 1 }, { type: 'pole2', m: 0.2, w0: 1 }],
  },
  {
    label: '2ᵉ ordre optimal (m = 0,7)',
    briques: [{ type: 'gain', K: 1 }, { type: 'pole2', m: 0.7, w0: 1 }],
  },
  {
    label: 'Trois pôles réels (K critique)',
    briques: [
      { type: 'gain', K: 1 },
      { type: 'pole1', tau: 1 },
      { type: 'pole1', tau: 0.5 },
      { type: 'pole1', tau: 0.2 },
    ],
    note: 'G = 1/((1+p)(1+0,5p)(1+0,2p)) — K critique = 12,6 (valeur du cours, onglet Routh).',
  },
  {
    label: 'Soufflerie (retard pur)',
    briques: [{ type: 'gain', K: 2 }, { type: 'pole1', tau: 0.5 }, { type: 'delay', tr: 0.3 }],
    note: 'Le retard e^(−Tr·p) spiralise le lieu de Nyquist et tue la phase (Routh inapplicable).',
  },
  {
    label: 'TD n°4 Ex1 — P : mφ imposée',
    briques: [{ type: 'gain', K: 10 }, { type: 'pole1', tau: 0.5 }, { type: 'pole1', tau: 0.25 }],
    note: 'Série 4 (TD n°4) Ex1 : mφ = 45° ⟹ ω₀ = 7,1 rad/s, k = 0,75 (onglet Correcteur) ; D% = 20 % ⟹ m = 0,456 ⟹ k = 0,44.',
  },
  {
    label: 'TD n°4 Ex2 — PI : compensation',
    briques: [{ type: 'gain', K: 1 }, { type: 'pole1', tau: 1 }, { type: 'pole1', tau: 0.125 }],
    note: 'Série 4 (TD n°4) Ex2 : compensation Ti = τ = 1 (pôle à ω = 1) ; mφ = 45° ⟹ ω₀′ = 8 rad/s, K₂ = 11,31 (onglet Correcteur).',
  },
  {
    label: 'Cahier — moteur vitesse : placement PI',
    briques: [{ type: 'gain', K: 1 }, { type: 'pole1', tau: 1.2 }],
    note: 'Moteur 60/(p+1,2) + tachymètre 1/60 V/(rad/s) du cahier : FTBO = 1/(p+1,2) — pôles doubles à −5 ⟹ kp = 8,8, Ti = 0,35 ; m = 0,7, ω₀ = 10 ⟹ kp = 12,8, Ti = 0,128 (placement de pôles).',
  },
  /* -------- Annales INSAT 2009-2026 (banque de paramètres vérifiée) -------- */
  {
    id: 'marges',
    label: 'Annales — Marges : K/[p(1+0,1p)(1+0,05p)] (2018/2020/2023)',
    briques: [{ type: 'gain', K: 1 }, { type: 'int' }, { type: 'pole1', tau: 0.1 }, { type: 'pole1', tau: 0.05 }],
    note: 'Le « 3 pôles » des DS marges : Routh ⟹ 0 < K < 30 ; K(mφ = 45°) ≈ 6,7 ; K(MG = 10 dB) ≈ 9,5 — balayer K avec la brique gain (translation verticale du Bode).',
  },
  {
    id: 'avance',
    label: 'Annales — Avance de phase : K/[p(p+2)] (2010/2016/2019)',
    briques: [{ type: 'gain', K: 10 }, { type: 'int' }, { type: 'pole1', tau: 0.5 }],
    note: 'K = 20 réglé (gain = K/2) : Kv = K/2 ⟹ εv = 2/K ≤ 0,1. Puis avance C(p) = (1+aTp)/(1+Tp) : compensation aT = 1/2, a = 10, T = 0,05 ⟹ m = √2/2, ω₀ = 4,25 rad/s (onglet Correcteur, structure « avance »).',
  },
  {
    id: 'troisieme',
    label: 'Annales — 3ᵉ ordre : K/[p(p²+2p+2)] (2016/2017/2019)',
    briques: [{ type: 'gain', K: 0.5 }, { type: 'int' }, { type: 'pole2', m: Math.SQRT1_2, w0: Math.SQRT2 }],
    note: 'p²+2p+2 = 2·(1+2mp/ω₀+p²/ω₀²) avec m = √2/2, ω₀ = √2 — ici K = 1 (gain = K/2). Routh ⟹ 0 < k < ab = 4 ; MG = 12 dB ⟹ k = ab/4 = 1 ; cas limite k = ab ⟹ oscillation à ω = √b = √2 rad/s.',
  },
  {
    id: 'stabilisation',
    label: 'Annales — Stabilisation : (1+p)/[p(p−1)(p+3)] (2013/2016/2017/2019)',
    briques: [
      { type: 'gain', K: -1 / 3 },
      { type: 'zero1', tau: 1 },
      { type: 'int' },
      { type: 'pole1', tau: -1 },
      { type: 'pole1', tau: 1 / 3 },
    ],
    note: 'FTBO exacte du DS : pôle instable en boucle ouverte (p = +1 ⟹ τ = −1, saisir la valeur au clavier) — Routh sur la BF ⟹ k > 6. Balayer k via la brique gain : k = −3·K (k = 7 ⟹ K = −2,33). Vérifier : k = 5,9 instable, k = 6,1 stable.',
  },
  {
    id: 'nyquist',
    label: 'Annales — Nyquist : k/[p(1+20p)²] (2010)',
    briques: [{ type: 'gain', K: 0.08 }, { type: 'int' }, { type: 'pole1', tau: 20 }, { type: 'pole1', tau: 20 }],
    note: 'k = 0,08, τ = 20 s (saisir τ au clavier, hors glissière) : le lieu de Nyquist (onglet dédié) traverse l’axe réel — lire le point de croisement et la distance au point critique −1 ; le DS demande le réglage Gr = 0,4.',
  },
  {
    id: 'identification',
    label: 'Annales — Identification : 10(1+4p)/[p(1+5p)(1+p)²] (2016→2026)',
    briques: [
      { type: 'gain', K: 10 },
      { type: 'zero1', tau: 4 },
      { type: 'int' },
      { type: 'pole1', tau: 5 },
      { type: 'pole1', tau: 1 },
      { type: 'pole1', tau: 1 },
    ],
    note: 'La cible de l’exercice d’identification Bode (2016/2017/2018/2019 et DS 2026, 4 pts) : cassures à 1/5, 1/4 et 1 rad/s ; pentes −1, −2, −1 puis −3 dB/déc ; paliers de phase −π/2, −π, −3π/2. S’entraîner en aveugle : lire le Bode de l’onglet, retrouver la FTBO, puis comparer.',
  },
  {
    id: 'regul',
    label: 'Annales — Régul. vitesse : 10K/[(1+0,001p)(1+0,02p)] (2009-2024)',
    briques: [{ type: 'gain', K: 10 }, { type: 'pole1', tau: 0.001 }, { type: 'pole1', tau: 0.02 }],
    note: 'Moteur 10/[(1+0,001p)(1+0,02p)] + ampli 10 + tachy 0,1 ⟹ FTBO = 10K/[(1+0,001p)(1+0,02p)] (ici K = 1 ; saisir τ au clavier). Classe 0 : écart statique = Ω₀/(1+10K) ; K(m = 0,7) = 1,025 (balayer K = gain/10).',
  },
  {
    id: 'nacelle',
    label: 'Annales — Nacelle 2ᵉ ordre : ωn = 60, m = 0,6 (contrôle 2013)',
    briques: [{ type: 'gain', K: 1 }, { type: 'pole2', m: 0.6, w0: 60 }],
    note: 'Contrôle 2013 : nacelle K = 1, ωn = 60 rad/s, m = 0,6 (ω₀ au clavier, hors glissière) ; échelon de consigne 5° ⟹ D% = e^(−πm/√(1−m²)) = 9,5 % — vérifier dans l’étude complète (section II).',
  },
  {
    id: 'h50',
    label: 'Annales — Marges : H = 50/(50+15p+p²) (2009/2013)',
    briques: [{ type: 'gain', K: 1 }, { type: 'pole2', m: 15 / (2 * Math.sqrt(50)), w0: Math.sqrt(50) }],
    note: 'H(p) = 50/(p²+15p+50) — pôles réels −5 et −10 s⁻¹ (m > 1 : apériodique). FTBO = C·H : balayer C (brique gain). ω₂ (phase à −135°) = 17,8 rad/s ; |H(jω₂)| = −17,6 dB ⟹ C(mφ = 45°) ≈ 7,6 ; écart statique εp = 1/(1+C).',
  },
];

export function presetBriques(p: Preset): Brique[] {
  return p.briques.map((b) => ({ ...newBrique(b.type), ...b }));
}

/** Plage d'étude ω automatique autour des cassures (et du retard). */
export function autoRange(tf: TF): [number, number] {
  const asym = bodeAsymptotic(tf, 1e-3, 1e5);
  const cs = asym.corners.filter((w) => isFinite(w) && w > 1e-4 && w < 1e5);
  let lo = cs.length ? Math.min(...cs) / 30 : 1e-2;
  let hi = cs.length ? Math.max(...cs) * 30 : 1e2;
  if (tf.delay > 0.01) {
    lo = Math.min(lo, 0.03 / tf.delay);
    hi = Math.max(hi, 30 / tf.delay);
  }
  lo = Math.max(lo, 1e-3);
  hi = Math.min(hi, 1e6);
  if (hi / lo < 1e3) hi = lo * 1e3;
  return [lo, hi];
}

/** Mesures numériques sur une réponse quelconque. */
export interface NumPerf {
  yFinal: number;
  Dpct: number | null;
  tPeak: number | null;
  tr5: number | null;
  area: number;
}

export function numericPerf(pts: Point[], bandPct = 0.05): NumPerf {
  const yFinal = pts.length ? pts[pts.length - 1].y : NaN;
  let yMax = -Infinity;
  let tPeak: number | null = null;
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].y > yMax) {
      yMax = pts[i].y;
      tPeak = pts[i].t;
    }
    if (i > 0) area += ((pts[i].y + pts[i - 1].y) / 2) * (pts[i].t - pts[i - 1].t);
  }
  const D =
    Math.abs(yFinal) > 1e-9 && yMax > yFinal + 1e-9
      ? ((yMax - yFinal) / Math.abs(yFinal)) * 100
      : null;
  const band = bandPct * Math.abs(yFinal);
  let tr: number | null = null;
  if (band > 1e-12) {
    for (const p of pts) {
      if (Math.abs(p.y - yFinal) >= band) tr = p.t;
    }
  }
  return { yFinal, Dpct: D, tPeak, tr5: tr, area };
}
