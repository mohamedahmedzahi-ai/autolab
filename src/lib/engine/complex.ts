/**
 * AutoLab — Nombres complexes (moteur mathématique)
 * Automatique Continue — cours de Pr. Chatti (INSAT)
 */

export interface C {
  re: number;
  im: number;
}

/** Construit un complexe (im = 0 par défaut). */
export const cx = (re: number, im = 0): C => ({ re, im });

export const cAdd = (a: C, b: C): C => ({ re: a.re + b.re, im: a.im + b.im });
export const cSub = (a: C, b: C): C => ({ re: a.re - b.re, im: a.im - b.im });
export const cMul = (a: C, b: C): C => ({
  re: a.re * b.re - a.im * b.im,
  im: a.re * b.im + a.im * b.re,
});

export function cDiv(a: C, b: C): C {
  const d = b.re * b.re + b.im * b.im;
  if (d === 0) return { re: a.re === 0 ? 0 : a.re > 0 ? Infinity : -Infinity, im: 0 };
  return { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d };
}

export const cAbs = (a: C): number => Math.hypot(a.re, a.im);
export const cArg = (a: C): number => Math.atan2(a.im, a.re); // radians
export const cScale = (a: C, k: number): C => ({ re: a.re * k, im: a.im * k });

/** e^z */
export function cExp(z: C): C {
  const r = Math.exp(z.re);
  return { re: r * Math.cos(z.im), im: r * Math.sin(z.im) };
}

/** Affichage lisible "a + jb" (j : notation électronique du cours). */
export function fmtC(z: C, digits = 3): string {
  const f = (x: number) => {
    const s = x.toFixed(digits);
    return s === '-' + (0).toFixed(digits) ? (0).toFixed(digits) : s;
  };
  if (Math.abs(z.im) < Math.pow(10, -digits)) return f(z.re);
  if (Math.abs(z.re) < Math.pow(10, -digits)) return `${f(z.im)}j`;
  return `${f(z.re)} ${z.im >= 0 ? '+' : '-'} ${f(Math.abs(z.im))}j`;
}
