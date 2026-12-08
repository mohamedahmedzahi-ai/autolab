/**
 * AutoLab — Correcteurs (ÉTAPE 5)
 * Cours de Pr. Chatti (INSAT) — polycopié « Correcteurs » (actions P-I-D,
 * structures parallèle / série / mixte, α = (Ti+Td)/Ti), TD n°4 (Série 4 :
 * mφ imposée, compensation de pôle) et cahier d'exercices (synthèse PI par
 * placement de pôles, moteur asservi en vitesse).
 *
 * Toutes les valeurs de vérification viennent du cours :
 *   - TD n°4 Ex1 : mφ = 45° → ω₀ = 7,1 rad/s, k = 0,75 ; D% = 20 % → m = 0,456 → K = 0,44
 *   - TD n°4 Ex2 : Ti = 1 (compensation), ω₀′ = 8 rad/s, K₂ = 11,31
 *   - Cahier : pôles doubles à −5 → kp = 8,8, Ti = 0,35 ; m = 0,7, ω₀ = 10 → kp = 12,8, Ti = 0,128 ;
 *     pôles −2,5 et −15 → kp = 16,3, Ti = 0,435
 */
import { TF } from './tf';
import { unwrapDeg, margins } from './freq';
import { criticalK } from './routh';
import { simulateStep } from './time';
import type { Point } from './time';

/* ============================ État du correcteur ============================ */

export type CorrStructure = 'aucun' | 'P' | 'I' | 'PI' | 'PD' | 'PID' | 'avance' | 'retard';
export type PidForm = 'mixte' | 'serie' | 'parallele';

export interface CorrecteurState {
  structure: CorrStructure;
  /** Structure interne du PID (polycopié p. 13-14). */
  pidForm: PidForm;
  /** Gr — gain (kp dans le manuscrit PI). */
  gr: number;
  /** Ti (s) — constante de temps d'action intégrale. */
  ti: number;
  /** Td (s) — constante de temps d'action dérivée. */
  td: number;
  /** a du correcteur avance/retard de phase (1+a·T·p)/(1+T·p). */
  aPh: number;
  /** T (s) du correcteur avance/retard de phase. */
  tPh: number;
}

export const CORRECTEUR_DEFAUT: CorrecteurState = {
  structure: 'aucun',
  pidForm: 'mixte',
  gr: 1,
  ti: 1,
  td: 0.1,
  aPh: 4,
  tPh: 0.5,
};

/** Construit C(p) d'après la structure (null si « aucun »). */
export function buildCorrecteur(c: CorrecteurState): TF | null {
  const { gr, ti, td, aPh, tPh } = c;
  switch (c.structure) {
    case 'aucun':
      return null;
    case 'P':
      return TF.K(gr);
    case 'I':
      return new TF([1], [0, ti]); // 1/(Ti·p)
    case 'PI':
      // kp·(1 + 1/(Ti·p)) = Gr·(1 + Ti·p)/(Ti·p)  — l'écriture du manuscrit
      return new TF([gr, gr * ti], [0, ti]);
    case 'PD':
      return new TF([gr, gr * td], [1]); // Gr·(1 + Td·p)
    case 'PID':
      if (c.pidForm === 'mixte')
        // Gr·(1 + 1/(Ti·p) + Td·p) = Gr·(1 + Ti·p + Ti·Td·p²)/(Ti·p) — la plus utilisée (polycopié)
        return new TF([gr, gr * ti, gr * ti * td], [0, ti]);
      if (c.pidForm === 'serie')
        // Gr·(1 + 1/(Ti·p))·(1 + Td·p) = Gr·(1 + (Ti+Td)·p + Ti·Td·p²)/(Ti·p)
        // avec le coefficient d'interaction α = (Ti + Td)/Ti
        return new TF([gr, gr * (ti + td), gr * ti * td], [0, ti]);
      // parallèle : Gr + 1/(Ti·p) + Td·p
      return TF.K(gr).plus(new TF([1], [0, ti])).plus(new TF([0, td], [1]));
    case 'avance':
    case 'retard':
      // (1 + a·T·p)/(1 + T·p) — a > 1 : avance (examen 2019) ; a < 1 : retard
      return new TF([1, aPh * tPh], [1, tPh]);
  }
}

