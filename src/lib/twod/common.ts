/**
 * AutoLab — Briques communes des scènes 2D (thème « dark lab », cohérent
 * avec lib/three/common.ts et globals.css). Toutes les scènes 2D passent
 * par ces helpers : palette unique, fond quadrillé, flèches, jauges.
 */

/** Palette (chaînes CSS, cohérente avec la 3D). */
export const P = {
  bg: '#070b13',
  panel: '#0d1522',
  dark: '#101a2b',
  steel: '#8fa3bd',
  steelDark: '#3d4f66',
  cyan: '#38bdf8',
  cyanSoft: '#7dd3fc',
  green: '#34d399',
  amber: '#fbbf24',
  red: '#f87171',
  purple: '#a78bfa',
  white: '#e2e8f0',
} as const;

export const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";
export const MONO = "ui-monospace, 'Cascadia Mono', 'Courier New', monospace";

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const clampAbs = (x: number, m: number) => Math.max(-m, Math.min(m, x));

/** Fond « dark lab » : dégradé sombre + quadrillage discret. */
export function bgGrid(ctx: CanvasRenderingContext2D, w: number, h: number, step = 34) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#0a111e');
  g.addColorStop(1, P.bg);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(56,189,248,0.05)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = step; x < w; x += step) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
  }
  for (let y = step; y < h; y += step) {
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
  }
  ctx.stroke();
}

/** Texte avec couleur/taille/alignement (labels des scènes). */
export function label(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color: string = P.steel,
  size = 12,
  align: CanvasTextAlign = 'left',
  bold = false,
) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? '600 ' : ''}${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}

/** Segment simple (option pointillé) */
export function line(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 1.5,
  dash: number[] = [],
) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.setLineDash(dash);
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

/** Flèche (trait + pointe). */
export function arrow(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width = 2,
  head = 8,
) {
  const a = Math.atan2(y2 - y1, x2 - x1);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - head * Math.cos(a - 0.42), y2 - head * Math.sin(a - 0.42));
  ctx.lineTo(x2 - head * Math.cos(a + 0.42), y2 - head * Math.sin(a + 0.42));
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** Arc gradué (angle → facteur 0..1) avec valeur et repère de consigne. */
export function gauge(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  frac: number,
  color: string,
  setFrac: number | null,
  unit: string = '',
  value: string = '',
  setLabel: string = '',
) {
  const a0 = Math.PI * 0.75; // 135°
  const a1 = Math.PI * 2.25; // 405° = 45°
  const ang = (f: number) => a0 + clamp01(f) * (a1 - a0);
  // cadran
  ctx.save();
  ctx.strokeStyle = P.steelDark;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, a0, a1);
  ctx.stroke();
  // graduations
  for (let i = 0; i <= 8; i++) {
    const a = ang(i / 8);
    const r1 = r - 7;
    ctx.strokeStyle = 'rgba(143,163,189,0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + r1 * Math.cos(a), cy + r1 * Math.sin(a));
    ctx.lineTo(cx + (r - 2) * Math.cos(a), cy + (r - 2) * Math.sin(a));
    ctx.stroke();
  }
  // repère de consigne (ambré)
  if (setFrac !== null) {
    const a = ang(setFrac);
    arrow(ctx, cx + (r + 14) * Math.cos(a), cy + (r + 14) * Math.sin(a), cx + (r + 2) * Math.cos(a), cy + (r + 2) * Math.sin(a), P.amber, 2.5, 7);
    if (setLabel) label(ctx, setLabel, cx + (r + 26) * Math.cos(a), cy + (r + 26) * Math.sin(a), P.amber, 10.5, 'center');
  }
  // aiguille
  const an = ang(frac);
  arrow(ctx, cx, cy, cx + (r - 12) * Math.cos(an), cy + (r - 12) * Math.sin(an), color, 3, 9);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
  ctx.fill();
  if (value) label(ctx, value, cx, cy + r + 14, color, 12.5, 'center', true);
  if (unit) label(ctx, unit, cx, cy + r + 30, P.steel, 10.5, 'center');
  ctx.restore();
}

/** Cercle rempli. */
export function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, glow = 0) {
  ctx.save();
  if (glow > 0) {
    ctx.shadowColor = color;
    ctx.shadowBlur = glow;
  }
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Lueur douce (halo) autour d'un point. */
export function halo(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha = 0.35) {
  ctx.save();
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Cadre de fin de scène : bandeau discret avec le nom de la vue. */
export function viewTag(ctx: CanvasRenderingContext2D, w: number, h: number, text: string) {
  ctx.save();
  ctx.strokeStyle = 'rgba(56,189,248,0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(0.75, 0.75, w - 1.5, h - 1.5);
  label(ctx, text, 10, 16, 'rgba(125,211,252,0.75)', 11, 'left', true);
  ctx.restore();
}
