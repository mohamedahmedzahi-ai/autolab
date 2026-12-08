/**
 * AutoLab — Atelier « Identification Bode » (recette n°5 des annales — le
 * « 4 points » du DS 2026) : identifier une FTBO à partir de son SEUL
 * diagramme asymptotique. PentES → facteurs, cassures → constantes de
 * temps, ancrage BF → gain, paliers de phase → multiplicités.
 * Automatique Continue — cours de Pr. Chatti (INSAT)
 *
 * L'exercice vit entièrement en « forme factorisée » (les briques du cours) :
 *   G(p) = K · Π(1+τz·p) / [p^α · Π(1+τp)]   (pôles/zéros réels, α = 0,1,2)
 * ce qui couvre la famille exacte des sujets d'identification 2016→2026.
 */
import { TF, fmtNum } from './tf';

// ------------------------------------------------------------------ types --

/** Une cassure : ω_c = 1/τ (rad/s), pôle ou zéro, multiplicité 1 ou 2. */
export interface IdBreak {
  w: number;
  kind: 'pole' | 'zero';
  mult: number;
}

/** La FTBO à retrouver, en briques du cours (la « bonne réponse »). */
export interface IdSpec {
  K: number;
  alpha: number;
  breaks: IdBreak[];
  /** Origine (annale) ou mode de génération, affiché après révélation. */
  origine?: string;
}

/** Réponse de l'étudiant : mêmes champs, saisie libre. */
export interface IdAnswer {
  K: number;
  alpha: number;
  breaks: Array<{ w: number; kind: 'pole' | 'zero'; mult: number }>;
}

// ------------------------------------------------------------- banque 14 --

/** La cible exacte du DS 2026, partie B (4 pts) — apparue 2016→2026. */
export const DS2026_CIBLE: IdSpec = {
  K: 10,
  alpha: 1,
  breaks: [
    { w: 0.2, kind: 'pole', mult: 1 },
    { w: 0.25, kind: 'zero', mult: 1 },
    { w: 1, kind: 'pole', mult: 2 },
  ],
  origine: 'DS 2026 partie B (4 pts) — aussi 2016/2017/2018/2019',
};

/** Banque d'annales : FTBO à briques réelles (min-phase), échelles du cours. */
export const ID_BANK: IdSpec[] = [
  DS2026_CIBLE,
  {
    K: 1, alpha: 1,
    breaks: [{ w: 10, kind: 'pole', mult: 1 }, { w: 20, kind: 'pole', mult: 1 }],
    origine: 'Marges — DS 2018/2020/2023 : K/[p(1+0,1p)(1+0,05p)]',
  },
  {
    K: 10, alpha: 1,
    breaks: [{ w: 2, kind: 'pole', mult: 1 }],
    origine: 'Avance de phase — DS 2010/2016/2019 : K/[p(p+2)]',
  },
  {
    K: 0.08, alpha: 1,
    breaks: [{ w: 0.05, kind: 'pole', mult: 2 }],
    origine: 'Nyquist — DS 2010 : k/[p(1+20p)²]',
  },
  {
    K: 10, alpha: 0,
    breaks: [{ w: 50, kind: 'pole', mult: 1 }, { w: 1000, kind: 'pole', mult: 1 }],
    origine: 'Régulation de vitesse — 2009-2024 : 10/[(1+0,001p)(1+0,02p)]',
  },
  {
    K: 10, alpha: 0,
    breaks: [{ w: 2, kind: 'pole', mult: 1 }, { w: 4, kind: 'pole', mult: 1 }],
    origine: 'TD n°4 Ex1 : 10/[(1+0,5p)(1+0,25p)]',
  },
  {
    K: 1, alpha: 0,
    breaks: [{ w: 1, kind: 'pole', mult: 1 }, { w: 8, kind: 'pole', mult: 1 }],
    origine: 'TD n°4 Ex2 : 1/[(1+p)(1+0,125p)]',
  },
  {
    K: 1, alpha: 0,
    breaks: [{ w: 1, kind: 'pole', mult: 1 }, { w: 2, kind: 'pole', mult: 1 }, { w: 5, kind: 'pole', mult: 1 }],
    origine: 'Cours — trois pôles réels : 1/[(1+p)(1+0,5p)(1+0,2p)]',
  },
  {
    K: 5, alpha: 0,
    breaks: [{ w: 1, kind: 'pole', mult: 1 }, { w: 10, kind: 'zero', mult: 1 }],
    origine: 'Brique du cours — dérivée filtrée : 5(1+0,1p)/(1+p)',
  },
  {
    K: 4, alpha: 2,
    breaks: [{ w: 2, kind: 'pole', mult: 1 }],
    origine: 'Classe 2 — 4/[p²(1+0,5p)]',
  },
  {
    K: 2, alpha: 1,
    breaks: [{ w: 0.5, kind: 'zero', mult: 1 }, { w: 5, kind: 'pole', mult: 1 }, { w: 50, kind: 'pole', mult: 1 }],
    origine: 'Cours ch.9 — 2(1+2p)/[p(1+0,2p)(1+0,02p)]',
  },
];

