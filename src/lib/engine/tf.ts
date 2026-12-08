/**
 * AutoLab — Fonctions de transfert
 * H(p) = num(p)/den(p) ± retard de transport e^{−Tr·p}
 * Automatique Continue — cours de Pr. Chatti (INSAT)
 *
 * Convention : coefficients croissants [c0, c1, ...] = c0 + c1·p + ...
 */
import { C, cx, cAdd, cDiv, cMul, cSub, cAbs, cArg, cExp } from './complex';
import { Poly, pAdd, pMul, pTrim, pEvalC, pRoots } from './poly';

export class TF {
  readonly num: Poly;
  readonly den: Poly;
  /** Retard de transport Tr (s) : H(p) = num/den · e^{−Tr·p} (soufflerie…). */
  readonly delay: number;

  constructor(num: Poly, den: Poly, delay = 0) {
    const n = pTrim(num);
    const d = pTrim(den);
    if (d.length === 1 && Math.abs(d[0]) < 1e-14)
      throw new Error('TF : dénominateur nul');
    this.num = n;
    this.den = d;
    this.delay = delay;
  }

  // ---------- Constructeurs canoniques du cours ----------

  /** Gain pur K. */
  static K(k: number): TF {
    return new TF([k], [1]);
  }

  /** 1ᵉʳ ordre : K/(1 + τ·p). */
  static firstOrder(K: number, tau: number): TF {
    return new TF([K], [1, tau]);
  }

  /** 2ᵉ ordre canonique : K/(1 + 2m·p/ω₀ + p²/ω₀²). */
  static secondOrder(K: number, m: number, w0: number): TF {
    return new TF([K * w0 * w0], [w0 * w0, 2 * m * w0, 1]);
  }

  /** Intégrateur 1/p (brique du cours). */
  static integrator(): TF {
    return new TF([1], [0, 1]);
  }

  /** Dérivateur p (brique du cours). */
  static differentiator(): TF {
    return new TF([0, 1], [1]);
  }

  /** Retard pur e^{−Tr·p}. */
  static delayTF(tr: number): TF {
    return new TF([1], [1], tr);
  }

  /** PI : C(p) = (1 + Ti·p)/(Ti·p). */
  static PI(ti: number): TF {
    return new TF([1, ti], [0, ti]);
  }

  /** PD : C(p) = 1 + Td·p. */
  static PD(td: number): TF {
    return new TF([1, td], [1]);
  }

  /** PID parallèle : C(p) = kp·(1 + 1/(Ti·p) + Td·p) = kp·(1 + Ti·p + Ti·Td·p²)/(Ti·p). */
  static PID(kp: number, ti: number, td: number): TF {
    return new TF(
      [kp * 1, kp * ti, kp * ti * td].length === 3
        ? [kp, kp * ti, kp * ti * td]
        : [kp],
      [0, ti],
    );
  }

  // ---------- Structure ----------

  /** Pôles (racines du dénominateur). */
  get poles(): C[] {
    return pRoots(this.den);
  }

  /** Zéros (racines du numérateur). */
  get zeros(): C[] {
    return pRoots(this.num);
  }

  /** Gain statique num(0)/den(0) (NaN si pôle en 0). */
  get dcGain(): number {
    if (Math.abs(this.den[0]) < 1e-12) return NaN;
    return this.num[0] / this.den[0];
  }

  /** Classe α : nombre d'intégrations (pôles en 0). */
  get classe(): 0 | 1 | 2 {
    let alpha = 0;
    for (const c of this.den) {
      if (Math.abs(c) < 1e-12) alpha++;
      else break;
    }
    return Math.min(alpha, 2) as 0 | 1 | 2;
  }

  /** Ordre du dénominateur. */
  get order(): number {
    return this.den.length - 1;
  }

  // ---------- Algèbre des schémas-blocs ----------

  /** Mise en série : H(p) = this(p) · G(p). */
  series(g: TF): TF {
    return new TF(
      pMul(this.num, g.num),
      pMul(this.den, g.den),
      this.delay + g.delay,
    );
  }

  /** Mise en parallèle (somme) : this + G. */
  plus(g: TF): TF {
    const den = pMul(this.den, g.den);
    const num = pAdd(
      pMul(this.num, g.den),
      pMul(g.num, this.den),
    );
    return new TF(num, den, Math.min(this.delay, g.delay) === 0 ? 0 : Math.max(this.delay, g.delay));
  }