export function correcteurLabel(c: CorrecteurState): string {
  switch (c.structure) {
    case 'aucun':
      return 'aucun';
    case 'P':
      return 'P';
    case 'I':
      return 'I';
    case 'PI':
      return 'PI';
    case 'PD':
      return 'PD';
    case 'PID':
      return `PID (${c.pidForm})`;
    case 'avance':
      return 'avance de phase';
    case 'retard':
      return 'retard de phase';
  }
}

/** Formule littérale de C(p), notations M. Chatti. */
export function correcteurFormule(c: CorrecteurState): string {
  const f = (x: number) => String(Math.round(x * 1000) / 1000).replace('.', ',');
  switch (c.structure) {
    case 'aucun':
      return 'C(p) = 1';
    case 'P':
      return `C(p) = ${f(c.gr)}`;
    case 'I':
      return `C(p) = 1/(${f(c.ti)}·p)`;
    case 'PI':
      return `C(p) = ${f(c.gr)}·(1 + ${f(c.ti)}·p)/(${f(c.ti)}·p) — kp·(1 + 1/(Ti·p))`;
    case 'PD':
      return `C(p) = ${f(c.gr)}·(1 + ${f(c.td)}·p)`;
    case 'PID':
      if (c.pidForm === 'mixte')
        return `C(p) = ${f(c.gr)}·(1 + 1/(${f(c.ti)}·p) + ${f(c.td)}·p)`;
      if (c.pidForm === 'serie')
        return `C(p) = ${f(c.gr)}·(1 + 1/(${f(c.ti)}·p))·(1 + ${f(c.td)}·p) — α = ${f((c.ti + c.td) / c.ti)}`;
      return `C(p) = ${f(c.gr)} + 1/(${f(c.ti)}·p) + ${f(c.td)}·p`;
    case 'avance':
    case 'retard':
      return `C(p) = (1 + ${f(c.aPh)}·${f(c.tPh)}·p)/(1 + ${f(c.tPh)}·p)`;
  }
}

/* ============================ Synthèses du cours ============================ */

/** Pôle dominant réel négatif (le plus lent) → son τ, pour la compensation Ti = τ. */
export function dominantPoleTau(G: TF): { tau: number; pole: number } | null {
  const poles = G.poles.filter(
    (p) => p.re < -1e-9 && Math.abs(p.im) < 1e-6 * Math.max(1, Math.abs(p.re)),
  );
  if (!poles.length) return null;
  let best = poles[0];
  for (const p of poles) if (p.re > best.re) best = p; // le plus lent = le plus proche de l'axe
  return { tau: -1 / best.re, pole: best.re };
}

function argDeg(L: TF, w: number): number {
  const v = L.evalJw(w);
  return (Math.atan2(v.im, v.re) * 180) / Math.PI;
}

/** Phase continue proche d'une référence (levée d'ambiguïté ±360°). */
function argCont(L: TF, w: number, ref: number): number {
  let a = argDeg(L, w);
  while (a > ref + 180) a -= 360;
  while (a <= ref - 180) a += 360;
  return a;
}

export interface MphiResult {
  /** Gain du correcteur (Gr = kp). */
  k: number;
  /** Pulsation de traversée obtenue. */
  w0: number;
  /** Phase (dépliée) de L(jω₀). */
  argAt: number;
  /** Module de L(jω₀). */
  modAt: number;
}

/**
 * mφ imposée (méthode du TD n°4) : chercher ω₀ tel que
 * arg L(jω₀) = −180° + mφ, puis |C·L(jω₀)| = 1 → k = 1/|L(jω₀)|.
 * L = G (correcteur P) ou PI(Ti=τ)·G (PI compensé).
 */
export function syntheseMphi(L: TF, mphiDeg = 45, wLo = 1e-3, wHi = 1e7): MphiResult | null {
  const target = -180 + mphiDeg;
  const n = 600;
  const ws: number[] = [];
  for (let i = 0; i <= n; i++) ws.push(wLo * Math.pow(wHi / wLo, i / n));
  const ph = unwrapDeg(ws.map((w) => argDeg(L, w)));
  let i0 = -1;
  for (let i = 0; i < n; i++) {
    if (ph[i] >= target && ph[i + 1] < target) {
      i0 = i;
      break;
    }
  }
  if (i0 < 0) return null; // mφ inatteignable (ex. 1ᵉʳ ordre : phase > −90°)
  // dichotomie sur ω
  let a = ws[i0];
  let b = ws[i0 + 1];
  let fa = ph[i0];
  for (let it = 0; it < 70; it++) {
    const mid = Math.sqrt(a * b); // géométrique
    const fm = argCont(L, mid, fa);
    if (fm >= target) {
      a = mid;
      fa = fm;
    } else {
      b = mid;
    }
  }
  const w0 = Math.sqrt(a * b);
  const val = L.evalJw(w0);
  const mod = Math.hypot(val.re, val.im);
  if (!isFinite(mod) || mod < 1e-12) return null;
  return { k: 1 / mod, w0, argAt: argCont(L, w0, fa), modAt: mod };
}

