/**
 * AutoLab — Stabilité algébrique : tableau de Routh
 * D(p) = 1 + K·G(p) = 0 ; conditions : coefficients même signe + 1ʳᵉ colonne du TR même signe.
 * Cas piégés gérés : élément nul en 1ʳᵉ colonne (remplacement ε) et ligne nulle
 * (polynôme auxiliaire D_R → racines symétriques ±jω → dériver et continuer).
 * Automatique Continue — cours de Pr. Chatti (INSAT)
 */
import { TF } from './tf';
import { Poly, pTrim } from './poly';

export interface RouthRow {
  /** Étiquette de ligne : "p^n", "p^(n-1)", … ou "aux". */
  label: string;
  coeffs: number[];
  /** Marqueurs spéciaux. */
  note?: 'zero-first' | 'zero-row';
}

export interface RouthResult {
  rows: RouthRow[];
  /** D(p) stable (1ʳᵉ colonne > 0, tous les coefficients positifs) ? */
  stable: boolean;
  /** Type de situation spéciale rencontrée. */
  special: 'none' | 'zero-first' | 'zero-row';
  /** Polynôme auxiliaire D_R(p) si ligne nulle. */
  auxPoly: Poly | null;
  /** Racines imaginaires pures ±jω détectées via D_R. */
  jwRoots: number[];
  /** Nombre de changements de signe dans la 1ʳᵉ colonne. */
  signChanges: number;
  /** Message explicatif (français). */
  message: string;
}

/**
 * Construit le tableau de Routh du polynôme D(p) = den[0] + den[1]·p + … (croissant).
 */
export function routhTable(den: Poly): RouthResult {
  const p = pTrim(den);
  const n = p.length - 1; // degré
  if (n < 1) {
    return {
      rows: [],
      stable: true,
      special: 'none',
      auxPoly: null,
      jwRoots: [],
      signChanges: 0,
      message: 'D(p) constant : rien à étudier.',
    };
  }

  // Condition 1 : tous les coefficients même signe (non nuls)
  const allPos = p.every((c) => c > 0);
  const allNeg = p.every((c) => c < 0);
  if (!allPos && !allNeg) {
    return {
      rows: [],
      stable: false,
      special: 'none',
      auxPoly: null,
      jwRoots: [],
      signChanges: 1,
      message:
        'Instable — Condition 1 violée : les coefficients de D(p) ne sont pas tous de même signe.',
    };
  }
  // normaliser à coefficients positifs
  const sgn = allNeg ? -1 : 1;
  const d = p.map((c) => c * sgn);

  // Lignes initiales (puissances décroissantes)
  const r1: number[] = [];
  const r2: number[] = [];
  for (let i = 0; i <= n; i++) {
    // coefficient de p^{n-i}
    const c = d[n - i];
    if (i % 2 === 0) r1.push(c);
    else r2.push(c);
  }
  const rows: RouthRow[] = [
    { label: `p^${n}`, coeffs: r1 },
    { label: `p^${n - 1}`, coeffs: r2 },
  ];

  let special: 'none' | 'zero-first' | 'zero-row' = 'none';
  let auxPoly: Poly | null = null;
  const jwRoots: number[] = [];

  let prev2 = r1; // ligne i−2
  let prev1 = r2; // ligne i−1
  for (let k = n - 2; k >= 0; k--) {
    let row: number[] = [];
    const m = prev1.length;
    for (let j = 0; j < Math.max(prev2.length, prev1.length) - 1; j++) {
      const a = prev2[j + 1] ?? 0;
      const b = prev2[0] ?? 0;
      const c = prev1[j + 1] ?? 0;
      const dd = prev1[0] ?? 0;
      if (Math.abs(dd) < 1e-12) {
        row.push(NaN);
        continue;
      }
      row.push((a * dd - b * c) / dd);
    }
    row = row.map((v) => (Math.abs(v) < 1e-12 ? 0 : v));

    // ---- Cas piégé 2 : ligne entièrement nulle ----
    if (row.every((v) => Math.abs(v) < 1e-12)) {
      // polynôme auxiliaire D_R construit sur la ligne précédente (i−1)
      const aux: Poly = [];
      // prev1 correspond à p^{k+1} : D_R = somme des coeffs × p^{k+1−2i}
      const rowPower = k + 1;
      prev1.forEach((c, idx) => {
        const pow = rowPower - 2 * idx;
        aux[pow] = (aux[pow] ?? 0) + c;
      });
      for (let q = 0; q < aux.length; q++) aux[q] = aux[q] ?? 0;
      auxPoly = pTrim(aux);
      // racines symétriques : si degré 2 et [ω², 0, 1] → ±jω
      const aT = pTrim(auxPoly);
      // D_R = c2·p² + c0 (c1 nul) → racines ±j·ω avec ω = √(c0/c2)
      if (aT.length === 3 && Math.abs(aT[1]) < 1e-12 && aT[0] > 0 && Math.abs(aT[2]) > 1e-12) {
        jwRoots.push(Math.sqrt(aT[0] / aT[2]));
      }
      special = 'zero-row';
      // continuer avec la dérivée D_R'(p)
      const dAux = aT.slice(1).map((c, i) => c * (i + 1));
      rows.push({ label: 'p^' + k, coeffs: [], note: 'zero-row' });
      // la ligne de remplacement = coefficients de D_R'(p) alignés sur p^k …
      const rep: number[] = [];
      for (let idx = 0; idx < m; idx++) {
        const pow = k - 2 * idx;
        rep.push(dAux[pow] ?? 0);
      }
      rows[rows.length - 1] = { label: `p^${k}`, coeffs: rep, note: 'zero-row' };
      prev2 = prev1;
      prev1 = rep;
      continue;
    }

    // ---- Cas piégé 1 : premier élément nul ----
    if (Math.abs(row[0]) < 1e-12 && row.some((v) => Math.abs(v) > 1e-12)) {
      special = 'zero-first';
      const eps = 1e-6;
      rows.push({ label: `p^${k}`, coeffs: row.map((v) => v), note: 'zero-first' });
      // remplacer 0 par ε pour continuer
      row = row.map((v) => (Math.abs(v) < 1e-12 ? eps : v));
      rows[rows.length - 1].coeffs = [...row];
      prev2 = prev1;
      prev1 = row;
      continue;
    }

    rows.push({ label: `p^${k}`, coeffs: row });
    prev2 = prev1;
    prev1 = row;
  }

  // ---- 1ʳᵉ colonne : signes ----
  let firstCol: number[] = [];
  for (const r of rows) {
    if (r.note === 'zero-row') {
      // ligne remplacée par D_R' : OK
    }
    firstCol.push(r.coeffs[0] ?? 0);
  }
  let signChanges = 0;
  for (let i = 1; i < firstCol.length; i++) {
    const a = firstCol[i - 1];
    const b = firstCol[i];
    if (a === 0 || b === 0) {
      if (a === 0 && b < 0) signChanges++;
      continue;
    }
    if (a * b < 0) signChanges++;
  }
  const stable = special === 'none' && signChanges === 0;

  let message: string;
  if (special === 'zero-row') {
    message = jwRoots.length
      ? `Ligne nulle → polynôme auxiliaire D_R(p) = ${auxPolyToStr(
          auxPoly!,
        )} → racines symétriques ±j·${jwRoots.map((w) => w.toFixed(3)).join(', ')} rad/s. ${
          signChanges === 0
            ? 'Système en limite de stabilité (oscillateur).'
            : `Instable : ${signChanges} changement(s) de signe.`
        }`
      : 'Ligne nulle → polynôme auxiliaire → racines symétriques par rapport à l’origine.';
  } else if (special === 'zero-first') {
    message = 'Zéro en 1ʳᵉ colonne (remplacé par ε) → instable ou limite : signes à examiner.';
  } else if (stable) {
    message = 'Stable : toutes les conditions sont respectées (1ʳᵉ colonne > 0).';
  } else {
    message = `Instable : ${signChanges} changement(s) de signe dans la 1ʳᵉ colonne.`;
  }

  return { rows, stable, special, auxPoly, jwRoots, signChanges, message };
}

