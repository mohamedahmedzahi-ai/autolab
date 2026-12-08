/**
 * AutoLab — Studio 2D : logique (briques de M. Chatti, composition, presets)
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