/** D% → m : D% = 100·e^{−πm/√(1−m²)} ⇒ m = L/√(π² + L²), L = ln(100/D%). */
export function mFromDpct(dPct: number): number {
  const L = Math.log(100 / Math.min(Math.max(dPct, 0.01), 99.99));
  return L / Math.sqrt(Math.PI * Math.PI + L * L);
}

/* ---------- mesure numérique du dépassement (pour le D% imposé) ---------- */

function overshootPct(G: TF, kp: number): number {
  const T = TF.K(kp).series(G).feedback();
  const poles = T.poles;
  if (poles.some((p) => p.re >= -1e-9)) return 1e6; // instable → divergent
  const taus = poles.filter((p) => p.re < -1e-9).map((p) => 1 / Math.abs(p.re));
  const tauDom = taus.length ? Math.max(...taus) : 1;
  const tMax = Math.min(Math.max(5 * tauDom, 0.5), 400);
  // simulateStep borne son pas aux pôles rapides (cf. WORKLOG 4.f)
  const pts = simulateStep(T, tMax, 700, 1);
  const yFinal = pts[pts.length - 1].y;
  let yMax = -Infinity;
  for (const p of pts) if (p.y > yMax) yMax = p.y;
  if (Math.abs(yFinal) < 1e-9) return yMax > 1e-6 ? 1e6 : 0;
  return yMax > yFinal ? ((yMax - yFinal) / Math.abs(yFinal)) * 100 : 0;
}

export interface GainAmortissement {
  kp: number;
  methode: 'identification' | 'numerique';
}

/**
 * Gain du correcteur P pour D% imposé.
 * Méthode du cours (TD n°4 Ex1) : D% → m, puis identification de
 * D(p) = p² + (a1/a2)·p + (a0 + kp·b0)/a2  à  p² + 2mω₀p + ω₀²  (FTBF d'ordre 2).
 * Sinon : recherche numérique du kp qui donne le dépassement mesuré.
 */
export function gainPourAmortissement(G: TF, m: number): GainAmortissement | null {
  if (!(m > 0) || m >= 1) m = Math.min(Math.max(m, 0.02), 0.999);
  const target = 100 * Math.exp((-Math.PI * m) / Math.sqrt(1 - m * m));
  // 1) identification exacte (méthode du cours)
  if (G.delay < 1e-12 && G.den.length === 3 && G.num.length === 1) {
    const [a0, a1, a2] = G.den;
    const b0 = G.num[0];
    if (Math.abs(b0) > 1e-12 && a2 > 1e-12 && a1 > 1e-12) {
      const w0 = a1 / (2 * a2 * m);
      const kp = (a2 * w0 * w0 - a0) / b0;
      if (isFinite(kp) && kp > 0 && kp < 1e12) return { kp, methode: 'identification' };
    }
  }
  // 2) numérique : dichotomie sur le D% mesuré (D% croît généralement avec kp)
  const kTop = Math.min(criticalK(G) ?? 1e6, 1e9);
  if (!(kTop > 0) || !isFinite(kTop)) return null;
  let lo = Math.min(1e-4, kTop * 1e-6); // D%(lo) ~ 0
  let hi = kTop * 0.999;
  let dHi = overshootPct(G, hi);
  if (dHi < target) return null; // même au bord de l'instabilité : D% non atteint
  for (let it = 0; it < 48; it++) {
    const mid = Math.sqrt(lo * hi);
    if (overshootPct(G, mid) < target) lo = mid;
    else hi = mid;
  }
  const kp = Math.sqrt(lo * hi);
  if (!isFinite(kp) || kp <= 0) return null;
  return { kp, methode: 'numerique' };
}

/* ============================ Placement de pôles ============================ */

