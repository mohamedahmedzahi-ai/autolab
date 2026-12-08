/**
 * AutoLab — Polynômes réels en p (coefficients croissants)
 * Poly = [c0, c1, c2, ...] représente c0 + c1·p + c2·p² + ...
 * Automatique Continue — cours de Pr. Chatti (INSAT)
 */
import { C, cx, cAdd, cSub, cMul, cDiv, cAbs } from './complex';

export type Poly = number[];

/** Supprime les zéros de tête (degrés hauts) — un polynôme est toujours non vide. */
export function pTrim(a: Poly): Poly {
  const b = [...a];
  while (b.length > 1 && Math.abs(b[b.length - 1]) < 1e-12) b.pop();
  return b;
}

export const pAdd = (a: Poly, b: Poly): Poly => {
  const n = Math.max(a.length, b.length);
  const out = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) out[i] = (a[i] ?? 0) + (b[i] ?? 0);
  return pTrim(out);
};

export const pSub = (a: Poly, b: Poly): Poly => {
  const n = Math.max(a.length, b.length);
  const out = new Array<number>(n).fill(0);
  for (let i = 0; i < n; i++) out[i] = (a[i] ?? 0) - (b[i] ?? 0);
  return pTrim(out);
};

export const pMul = (a: Poly, b: Poly): Poly => {
  const out = new Array<number>(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++)
    for (let j = 0; j < b.length; j++) out[i + j] += a[i] * b[j];
  return pTrim(out);
};

export const pScale = (a: Poly, k: number): Poly => pTrim(a.map((c) => c * k));

export const pDegree = (a: Poly): number => pTrim(a).length - 1;

/** Évaluation en un point réel (schéma de Horner). */
export function pEval(a: Poly, x: number): number {
  let acc = 0;
  for (let i = a.length - 1; i >= 0; i--) acc = acc * x + a[i];
  return acc;
}

/** Évaluation en un point complexe (schéma de Horner). */
export function pEvalC(a: Poly, x: C): C {
  let acc = cx(0);
  for (let i = a.length - 1; i >= 0; i--) acc = cAdd(cMul(acc, x), cx(a[i]));
  return acc;
}

/** Dérivée formelle d/dp. */
export function pDeriv(a: Poly): Poly {
  if (a.length <= 1) return [0];
  return pTrim(a.slice(1).map((c, i) => c * (i + 1)));
}

/**
 * Racines d'un polynôme réel — méthode de Durand-Kerner (Weierstrass simultané).
 * Retourne les n racines (réelles et complexes conjuguées).
 */
export function pRoots(poly: Poly): C[] {
  let p = pTrim(poly);
  if (p.length === 1) return [];
  if (p.length === 2) return [cx(-p[0] / p[1])];

  // Normaliser (monique)
  const lc = p[p.length - 1];
  p = p.map((c) => c / lc);

  // Retirer les racines nulles
  let nZero = 0;
  while (p.length > 1 && Math.abs(p[0]) < 1e-12) {
    p = p.slice(1);
    nZero++;
  }
  const n = p.length - 1;
  const out: C[] = [];

  if (n >= 1) {
    // Germes : (0,4 + 0,9j)^k
    const base = cx(0.4, 0.9);
    let z: C[] = [cx(1)];
    for (let k = 1; k < n; k++) z.push(cMul(z[k - 1], base));

    for (let it = 0; it < 600; it++) {
      let move = 0;
      for (let k = 0; k < n; k++) {
        const num = pEvalC(p, z[k]);
        let den: C = cx(1);
        for (let j = 0; j < n; j++) if (j !== k) den = cMul(den, cSub(z[k], z[j]));
        if (cAbs(den) < 1e-14) continue;
        const d = cDiv(num, den);
        z[k] = cSub(z[k], d);
        move = Math.max(move, cAbs(d));
      }
      if (move < 1e-13) break;
    }
    out.push(...z);
  }
  for (let i = 0; i < nZero; i++) out.push(cx(0));
  return out;
}

/**
 * Construit un polynôme à partir de ses racines (avec multiplicités),
 * éventuellement multiplié par un gain : k·Π(p − ri).
 */
export function pFromRoots(roots: C[], k = 1): Poly {
  let acc: Poly = [k];
  for (const r of roots) {
    if (Math.abs(r.im) < 1e-12) {
      acc = pMul(acc, [-r.re, 1]);
    } else if (r.im > 0) {
      // paire conjuguée
      acc = pMul(acc, [r.re * r.re + r.im * r.im, -2 * r.re, 1]);
    }
  }
  return pTrim(acc);
}