// -------------------------------------------------------------- générateur --

/** PRNG déterministe (mulberry32) — même graine ⟹ même exercice. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const NICE_K = [0.5, 1, 2, 2.5, 4, 5, 8, 10, 20, 25, 40, 50, 100];

/** Arrondit à 2 chiffres significatifs (ω « lisibles » sur le diagramme). */
function snap2(x: number): number {
  if (!(x > 0) || !isFinite(x)) return x;
  const e = Math.floor(Math.log10(x));
  const m = Math.round((x / Math.pow(10, e)) * 10) / 10;
  return Math.round(m * Math.pow(10, e) * 1e9) / 1e9;
}

/**
 * Tire un exercice : la moitié = archétype d'annale (structure conservée,
 * échelle et K aléatoires — « les 14 archétypes + variations de K/τ »),
 * l'autre moitié = structure synthétique lisible (cassures espacées ≥ 0,5
 * décade, HF descendante).
 */
export function randomIdExercise(rnd: () => number): IdSpec {
  if (rnd() < 0.5 && ID_BANK.length > 0) {
    const base = ID_BANK[Math.floor(rnd() * ID_BANK.length)];
    const delta = (rnd() * 2 - 1) * 0.4; // ré-échelle toutes les cassures (±0,4 déc)
    const K = NICE_K[Math.floor(rnd() * NICE_K.length)];
    const scale = Math.pow(10, delta);
    return {
      K,
      alpha: base.alpha,
      breaks: base.breaks.map((b) => ({ ...b, w: snap2(b.w * scale) })),
      origine: `Archétype « ${(base.origine ?? '').split('—')[0].trim() } » — échelle ×${fmtNum(scale)}, K varié`,
    };
  }
  // structure synthétique
  const r = rnd();
  const alpha = r < 0.4 ? 0 : r < 0.85 ? 1 : 2;
  const nMax = 1 + Math.floor(rnd() * 4); // 1..4 cassures
  const exps: number[] = [];
  let e = -2 + rnd() * 3; // 0,01 .. 10 rad/s
  while (exps.length < nMax) {
    if (exps.length > 0) {
      e = exps[exps.length - 1] + 0.5 + rnd(); // écart ≥ 0,5 décade
      if (e > 3.2) break; // rester ≤ ~1600 rad/s
    }
    exps.push(e);
  }
  const breaks: IdBreak[] = exps.map((ex) => ({
    w: snap2(Math.pow(10, ex)),
    kind: rnd() < 0.75 ? 'pole' : 'zero',
    mult: rnd() < 0.15 ? 2 : 1,
  }));
  // une FTBO d'examen finit descendante : pente HF < 0 (on retourne un zéro)
  const hf = -20 * alpha + breaks.reduce((s, b) => s + (b.kind === 'pole' ? -20 : 20) * b.mult, 0);
  if (hf >= 0) {
    const iz = breaks.findIndex((b) => b.kind === 'zero');
    const i = iz >= 0 ? iz : 0;
    breaks[i] = { ...breaks[i], kind: 'pole' };
  }
  return {
    K: NICE_K[Math.floor(rnd() * NICE_K.length)],
    alpha,
    breaks,
    origine: 'Structure synthétique (générée)',
  };
}

// ------------------------------------------------- courbes & asymptotes --

export interface IdSeg {
  wStart: number;
  wEnd: number;
  /** Pente (dB/décade) : 0, ±20, ±40… */
  slope: number;
  dBStart: number;
}

/** Fenêtre d'affichage : 1 décade sous la 1ʳᵉ cassure, 1 au-dessus de la dernière. */
export function idWindow(spec: IdSpec): { wMin: number; wMax: number } {
  if (!spec.breaks.length) return { wMin: 0.01, wMax: 100 };
  const lo = Math.log10(spec.breaks[0].w);
  const hi = Math.log10(spec.breaks[spec.breaks.length - 1].w);
  return { wMin: Math.pow(10, Math.floor(lo) - 1), wMax: Math.pow(10, Math.ceil(hi) + 1) };
}