export interface PlacementResult {
  kp: number;
  ti?: number;
  td?: number;
  /** D(p) monique obtenu : p² + d1·p + d0 (identification à p² + 2mω₀p + ω₀²). */
  d1: number;
  d0: number;
}

/**
 * Placement de pôles PI (cahier d'exercices — moteur asservi en vitesse).
 * Éligible : G = b0/(a0 + a1·p). D(p) = Ti·p·(a0+a1p) + kp(1+Ti·p)·b0, monique :
 *   p² + (a0 + kp·b0)/a1 · p + kp·b0/(a1·Ti)  ≡  p² + 2mω₀·p + ω₀²
 *   ⇒ kp = (2mω₀·a1 − a0)/b0  ;  Ti = kp·b0/(a1·ω₀²)
 * (cahier : pôles doubles à −5 → kp = 8,8, Ti = 0,35 ; m = 0,7, ω₀ = 10 → kp = 12,8, Ti = 0,128.)
 */
export function placementPI(G: TF, m: number, w0: number): PlacementResult | null {
  if (G.delay > 1e-12) return null;
  if (G.den.length !== 2 || G.num.length !== 1) return null;
  const [a0, a1] = G.den;
  const b0 = G.num[0];
  if (Math.abs(b0) < 1e-12 || a1 <= 1e-12) return null;
  const kp = (2 * m * w0 * a1 - a0) / b0;
  const ti = (kp * b0) / (a1 * w0 * w0);
  if (!isFinite(kp) || !isFinite(ti) || kp <= 0 || ti <= 0) return null;
  return { kp, ti, d1: (a0 + kp * b0) / a1, d0: (kp * b0) / (a1 * ti) };
}

/**
 * Placement de pôles PD (même identification, FTBO d'ordre 2, B constant) :
 *   D(p) = A + kp(1+Td·p)·b0, monique : p² + (a1+kp·Td·b0)/a2 · p + (a0+kp·b0)/a2
 *   ⇒ kp = (ω₀²·a2 − a0)/b0  ;  Td = (2mω₀·a2 − a1)/(kp·b0)
 */
export function placementPD(G: TF, m: number, w0: number): PlacementResult | null {
  if (G.delay > 1e-12) return null;
  if (G.den.length !== 3 || G.num.length !== 1) return null;
  const [a0, a1, a2] = G.den;
  const b0 = G.num[0];
  if (Math.abs(b0) < 1e-12 || a2 <= 1e-12) return null;
  const kp = (a2 * w0 * w0 - a0) / b0;
  if (!isFinite(kp) || kp <= 0) return null;
  const td = (2 * m * w0 * a2 - a1) / (kp * b0);
  if (!isFinite(td) || td <= 0) return null;
  return { kp, td, d1: (a1 + kp * td * b0) / a2, d0: (a0 + kp * b0) / a2 };
}

/* ============================ Avance / retard de phase ============================ */

/** Éligibilité structurelle au placement PI (FTBO b₀/(a₀+a₁p), sans retard) — pour l'UI. */
export function eligiblePI(G: TF): boolean {
  return (
    G.delay < 1e-12 &&
    G.den.length === 2 &&
    G.num.length === 1 &&
    Math.abs(G.num[0]) > 1e-12 &&
    G.den[1] > 1e-12
  );
}

/** Éligibilité structurelle au placement PD (FTBO d'ordre 2, B constant, sans retard) — pour l'UI. */
export function eligiblePD(G: TF): boolean {
  return (
    G.delay < 1e-12 &&
    G.den.length === 3 &&
    G.num.length === 1 &&
    Math.abs(G.num[0]) > 1e-12 &&
    G.den[2] > 1e-12
  );
}

/** Avance : φmax = arcsin((a−1)/(a+1)) à ωmax = 1/(T·√a) (a > 1). */
export function avancePhimax(a: number): number {
  return (Math.asin((a - 1) / (a + 1)) * 180) / Math.PI;
}

export function avanceWmax(a: number, t: number): number {
  return 1 / (t * Math.sqrt(a));
}

/** Inverse : a de l'avance depuis φmax — a = (1+sin φmax)/(1−sin φmax). */
export function avanceFromPhi(phiDeg: number): number {
  const s = Math.sin((phiDeg * Math.PI) / 180);
  return (1 + s) / (1 - s);
}