function auxPolyToStr(a: Poly): string {
  const parts: string[] = [];
  for (let i = a.length - 1; i >= 0; i--) {
    if (Math.abs(a[i]) < 1e-12) continue;
    parts.push(`${a[i]}${i ? (i === 1 ? 'p' : `p^${i}`) : ''}`);
  }
  return parts.join(' + ') || '0';
}

/** Dénominateur en boucle fermée : D(p) = den + K·num (boucle D = 1 + K·G). */
export function closedLoopDen(g: TF, k: number): Poly {
  const out: number[] = [];
  const len = Math.max(g.den.length, g.num.length);
  for (let i = 0; i < len; i++) out.push((g.den[i] ?? 0) + k * (g.num[i] ?? 0));
  return pTrim(out);
}

/** Test de stabilité en boucle fermée avec gain K (critère de Routh). */
export function isStableWithK(g: TF, k: number): boolean {
  const den = closedLoopDen(g, k);
  // signes : normaliser par le coefficient de plus haut degré
  const lc = den[den.length - 1];
  return routhTable(den.map((c) => c / lc)).stable;
}

/**
 * Gain critique K_max : plus grand K tel que la boucle fermée reste stable
 * (critère de Routh, dichotomie). Retourne Infinity si stable pour tout K,
 * null si aucun K testé n'est stable.
 */
export function criticalK(g: TF, kMaxSearch = 1e9): number | null {
  // point d'ancrage stable : pour une classe 1 (intégrateur), K = 0 est
  // marginalement stable (tableau non concluant) mais tout petit K > 0 marche.
  let lo = -1;
  const probes = [1e-6, 1e-3, 0.1, 1, 10, 100, 1e3];
  for (const k of probes) {
    if (isStableWithK(g, k)) {
      lo = k;
      break;
    }
  }
  if (lo < 0) return null; // instable pour tout K testé

  // balayage grossier vers le haut à partir de l'ancre
  let hi = 0;
  let prev = lo;
  for (let k = Math.max(lo * 2, 0.1); k <= kMaxSearch; k *= 2) {
    if (!isStableWithK(g, k)) {
      hi = k;
      break;
    }
    prev = k;
  }
  if (hi === 0) return Infinity; // toujours stable
  lo = prev;
  // dichotomie
  for (let it = 0; it < 60; it++) {
    const mid = (lo + hi) / 2;
    if (isStableWithK(g, mid)) lo = mid;
    else hi = mid;
  }
  return lo;
}
