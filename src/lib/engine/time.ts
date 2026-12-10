/**
 * AutoLab — Analyse temporelle
 * Réponses indicielle / rampe ; 1ᵉʳ et 2ᵉ ordre exacts (formules du cours,
 * y compris les 3 régimes du 2ᵉ ordre) + simulation numérique RK4 général.
 * Automatique Continue — cours de Pr. Chatti (INSAT)
 */
import { TF } from './tf';
import { Poly, pRoots } from './poly';

export interface Point {
  t: number;
  y: number;
}

export type Regime = 'pseudo' | 'critique' | 'aperiodique';

export function regimeOf(m: number): Regime {
  if (m < 1 - 1e-9) return 'pseudo';
  if (m > 1 + 1e-9) return 'aperiodique';
  return 'critique';
}

// ---------- 1ᵉʳ ordre : s(t) = K·E·(1 − e^{−t/τ}) ----------

/** Réponse indicielle d'un 1ᵉʳ ordre (entrée échelon E). */
export function step1st(K: number, tau: number, tMax: number, n = 400, E = 1): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (tMax * i) / n;
    pts.push({ t, y: K * E * (1 - Math.exp(-t / tau)) });
  }
  return pts;
}

/** Réponse à une rampe E·t d'un 1ᵉʳ ordre : s(t) = K·E·(t − τ + τ·e^{−t/τ}). */
export function ramp1st(K: number, tau: number, tMax: number, n = 400, E = 1): Point[] {
  const pts: Point[] = [];
  for (let i = 0; i <= n; i++) {
    const t = (tMax * i) / n;
    pts.push({ t, y: K * E * (t - tau + tau * Math.exp(-t / tau)) });
  }
  return pts;
}

// ---------- 2ᵉ ordre exact — les 3 régimes (formules du cours) ----------

/**
 * Réponse indicielle d'un 2ᵉ ordre canonique H = K/(1 + 2mp/ω₀ + p²/ω₀²).
 *
 * m < 1 (pseudo-périodique) :
 *   s(t) = K·E·[1 − e^{−mω₀t}/√(1−m²) · sin(ω₀√(1−m²)·t + φ)],  φ = arccos(m)
 * m = 1 (critique) :
 *   s(t) = K·E·[1 − (1 + ω₀t)·e^{−ω₀t}]
 * m > 1 (apériodique — formule en sh/ch, façon M. Chatti) :
 *   s(t) = K·E·[1 − e^{−mω₀t}·(ch(ω₀√(m²−1)·t) + (m/√(m²−1))·sh(ω₀√(m²−1)·t))]
 */
export function step2nd(K: number, m: number, w0: number, tMax: number, n = 600, E = 1): Point[] {
  const pts: Point[] = [];
  const reg = regimeOf(m);
  const KE = K * E;
  for (let i = 0; i <= n; i++) {
    const t = (tMax * i) / n;
    let s: number;
    if (reg === 'pseudo') {
      const r = Math.sqrt(1 - m * m);
      const phi = Math.acos(m);
      s = KE * (1 - (Math.exp(-m * w0 * t) / r) * Math.sin(w0 * r * t + phi));
    } else if (reg === 'critique') {
      s = KE * (1 - (1 + w0 * t) * Math.exp(-w0 * t));
    } else {
      const r = Math.sqrt(m * m - 1);
      s =
        KE *
        (1 -
          Math.exp(-m * w0 * t) *
            (Math.cosh(w0 * r * t) + (m / r) * Math.sinh(w0 * r * t)));
    }
    pts.push({ t, y: s });
  }
  return pts;
}

/** Réponse à une rampe E·t d'un 2ᵉ ordre : intégrale de la réponse indicielle (trapèzes). */
export function ramp2nd(K: number, m: number, w0: number, tMax: number, n = 1200, E = 1): Point[] {
  const step = step2nd(K, m, w0, tMax, n, E);
  const pts: Point[] = [{ t: 0, y: 0 }];
  for (let i = 1; i <= n; i++) {
    const h = step[i].t - step[i - 1].t;
    pts.push({
      t: step[i].t,
      y: pts[i - 1].y + (h * (step[i].y + step[i - 1].y)) / 2,
    });
  }
  return pts;
}

// ---------- Performances du 2ᵉ ordre (indicielle) ----------