/* ============ Recette n°7 — synthèse guidée de l'avance de phase (annales
 * 2010/2016/2019 : « εv ≤ 0,1 ⟹ K ; compenser le pôle à 1/2 ; a = 10, T = 0,05 »)
 *  L'exercice : G = K/[p(p+2)] = (K/2)·1/[p(1+0,5p)] :
 *  1. K depuis εv : Kv = K/2 ≥ 1/εv ⟹ K = 20 ;
 *  2. compenser le pôle : le zéro (1+aT·p) du correcteur annule (1+τ·p) ⟹ aT = τ = 0,5 ;
 *  3. la boucle devient FTBO = Kv/[p(1+T·p)] ⟹ FTBF : T·p² + p + Kv ⟹
 *     m = 1/(2·√(Kv·T)) ⟹ T = 1/(4m²·Kv) (m = √2/2 ⟹ T = 0,05) ;
 *  4. a = aT/T = 0,5/0,05 = 10 ;
 *  5. vérifier : ωc(K) = 4,25 rad/s ; mφ avant ≈ 25°, après ≈ 65° ; BF 2ᵉ ordre. ============ */

/** Fenêtre de marges autour des cassures de L. */
function wRangeOf(L: TF): [number, number] {
  const cs = [...L.poles, ...L.zeros]
    .map((z) => Math.hypot(z.re, z.im))
    .filter((w) => w > 1e-9 && isFinite(w));
  if (!cs.length) return [1e-2, 1e2];
  return [Math.max(Math.min(...cs) / 20, 1e-5), Math.min(Math.max(...cs) * 20, 1e6)];
}

/** Kv = lim p·G(p) (classe 1) — analytique : num(0)/D(0) où den = p·D(p). */
export function kvOf(G: TF): number | null {
  if (G.classe !== 1 || G.num.length === 0 || Math.abs(G.den[1]) < 1e-12) return null;
  const kv = Math.abs(G.num[0] / G.den[1]);
  return isFinite(kv) && kv > 0 ? kv : null;
}

export interface AvanceSynthese {
  /* Étape 1 — précision */
  /** Kv de la FTBO courante (classe 1 ; null si classe ≠ 1). */
  kv: number | null;
  /** εv = 1/Kv. */
  ev: number | null;
  /** Kv requis par le cahier = 1/εv*. */
  kvRequis: number;
  /** Multiplicateur du gain à appliquer (≥ 1 ; 1 = précision déjà tenue). */
  kMult: number;
  /* Étape 2 — compensation */
  /** aT = τ du pôle à compenser (suggestion : pôle réel le plus lent). */
  aT: number | null;
  /** Le pôle compensé (rad/s). */
  poleComp: number | null;
  /* Étape 3 — a : méthode du corrigé (identification 2ᵉ ordre) */
  /** Éligible : classe 1 + un seul pôle réel + pas de zéro ⟹ FTBO réduite à
   *  Kv/[p(1+Tp)] après compensation — la FTBF est un 2ᵉ ordre exact. */
  eligibleIdentification: boolean;
  /** a = aT/T. */
  a: number | null;
  /** T = 1/(4m²·Kv). */
  t: number | null;
  /* Étape 3 bis — formule générale du cours */
  /** mφ de la FTBO avec le gain réglé (avant correction). */
  mphiAvant: number | null;
  /** φmax = mφ* − mφ avant + sécurité. */
  phiMax: number | null;
  /** a = (1+sin φmax)/(1−sin φmax). */
  aFormule: number | null;
  /* Étape 5 — vérification (avec le C(p) du mode identification si éligible) */
  /** ωc avant correction (gain réglé). */
  wc: number | null;
  /** mφ après correction. */
  mphiApres: number | null;
  /** FTBF canonique (si 2ᵉ ordre) : m. */
  bfM: number | null;
  /** FTBF canonique : ω₀. */
  bfW0: number | null;
}

/**
 * Les 5 étapes de la recette de l'avance de phase, calculées sur G.
 * Retourne null si G a un retard (Routh/marges hors méthode du cours) ou si
 * aucun pôle réel n'est compensable.
 */