  /**
   * Formule de Black — boucle fermée :
   * T(p) = G(p)/(1 + G(p)·H(p))   [this = G, H = retour unitaire par défaut]
   * Le retard en chaîne directe est conservé (approx. pour l'affichage).
   */
  feedback(h: TF = TF.K(1)): TF {
    const num = pMul(this.num, h.den);
    const den = pAdd(pMul(this.den, h.den), pMul(this.num, h.num));
    return new TF(num, den, this.delay);
  }

  /** Chaîne fermée avec correcteur en cascade : T = C·G/(1 + C·G·H). */
  closedWithCorrector(c: TF, h: TF = TF.K(1)): TF {
    return c.series(this).feedback(h);
  }

  // ---------- Évaluation ----------

  /** Évalue H(s) en un point complexe s (retard inclus : e^{−Tr·s}). */
  evalAt(s: C): C {
    const raw = cDiv(pEvalC(this.num, s), pEvalC(this.den, s));
    if (this.delay !== 0) return cMul(raw, cExp(cx(-this.delay * s.re, -this.delay * s.im)));
    return raw;
  }

  /** Évalue sur l'axe imaginaire : H(jω). */
  evalJw(w: number): C {
    return this.evalAt(cx(0, w));
  }

  // ---------- Formes canoniques (détection, pour l'affichage M. Chatti) ----------

  /** Si H est un 1ᵉʳ ordre K/(1+τp), retourne {K, τ}. */
  canonical1(): { K: number; tau: number } | null {
    if (this.den.length === 2 && this.num.length === 1 && this.delay === 0) {
      return { K: this.num[0] / this.den[0], tau: this.den[1] / this.den[0] };
    }
    return null;
  }

  /** Si H est un 2ᵉ ordre canonique K/(1+2mp/ω₀+p²/ω₀²) (numérateur constant), retourne {K,m,ω₀}. */
  canonical2(): { K: number; m: number; w0: number } | null {
    if (this.den.length === 3 && this.num.length <= 1 && this.delay === 0) {
      const d0 = this.den[0],
        d1 = this.den[1],
        d2 = this.den[2];
      if (d0 <= 0) return null;
      const w0 = Math.sqrt(d0 / d2);
      const m = d1 / (2 * Math.sqrt(d0 * d2));
      const k = (this.num[0] ?? 0) / d0;
      return { K: k, m, w0 };
    }
    return null;
  }

  // ---------- Affichage ----------

  /** Représentation "lisible" (utilise p, j : conventions du cours). */
  toString(): string {
    const c2 = this.canonical2();
    if (c2) {
      const { K, m, w0 } = c2;
      const fs = (x: number) => fmtNum(x);
      return `${fs(K)}/(1 + ${fs((2 * m) / w0)}·p + ${fs(1 / (w0 * w0))}·p²)`;
    }
    const c1 = this.canonical1();
    if (c1) {
      return `${fmtNum(c1.K)}/(1 + ${fmtNum(c1.tau)}·p)`;
    }
    const p = (a: Poly) => polyToStr(a);
    const d = this.delay > 0 ? `·e^{−${fmtNum(this.delay)}·p}` : '';
    return `${p(this.num)} / ${p(this.den)}${d}`;
  }
}

/** Formate un nombre (2 décimales max, sans zéros traînants). */
export function fmtNum(x: number): string {
  if (!isFinite(x)) return String(x);
  const s = Math.abs(x) >= 1000 || (Math.abs(x) < 0.01 && x !== 0)
    ? x.toExponential(2)
    : String(Math.round(x * 100) / 100);
  return s;
}

/** Représentation d'un polynôme croissant : "a0 + a1·p + a2·p²". */
export function polyToStr(a: Poly): string {
  const parts: string[] = [];
  for (let i = a.length - 1; i >= 0; i--) {
    const c = a[i];
    if (Math.abs(c) < 1e-12) continue;
    const cs = fmtNum(Math.abs(c));
    const sign = c < 0 ? '−' : parts.length ? '+' : '';
    const pow = i === 0 ? '' : i === 1 ? 'p' : `p^${i}`;
    const coef = (Math.abs(Math.abs(c) - 1) < 1e-12 && i > 0) ? '' : cs;
    parts.push(`${sign}${coef}${pow ? (coef ? '·' : '') + pow : ''}`);
  }
  return parts.length ? parts.join(' ') : '0';
}