export interface Metrics2nd {
  regime: Regime;
  /** Dépassement D% = 100·e^{−πm/√(1−m²)} (pseudo-périodique uniquement). */
  Dpct: number | null;
  /** Instant du 1ᵉʳ dépassement t₁ = π/(ω₀√(1−m²)). */
  t1: number | null;
  /** Pseudo-période Tp = 2π/(ω₀√(1−m²)) = 2·t₁. */
  Tp: number | null;
  /** Temps de réponse à 5 % : dernier t tel que |s(t) − K| ≥ 5 %·K (numérique). */
  tr5: number;
  /** Approximation du cours : t_r ≈ 3/(m·ω₀). */
  tr5Approx: number | null;
  /** Valeur du 1ᵉʳ dépassement s(t₁). */
  sPeak: number | null;
}

export function metrics2nd(K: number, m: number, w0: number): Metrics2nd {
  const reg = regimeOf(m);
  const tr5Approx = m > 0 ? 3 / (m * w0) : null;
  if (reg === 'pseudo') {
    const r = Math.sqrt(1 - m * m);
    const D = 100 * Math.exp((-Math.PI * m) / r);
    const t1 = Math.PI / (w0 * r);
    return {
      regime: reg,
      Dpct: D,
      t1,
      Tp: 2 * t1,
      tr5: numericTr5(K, m, w0),
      tr5Approx,
      sPeak: K * (1 + D / 100),
    };
  }
  return {
    regime: reg,
    Dpct: null,
    t1: null,
    Tp: null,
    tr5: numericTr5(K, m, w0),
    tr5Approx,
    sPeak: null,
  };
}

/** Temps de réponse à 5 % calculé numériquement (dernier instant hors bande ±5 %). */
function numericTr5(K: number, m: number, w0: number): number {
  const tMax = Math.max(20 / (m * w0 + 1e-9), 30 / w0);
  const s = step2nd(K, m, w0, tMax, 3000);
  const band = 0.05 * Math.abs(K);
  let tr = 0;
  for (const pt of s) {
    if (Math.abs(pt.y - K) >= band) tr = pt.t;
  }
  // si jamais entré dans la bande (système très lent), renvoyer tMax
  return tr > 0 ? tr : tMax;
}

// ---------- Simulation numérique générale (RK4) ----------

/**
 * Réponse indicielle d'une FT quelconque par RK4 (forme d'état compagne),
 * RETARD DE TRANSPORT COMPRIS : la sortie reste nulle pendant Tr (temps de
 * vol du transport), puis suit exactement la réponse sans retard — car pour
 * un échelon, e^{−Tr·p}·G(p) répond comme G(p) à l'échelon retardé de Tr.
 * Utile pour les FT non canoniques : MCC complet, systèmes avec correcteur…
 */
export function simulateStep(tf: TF, tMax: number, n = 1200, E = 1): Point[] {
  if (!(tMax > 0) || !(n > 0)) return [{ t: 0, y: 0 }];
  const Tr = Math.max(0, tf.delay);
  if (Tr >= tMax) {
    // le front de l'échelon n'arrive pas dans l'horizon : sortie nulle partout
    return Array.from({ length: n + 1 }, (_, i) => ({ t: (tMax * i) / n, y: 0 }));
  }
  if (Tr > 0) {
    // phase 1 — transport pur : sortie plate à zéro sur [0, Tr] (n1 points)
    const n1 = Math.max(1, Math.min(n - 1, Math.floor((n * Tr) / tMax + 1e-9)));
    const head: Point[] = [];
    for (let i = 0; i < n1; i++) head.push({ t: (Tr * i) / n1, y: 0 });
    // phase 2 — l'échelon est vu à t = Tr : RK4 depuis l'état nul x(Tr) = 0
    return head.concat(rk4Step(tf, Tr, tMax, n - n1, E));
  }
  return rk4Step(tf, 0, tMax, n, E);
}