export function syntheseAvance(
  G: TF,
  opts: { evCible?: number; mCible?: number; mphiCible?: number; secuDeg?: number } = {},
): AvanceSynthese | null {
  if (G.delay > 1e-9) return null;
  const evC = Math.min(Math.max(opts.evCible ?? 0.1, 1e-3), 10);
  const m = Math.min(Math.max(opts.mCible ?? Math.SQRT1_2, 0.05), 0.95);
  const mphiC = Math.min(Math.max(opts.mphiCible ?? 45, 10), 85);
  const secu = Math.min(Math.max(opts.secuDeg ?? 5, 0), 20);

  /* Étape 1 — précision */
  const kv = kvOf(G);
  const kvRequis = 1 / evC;
  const kMult = kv === null ? 1 : Math.max(1, kvRequis / kv);
  const ev = kv !== null ? 1 / kv : null;

  /* Étape 2 — pôle à compenser (suggestion : le plus lent des pôles réels) */
  const dom = dominantPoleTau(G);
  const aT = dom?.tau ?? null;
  const poleComp = dom ? dom.pole : null;
  if (aT === null) return null;

  /* Étape 3 — éligibilité à l'identification 2ᵉ ordre : classe 1, un seul
     pôle (réel, hors origine), pas de zéro, pas de retard. */
  const realPoles = G.poles.filter(
    (p) =>
      Math.abs(p.re) > 1e-7 &&
      p.re < -1e-7 &&
      Math.abs(p.im) < 1e-6 * Math.max(1, Math.abs(p.re)),
  );
  const otherPoles = G.poles.filter(
    (p) => Math.abs(p.re) > 1e-7 || Math.abs(p.im) > 1e-7,
  );
  const eligible =
    G.classe === 1 &&
    G.num.length === 1 &&
    realPoles.length === 1 &&
    otherPoles.length === 1 &&
    Math.abs(G.num[0]) > 1e-12;

  /* identification : FTBO réduite = Kv/[p(1+Tp)] ⟹ m = 1/(2√(Kv·T)) */
  let a: number | null = null;
  let t: number | null = null;
  if (eligible && kv !== null) {
    const kvFinal = kv * kMult;
    t = 1 / (4 * m * m * kvFinal);
    a = aT / t;
  }

  /* formule générale : φmax = mφ* − mφ(K·G) + sécurité */
  const Gk = TF.K(kMult).series(G);
  const [wLo, wHi] = wRangeOf(Gk);
  const margAvant = margins(Gk, wLo, wHi, 6000);
  const mphiAvant = margAvant.mPhiDeg;
  const phiMax =
    mphiAvant !== null ? mphiC - mphiAvant + secu : null;
  const aFormule =
    phiMax !== null && phiMax > 0 && phiMax < 85 ? avanceFromPhi(phiMax) : null;

  /* Étape 5 — vérification avec le C(p) calculé (mode identification si éligible) */
  let mphiApres: number | null = null;
  let bfM: number | null = null;
  let bfW0: number | null = null;
  const aVerif = a ?? aFormule;
  const tVerif = t ?? (aVerif !== null ? aT / aVerif : null);
  if (aVerif !== null && tVerif !== null && tVerif > 0) {
    const C = new TF([1, aT], [1, tVerif]); // (1+aT·p)/(1+T·p)
    const Lap = C.series(Gk);
    const [wLoA, wHiA] = wRangeOf(Lap);
    mphiApres = margins(Lap, wLoA, wHiA, 6000).mPhiDeg;
    // FTBF : le pôle compensé reste symboliquement (pas de simplification
    // polynomiale) — lire la paire complexe dominante : m = |Re|/ω₀, ω₀ = |p|.
    // (l'exercice du DS : −10±j10 ⟹ m = √2/2, ω₀ = √200 = 14,1 rad/s)
    const bfPoles = Lap.feedback().poles.filter(
      (p) => Math.abs(p.im) > 1e-7 && p.re < -1e-9,
    );
    if (bfPoles.length) {
      const domPair = bfPoles.reduce((x, y) => (Math.abs(x.re) <= Math.abs(y.re) ? x : y));
      bfW0 = Math.hypot(domPair.re, domPair.im);
      bfM = Math.abs(domPair.re) / bfW0;
    }
  }

  return {
    kv,
    ev,
    kvRequis,
    kMult,
    aT,
    poleComp,
    eligibleIdentification: eligible,
    a,
    t,
    mphiAvant,
    phiMax,
    aFormule,
    wc: margAvant.wGain,
    mphiApres,
    bfM,
    bfW0,
  };
}
