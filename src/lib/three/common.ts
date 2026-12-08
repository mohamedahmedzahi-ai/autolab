/**
 * AutoLab — Briques communes des scènes 3D (thème « dark lab »).
 * Toutes les scènes passent par ces helpers : palette unique, sol,
 * étiquettes texte (sprites), petites pièces réutilisables.
 */
import * as THREE from 'three';

/** Palette (cohérente avec globals.css). */
export const C = {
  bg: 0x070b13,
  cyan: 0x38bdf8,
  cyanSoft: 0x7dd3fc,
  green: 0x34d399,
  amber: 0xfbbf24,
  red: 0xf87171,
  purple: 0xa78bfa,
  steel: 0x8fa3bd,
  steelDark: 0x3d4f66,
  dark: 0x101a2b,
  panel: 0x0d1522,
  blue: 0x1d4ed8,
};

export interface MatOpts {
  metal?: number;
  rough?: number;
  emissive?: number;
  emissiveIntensity?: number;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  flat?: boolean;
}

/** Matériau standard « labo ». */
export function mat(color: number, o: MatOpts = {}): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({
    color,
    metalness: o.metal ?? 0.45,
    roughness: o.rough ?? 0.45,
    flatShading: o.flat ?? false,
  });
  if (o.emissive !== undefined) {
    m.emissive = new THREE.Color(o.emissive);
    m.emissiveIntensity = o.emissiveIntensity ?? 0.6;
  }
  if (o.transparent) {
    m.transparent = true;
    m.opacity = o.opacity ?? 0.35;
  }
  if (o.side !== undefined) m.side = o.side;
  return m;
}

/** Boîte. */
export function box(
  w: number,
  h: number,
  d: number,
  color: number,
  o: MatOpts = {},
): THREE.Mesh {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color, o));
}

/** Cylindre (axe Y par défaut). */
export function cyl(
  rt: number,
  rb: number,
  h: number,
  color: number,
  o: MatOpts & { seg?: number } = {},
): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.CylinderGeometry(rt, rb, h, o.seg ?? 28),
    mat(color, o),
  );
}

/** Sphère. */
export function sphere(
  r: number,
  color: number,
  o: MatOpts & { seg?: number } = {},
): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.SphereGeometry(r, o.seg ?? 24, o.seg ?? 18),
    mat(color, o),
  );
}

/** Sol « dark lab » : grille cyan faible + disque sombre. */
export function ground(size = 40): THREE.Group {
  const g = new THREE.Group();
  const grid = new THREE.GridHelper(size, size, 0x2a4a66, 0x152238);
  grid.material.transparent = true;
  (grid.material as THREE.Material).opacity = 0.5;
  g.add(grid);
  return g;
}

/** Anneau plat au sol (repère angulaire). */
export function groundRing(radius: number, color: number, opacity = 0.6): THREE.Mesh {
  const m = new THREE.Mesh(
    new THREE.RingGeometry(radius - 0.035, radius + 0.035, 128),
    new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      side: THREE.DoubleSide,
    }),
  );
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.02;
  return m;
}

/**
 * Étiquette texte (sprite canvas). Retourne un sprite même sans DOM
 * (tests Node : texture vide) pour ne jamais casser le build.
 */
export function textSprite(
  text: string,
  color = '#7dd3fc',
  fontSize = 46,
): THREE.Sprite {
  const blank = (): THREE.Sprite =>
    new THREE.Sprite(
      new THREE.SpriteMaterial({ color: new THREE.Color(color), transparent: true, opacity: 0.9, depthTest: false }),
    );
  if (typeof document === 'undefined') return blank();
  const c = document.createElement('canvas');
  const ctx0 = c.getContext('2d');
  if (!ctx0) return blank();
  const font = `600 ${fontSize}px "Segoe UI", "Noto Sans", Arial, sans-serif`;
  ctx0.font = font;
  const w = Math.ceil(ctx0.measureText(text).width) + 28;
  const h = fontSize + 26;
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.font = font;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 14, h / 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }),
  );
  sp.scale.set(w / 150, h / 150, 1);
  return sp;
}

/** Marqueur ponctuel lumineux (repère sur un anneau, cible…). */
export function markerBall(r: number, color: number, emissive = 1.2): THREE.Mesh {
  return sphere(r, color, { emissive: color, emissiveIntensity: emissive, rough: 0.3 });
}

/** Flèche fine (vecteur : normale du panneau, direction du soleil…). */
export function arrow(dir: THREE.Vector3, origin: THREE.Vector3, len: number, color: number): THREE.ArrowHelper {
  const a = new THREE.ArrowHelper(dir.clone().normalize(), origin, len, color, len * 0.22, len * 0.11);
  (a.line.material as THREE.Material).transparent = true;
  ((a.line.material as THREE.Material) as THREE.MeshBasicMaterial).opacity = 0.95;
  return a;
}

/** Bâti parallélépipédique (support technique sombre). */
export function pedestal(w: number, h: number, d: number): THREE.Mesh {
  return box(w, h, d, C.dark, { metal: 0.6, rough: 0.5 });
}