/** Cœur RK4 : réponse à l'échelon E de la FT SANS retard, sur [tStart, tEnd]. */
function rk4Step(tf: TF, tStart: number, tEnd: number, n: number, E: number): Point[] {
  const dur = tEnd - tStart;
  const d = [...tf.den];
  const dn = d[d.length - 1];
  const den = d.map((c) => c / dn); // monique
  const nb = [...tf.num];
  const num = nb.map((c) => c / dn);
  const N = den.length - 1; // ordre

  if (N === 0) {
    // gain pur
    const y0 = (num[0] ?? 0) * E;
    return Array.from({ length: n + 1 }, (_, i) => ({ t: tStart + (dur * i) / n, y: y0 }));
  }

  // forme compagne : x' = A x + B u, y = C x + D u
  const a = den.slice(0, N); // [d0..d_{N-1}] (signes −)
  const bFull = [...num, ...new Array(Math.max(0, N + 1 - num.length)).fill(0)];
  const D0 = bFull[N] ?? 0;
  const Cm = bFull
    .slice(0, N)
    .map((bi, i) => bi - D0 * (a[i] ?? 0));

  // PAS ADAPTÉ AUX PÔLES RAPIDES (systèmes raides : capsuleuse −9 717 rad/s…).
  // RK4 est instable si h·|pôle| dépasse ~2,8 : on borne h à 0,2/|pôle| le plus
  // rapide, sans stocker plus de n+1 points (sous-échantillonnage du résultat).
  let pmax = 0;
  try {
    for (const r of pRoots(den)) pmax = Math.max(pmax, Math.abs(r.re));
  } catch {
    pmax = 0;
  }
  const hStiff = pmax > 1e-12 ? 0.2 / pmax : Infinity;
  const total = Math.min(Math.max(Math.ceil(dur / Math.min(dur / n, hStiff)), n), 400_000);
  const h = dur / total;
  const stride = Math.max(1, Math.ceil(total / n));
  const u = () => E; // dans cette phase, l'échelon est déjà arrivé
  const x = new Array<number>(N).fill(0);
  const pts: Point[] = [{ t: tStart, y: E * D0 }];

  const f = (xv: number[]) => {
    const dx = new Array<number>(N);
    for (let i = 0; i < N - 1; i++) dx[i] = xv[i + 1];
    let last = u();
    for (let i = 0; i < N; i++) last -= a[i] * xv[i];
    dx[N - 1] = last;
    return dx;
  };
  const yOf = (xv: number[]) => Cm.reduce((s, ci, i) => s + ci * xv[i], D0 * u());

  for (let i = 1; i <= total; i++) {
    const k1 = f(x);
    const x2 = x.map((v, j) => v + (h / 2) * k1[j]);
    const k2 = f(x2);
    const x3 = x.map((v, j) => v + (h / 2) * k2[j]);
    const k3 = f(x3);
    const x4 = x.map((v, j) => v + h * k3[j]);
    const k4 = f(x4);
    for (let j = 0; j < N; j++)
      x[j] += (h / 6) * (k1[j] + 2 * k2[j] + 2 * k3[j] + k4[j]);
    if (i % stride === 0 || i === total) pts.push({ t: tStart + i * h, y: yOf(x) });
  }
  return pts;
}

/** Dernière valeur d'une liste de points (valeur finale). */
export function finalValue(pts: Point[]): number {
  return pts.length ? pts[pts.length - 1].y : NaN;
}

// ---------- Réponse impulsionnelle ----------

/**
 * Réponse impulsionnelle exacte d'un 2ᵉ ordre canonique (m < 1, régime pseudo-périodique) :
 *   h(t) = K·E·ω₀/√(1−m²) · e^{−mω₀t} · sin(ω₀√(1−m²)·t)
 * (entrée : Dirac d'aire E). L'aire sous la courbe vaut K·E.
 */
export function impulse2nd(K: number, m: number, w0: number, tMax: number, n = 600, E = 1): Point[] {
  const pts: Point[] = [];
  const r = Math.sqrt(Math.max(1e-12, 1 - m * m));
  const A = (K * E * w0) / r;
  for (let i = 0; i <= n; i++) {
    const t = (tMax * i) / n;
    pts.push({ t, y: A * Math.exp(-m * w0 * t) * Math.sin(w0 * r * t) });
  }
  return pts;
}

/**
 * Réponse impulsionnelle d'une FT quelconque : dérivée de la réponse indicielle
 * RK4 (différences centrées). NB : si la FT est bipropre (degré num = degré den),
 * l'échelon contient un saut en t = 0 → la dérivée numérique montre un pic
 * (l'impulsion contient un Dirac).
 */
export function impulseResponse(tf: TF, tMax: number, n = 2400, E = 1): Point[] {
  const s = simulateStep(tf, tMax, n, E);
  const h: Point[] = [];
  const dt = tMax / n;
  for (let i = 0; i <= n; i++) {
    let y: number;
    if (i === 0) y = (s[1].y - s[0].y) / dt;
    else if (i === n) y = (s[n].y - s[n - 1].y) / dt;
    else y = (s[i + 1].y - s[i - 1].y) / (2 * dt);
    h.push({ t: s[i].t, y: (y / E) * E });
  }
  return h;
}

/** Réponse à une rampe E·t d'une FT quelconque : intégrale (trapèzes) de l'indicielle. */
export function simulateRamp(tf: TF, tMax: number, n = 2000, E = 1): Point[] {
  const s = simulateStep(tf, tMax, n, E);
  const pts: Point[] = [{ t: 0, y: 0 }];
  for (let i = 1; i <= n; i++) {
    const h = s[i].t - s[i - 1].t;
    pts.push({
      t: s[i].t,
      y: pts[i - 1].y + (h * (s[i].y + s[i - 1].y)) / 2,
    });
  }
  return pts;
}