/**
 * Segments asymptotiques EXACTS du gain (briques du cours — pas d'ancrage
 * numérique) : L(ω) = 20logK − 20α·logω + Σ ±20·mult·max(0, log(ω/ωc)).
 */
export function idAsymSegments(spec: IdSpec, wMin: number, wMax: number): IdSeg[] {
  const K = Math.abs(spec.K) || 1e-12;
  const evs = spec.breaks
    .map((b) => ({ w: b.w, ds: (b.kind === 'pole' ? -20 : 20) * b.mult }))
    .filter((b) => b.w > wMin * (1 + 1e-12) && b.w < wMax * (1 - 1e-12))
    .sort((a, b) => a.w - b.w);
  const segs: IdSeg[] = [];
  let slope = -20 * spec.alpha;
  let startW = wMin;
  // palier BF : |G| = K/ω^α sous la 1ʳᵉ cassure (toutes les briques = 1)
  let startDB = 20 * Math.log10(K) - 20 * spec.alpha * Math.log10(wMin);
  for (const ev of evs) {
    const endDB = startDB + slope * Math.log10(ev.w / startW);
    segs.push({ wStart: startW, wEnd: ev.w, slope, dBStart: startDB });
    startW = ev.w;
    startDB = endDB;
    slope += ev.ds;
  }
  segs.push({ wStart: startW, wEnd: wMax, slope, dBStart: startDB });
  return segs;
}

/** |G(jω)| exact (dB) — somme des briques, sans construire la TF. */
export function idExactGainDB(spec: IdSpec, w: number): number {
  let db = 20 * Math.log10(Math.abs(spec.K) || 1e-12) - 20 * spec.alpha * Math.log10(w);
  for (const b of spec.breaks) {
    db += (b.kind === 'pole' ? -10 : 10) * b.mult * Math.log10(1 + (w / b.w) * (w / b.w));
  }
  return db;
}

/** φ(ω) exact (°) : −90α + Σ ±90°·mult·arctan(ω/ωc). */
export function idPhaseDeg(spec: IdSpec, w: number): number {
  let ph = -90 * spec.alpha;
  for (const b of spec.breaks) {
    ph += ((b.kind === 'pole' ? -1 : 1) * b.mult * 180) / Math.PI * Math.atan(w / b.w);
  }
  return ph;
}

/** Paliers de phase (niveaux asymptotiques) : BF, après chaque cassure, HF. */
export function idPaliers(spec: IdSpec): number[] {
  const out = [-90 * spec.alpha];
  for (const b of [...spec.breaks].sort((a, b) => a.w - b.w)) {
    out.push(out[out.length - 1] + (b.kind === 'pole' ? -90 : 90) * b.mult);
  }
  return out;
}

// ------------------------------------------------------------- affichage --

/** Forme factorisée lisible : « 10·(1+4·p)/[p·(1+5·p)·(1+p)²] ». */
export function idSpecToString(spec: IdSpec): string {
  const brk = (b: IdBreak) => {
    const tau = 1 / b.w;
    const s = `(1+${Math.abs(tau - 1) < 1e-9 ? '' : fmtNum(tau) + '·'}p)`;
    return b.mult === 2 ? `${s}²` : s;
  };
  const zeros = spec.breaks.filter((b) => b.kind === 'zero').sort((a, b) => a.w - b.w);
  const poles = spec.breaks.filter((b) => b.kind === 'pole').sort((a, b) => a.w - b.w);
  const num: string[] = Math.abs(spec.K - 1) < 1e-9 ? [] : [fmtNum(Math.abs(spec.K))];
  for (const z of zeros) num.push(brk(z));
  const den: string[] = spec.alpha === 0 ? [] : spec.alpha === 1 ? ['p'] : ['p²'];
  for (const p of poles) den.push(brk(p));
  if (!den.length) return num.join('·') || '1';
  if (!num.length) return `1/[${den.join('·')}]`;
  return `${num.join('·')}/[${den.join('·')}]`;
}

/** FTBO réelle correspondante (pour l'étude, les marges, les tests). */
export function idSpecToTF(spec: IdSpec): TF {
  let G = TF.K(spec.K);
  for (let i = 0; i < spec.alpha; i++) G = G.series(TF.integrator());
  for (const b of spec.breaks) {
    // 1/(1+p/ω) = ω/(ω+p) ; (1+p/ω) = (ω+p)/ω
    let brick = b.kind === 'pole' ? new TF([b.w], [b.w, 1]) : new TF([b.w, 1], [b.w]);
    if (b.mult === 2) brick = brick.series(brick);
    G = G.series(brick);
  }
  return G;
}

