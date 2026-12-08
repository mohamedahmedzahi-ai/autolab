/**
 * AutoLab — Abaque de Black (lieu de Black-Nichols)
 * Iso-modules (|T| = cte) et iso-phases (arg T = cte) de la FTBF T = G/(1+G),
 * tracés dans le plan de Black : abscisse arg G (°), ordonnée |G| (dB).
 *
 * Méthode (cercles M et N du plan complexe de G, G = x + jy) :
 *   |T| = M  →  cercle de centre (M²/(1−M²), 0), rayon M/|1−M²|   (M ≠ 1)
 *               droite x = −1/2 pour M = 1 (cercle de rayon infini)
 *   arg T = ψ →  cercle de centre (−1/2, 1/(2N)), rayon √(N²+1)/(2|N|),
 *               avec N = tan ψ   (cas particuliers ψ = 0, ±90°, −180°)
 * Automatique Continue — cours de Pr. Chatti (INSAT)
 */
import { C, cx } from './complex';

export interface BlackPoint {
  /** arg G en degrés, ramené dans (−360, 0]. */
  phaseDeg: number;
  /** |G| en dB. */
  gainDB: number;
}

export interface BlackContour {
  /** Étiquette (« −3 dB », « −60° »…). */
  label: string;
  kind: 'module' | 'phase';
  /** Polylignes (découpées aux bords de la fenêtre d'affichage). */
  pieces: BlackPoint[][];
}

export interface BlackAbaque {
  isoModule: BlackContour[];
  isoPhase: BlackContour[];
}

interface Box {
  phaseMin: number;
  phaseMax: number;
  gainMin: number;
  gainMax: number;
}

/** Point du plan de G → point du plan de Black. */
export function toBlack(g: C): BlackPoint {
  const mod = Math.hypot(g.re, g.im);
  let ph = (Math.atan2(g.im, g.re) * 180) / Math.PI;
  if (ph > 0) ph -= 360; // ramener dans (−360, 0]
  return {
    phaseDeg: ph,
    gainDB: mod > 1e-9 ? 20 * Math.log10(mod) : -1e9,
  };
}

/** Découpe une suite de points en polylignes visibles (dans la boîte, sans sauts). */
function splitAndClip(pts: BlackPoint[], box: Box): BlackPoint[][] {
  const inside = (p: BlackPoint) =>
    p.phaseDeg >= box.phaseMin - 1e-6 &&
    p.phaseDeg <= box.phaseMax + 1e-6 &&
    p.gainDB >= box.gainMin &&
    p.gainDB <= box.gainMax;
  const pieces: BlackPoint[][] = [];
  let cur: BlackPoint[] = [];
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const ok = inside(p);
    let jump = false;
    if (ok && cur.length) {
      const q = cur[cur.length - 1];
      if (Math.abs(p.phaseDeg - q.phaseDeg) > 90 || Math.abs(p.gainDB - q.gainDB) > 40) jump = true;
    }
    if (ok && !jump) {
      cur.push(p);
    } else {
      if (cur.length >= 2) pieces.push(cur);
      cur = ok ? [p] : [];
    }
  }
  if (cur.length >= 2) pieces.push(cur);
  return pieces;
}

/** Cercle du plan de G (centre + rayon) → polylignes dans le plan de Black. */
function circleToBlack(cx0: number, cy0: number, r: number, box: Box): BlackPoint[][] {
  const n = 900;
  const pts: BlackPoint[] = [];
  for (let i = 0; i <= n; i++) {
    const th = (2 * Math.PI * i) / n;
    pts.push(toBlack(cx(cx0 + r * Math.cos(th), cy0 + r * Math.sin(th))));
  }
  return splitAndClip(pts, box);
}

/** Droite verticale Re(G) = x0 du plan de G → polylignes de Black. */
function vLineToBlack(x0: number, box: Box): BlackPoint[][] {
  const yMax = Math.pow(10, box.gainMax / 20) * 1.5;
  const n = 500;
  const pts: BlackPoint[] = [];
  for (let i = 0; i <= n; i++) {
    const y = -yMax + (2 * yMax * i) / n;
    pts.push(toBlack(cx(x0, y)));
  }
  return splitAndClip(pts, box);
}

/** Segment de l'axe réel du plan de G (g ∈ [a, b]) → polylignes de Black. */
function realAxisToBlack(a: number, b: number, box: Box): BlackPoint[][] {
  const n = 200;
  const pts: BlackPoint[] = [];
  for (let i = 0; i <= n; i++) {
    pts.push(toBlack(cx(a + ((b - a) * i) / n, 0)));
  }
  return splitAndClip(pts, box);
}

/**
 * Construit l'abaque de Black (iso-modules en dB, iso-phases en degrés)
 * pour une fenêtre d'affichage donnée.
 */
export function blackAbaque(opts: {
  gainMin?: number;
  gainMax?: number;
  modules?: number[]; // étiquettes en dB
  phases?: number[]; // étiquettes en degrés (négatives)
}): BlackAbaque {
  const box: Box = {
    phaseMin: -360,
    phaseMax: 0,
    gainMin: opts.gainMin ?? -60,
    gainMax: opts.gainMax ?? 40,
  };
  const modules = opts.modules ?? [-20, -12, -6, -3, -1, 0, 1, 3, 6, 12];
  const phases = opts.phases ?? [0, -30, -60, -90, -120, -150, -180];

  const isoModule: BlackContour[] = [];
  for (const mDB of modules) {
    const M = Math.pow(10, mDB / 20); // |T|
    let pieces: BlackPoint[][];
    if (Math.abs(M - 1) < 1e-9) {
      // M = 1 (0 dB) : cercle dégénéré → droite Re(G) = −1/2
      pieces = vLineToBlack(-0.5, box);
    } else {
      const c = (M * M) / (1 - M * M);
      const r = Math.abs(M / (1 - M * M));
      pieces = circleToBlack(c, 0, r, box);
    }
    isoModule.push({ label: `${mDB > 0 ? '+' : ''}${mDB} dB`, kind: 'module', pieces });
  }

  const isoPhase: BlackContour[] = [];
  for (const psi of phases) {
    let pieces: BlackPoint[][];
    const N = Math.tan((psi * Math.PI) / 180);
    if (Math.abs(N) < 1e-9) {
      // ψ = 0° ou −180° : lieu = axe réel de G
      if (psi === 0) {
        pieces = [
          ...realAxisToBlack(Math.pow(10, box.gainMin / 20), Math.pow(10, box.gainMax / 20), box),
          ...realAxisToBlack(-Math.pow(10, box.gainMax / 20), -1, box), // G < −1 → T > 0
        ];
      } else {
        pieces = realAxisToBlack(-1, 0, box); // −1 < G < 0 → T < 0
      }
    } else if (!isFinite(N) || Math.abs(N) > 1e9) {
      // ψ = ±90° : cercle centre (−1/2, 0), rayon 1/2
      pieces = circleToBlack(-0.5, 0, 0.5, box);
    } else {
      const cy = 1 / (2 * N);
      const r = Math.sqrt(N * N + 1) / (2 * Math.abs(N));
      pieces = circleToBlack(-0.5, cy, r, box);
    }
    isoPhase.push({
      label: psi === 0 || psi === -180 ? `${psi}°` : `${psi}°`,
      kind: 'phase',
      pieces,
    });
  }
  return { isoModule, isoPhase };
}
