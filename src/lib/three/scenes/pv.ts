/**
 * AutoLab — Scène 3D n°1 : SUIVEUR SOLAIRE (pivot de l'ÉTAPE 4).
 * Le soleil se déplace sur le demi-cercle 0 → 180° (les 6 positions du DS) ;
 * le panneau PV est entraîné à l'angle θ calculé par la FTBF. L'écart visible
 * entre la flèche cyan (normale du panneau) et la flèche ambrée (direction du
 * soleil), c'est L'ERREUR ε : quand elle s'annule, le panneau « regarde » le
 * soleil et le rayon s'illumine en vert.
 */
import * as THREE from 'three';
import type { SceneHandle, SceneSpec, SimState } from '../types';
import { C, arrow, box, cyl, ground, groundRing, markerBall, mat, textSprite } from '../common';

const R = 11; // rayon de l'arc du soleil

function build(): SceneHandle {
  const root = new THREE.Group();
  root.add(ground(46));

  // Traîneau de l'arc solaire (graduations du DS : 0..180° tous les 36°)
  const arc = new THREE.Mesh(
    new THREE.TorusGeometry(R, 0.03, 8, 80, Math.PI),
    mat(C.steelDark, { metal: 0.7, rough: 0.4 }),
  );
  arc.rotation.z = 0; // demi-cercle dans le plan XY (est → zénith → ouest)
  arc.position.set(0, 0.02, -2.2);
  root.add(arc);
  const gradLabels: [number, string][] = [];
  const labelGroup = new THREE.Group();
  for (let k = 0; k <= 5; k++) {
    const a = (k * Math.PI) / 5;
    const g = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 8),
      mat(C.steel, { emissive: C.steel, emissiveIntensity: 0.5 }),
    );
    g.position.set(R * Math.cos(a), R * Math.sin(a) + 0.02, -2.2);
    labelGroup.add(g);
    gradLabels.push([a, `${k * 36}°`]);
    const t = textSprite(`${k * 36}°`, '#5b7a99', 34);
    t.position.set((R + 1.1) * Math.cos(a), (R + 0.5) * Math.sin(a) + 0.05, -2.2);
    labelGroup.add(t);
  }
  root.add(labelGroup);

  // Mât + palier
  root.add(box(1.7, 0.5, 1.7, C.dark, { metal: 0.6, rough: 0.5 }));
  const mast = cyl(0.16, 0.22, 2.6, C.steelDark, { metal: 0.7, rough: 0.35 });
  mast.position.y = 1.6;
  root.add(mast);

  // Panneau (rotation autour de l'axe Z : normal (cos θ, sin θ, 0))
  const panel = new THREE.Group();
  panel.position.y = 3.1;
  const frame = box(3.6, 0.12, 2.0, C.dark, { metal: 0.6, rough: 0.5 });
  panel.add(frame);
  const cells = box(3.45, 0.135, 1.85, C.blue, {
    metal: 0.55,
    rough: 0.25,
    emissive: 0x1e3a8a,
    emissiveIntensity: 0.55,
  });
  cells.position.y = 0.02;
  panel.add(cells);
  // trame de cellules (lignes)
  for (let i = -2; i <= 2; i++) {
    const l = box(3.45, 0.145, 0.035, 0x0b1c48, { metal: 0.4, rough: 0.4 });
    l.position.set(0, 0.026, i * 0.36);
    panel.add(l);
  }
  const counterweight = cyl(0.28, 0.28, 0.5, C.steelDark, { metal: 0.7, rough: 0.4 });
  counterweight.rotation.x = Math.PI / 2;
  counterweight.position.set(-1.05, 0, 0);
  panel.add(counterweight);
  root.add(panel);

  // Flèches : normale du panneau (cyan) vs direction du soleil (ambre)
  const panelArrow = arrow(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 3.1, 0), 3.2, C.cyan);
  const sunArrow = arrow(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 3.1, 0), 3.2, C.amber);
  root.add(panelArrow, sunArrow);

  // Soleil + lumière
  const sun = new THREE.Group();
  const sunBall = markerBall(0.8, C.amber, 1.6);
  sun.add(sunBall);
  const sunLight = new THREE.PointLight(0xffd98a, 90, 60, 1.6);
  sun.add(sunLight);
  const sunLabel = textSprite('soleil — consigne θC', '#fbbf24', 36);
  sunLabel.position.y = 1.5;
  sun.add(sunLabel);
  root.add(sun);

  // Rayon soleil → panneau (s'illumine en vert quand aligné)
  const beamMat = new THREE.LineBasicMaterial({ color: C.amber, transparent: true, opacity: 0.6 });
  const beamGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
  const beam = new THREE.Line(beamGeo, beamMat);
  root.add(beam);

  const setSun = (a: number) => {
    const az = Math.min(Math.PI, Math.max(0, a));
    sun.position.set(R * Math.cos(az), R * Math.sin(az), -2.2);
  };

  return {
    root,
    cameraPos: [13, 8, 15],
    cameraTarget: [0, 3.2, 0],
    update(s: SimState) {
      const th = Math.min(Math.PI, Math.max(0, s.y));
      panel.rotation.z = th - Math.PI / 2; // normale du panneau → (cos θ, sin θ, 0)
      setSun(s.yd);
      const sunDir = sun.position.clone().sub(new THREE.Vector3(0, 3.1, 0)).normalize();
      sunArrow.setDirection(sunDir);
      panelArrow.setDirection(new THREE.Vector3(Math.cos(th), Math.sin(th), 0));
      beamGeo.setFromPoints([sun.position, new THREE.Vector3(0, 3.1, 0)]);
      const aligned = Math.abs(s.e) < 0.045 && s.t > 0.4; // ≈ 2,6° d'écart angulaire
      beamMat.color.set(aligned ? C.green : C.amber);
      beamMat.opacity = aligned ? 0.95 : 0.55;
      (sunBall.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.2 + 0.35 * Math.sin(s.t * 3);
    },
  };
}

export const pvScene: SceneSpec = {
  build,
  consigne: { label: 'Consigne θC (position du soleil)', unit: '°', min: 0, max: 180, step: 5, def: 72 },
  deg: true,
  outLabel: 'θ',
  outUnit: 'rad',
  legend: [
    'Flèche ambrée = direction du soleil (consigne θC) · flèche cyan = normale du panneau (position θ).',
    "L'angle entre les deux flèches, c'est l'erreur ε du asservissement — le rayon passe au vert quand ε ≈ 0.",
    "Le panneau est entraîné par le moteur + réducteur du DS : essayer la consigne 180° et comparer k = 0 (D = 76 %, ça oscille !) et k = 4,64.",
  ],
  playDuration: 7,
};