// ------------------------------------------------------------- comparateur --

/** Tolérance sur les cassures : ±0,05 décade (±12 %). */
export const ID_TOL_DEC = 0.05;
/** Tolérance sur le gain : ±1 dB. */
export const ID_TOL_K_DB = 1.0;

export interface IdVerdict {
  kOk: boolean;
  kMsg: string;
  alphaOk: boolean;
  alphaMsg: string;
  /** Verdict par cassure saisie (même ordre que la réponse). */
  breakOks: boolean[];
  breakMsgs: string[];
  /** Cassures de la vérité non retrouvées. */
  missing: IdBreak[];
  matched: number;
  truthCount: number;
  score: number;
  perfect: boolean;
}

function brkStr(b: IdBreak): string {
  return `ω = ${fmtNum(b.w)} rad/s (${b.kind === 'pole' ? 'pôle' : 'zéro'}${b.mult === 2 ? ' ×2' : ''})`;
}

/**
 * Compare la réponse à la vérité (tolérances d'examen) :
 *  - K : ±1 dB ; α : exact ;
 *  - chaque cassure : genre + multiplicité exacts, ω à ±0,05 décade ;
 *  - score = 30 % K + 30 % α + 40 % cassures (appariées / max(vérité, réponse)).
 */
export function compareIdAnswers(truth: IdSpec, ans: IdAnswer): IdVerdict {
  const tK = Math.abs(truth.K);
  const aK = Math.abs(ans.K);
  const kErrDb = isFinite(aK) && aK > 0 ? Math.abs(20 * Math.log10(aK / tK)) : Infinity;
  const kOk = kErrDb <= ID_TOL_K_DB + 1e-9;
  const alphaOk = ans.alpha === truth.alpha;

  const tBr = [...truth.breaks].sort((a, b) => a.w - b.w);
  const aBr = ans.breaks.filter((b) => isFinite(b.w) && b.w > 0).sort((a, b) => a.w - b.w);
  const used = tBr.map(() => false);
  const breakOks: boolean[] = [];
  // appariement glouton croissant : genre + multiplicité exacts, ±0,05 décade
  for (const a of aBr) {
    let hit = false;
    for (let i = 0; i < tBr.length; i++) {
      if (used[i]) continue;
      if (tBr[i].kind !== a.kind || tBr[i].mult !== a.mult) continue;
      if (Math.abs(Math.log10(a.w / tBr[i].w)) <= ID_TOL_DEC + 1e-12) {
        used[i] = true;
        hit = true;
        break;
      }
    }
    breakOks.push(hit);
  }
  const missing = tBr.filter((_, i) => !used[i]);
  const matched = used.filter(Boolean).length;
  const denom = Math.max(tBr.length, aBr.length);
  const breaksScore = denom === 0 ? 1 : matched / denom;
  const score = Math.round(100 * (0.3 * (kOk ? 1 : 0) + 0.3 * (alphaOk ? 1 : 0) + 0.4 * breaksScore));
  const perfect = kOk && alphaOk && matched === tBr.length && aBr.length === tBr.length;

  const kMsg =
    !(aK > 0) || !isFinite(aK)
      ? `gain illisible — K = ${fmtNum(tK)}`
      : kOk
        ? `K = ${fmtNum(tK)} ✓ (écart ${fmtNum(kErrDb)} dB ≤ 1 dB)`
        : `K = ${fmtNum(tK)} — vous avez lu ${fmtNum(aK)} (écart ${fmtNum(kErrDb)} dB > 1 dB)`;
  const alphaMsg = alphaOk
    ? `classe α = ${truth.alpha} ✓ (${-20 * truth.alpha} dB/déc en BF)`
    : `classe α = ${truth.alpha} — vous avez lu α = ${ans.alpha} (pente BF = −20·α dB/déc)`;
  const breakMsgs = aBr.map((b, j) =>
    breakOks[j]
      ? `${brkStr(b)} ✓ (±0,05 décade)`
      : `${brkStr(b)} ✗ — aucune correspondance (genre, multiplicité ou ±0,05 décade)`,
  );

  return { kOk, kMsg, alphaOk, alphaMsg, breakOks, breakMsgs, missing, matched, truthCount: tBr.length, score, perfect };
}
