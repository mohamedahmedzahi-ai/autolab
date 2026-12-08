/**
 * AutoLab — Scène 3D n°8 : PILOTE AUTOMATIQUE — AIRBUS & DRONE (scénario).
 * L'avion vole vers l'altitude de consigne hc : plan fantôme ambré à hc,
 * position cyan = altitude h calculée par la FTBF. L'assiette (tangage) suit
 * la vitesse verticale, la gouverne de profondeur dévie ∝ ε : on voit la
 * commande travailler. Altimètre à droite : curseur cyan = h, repère
 * ambré = hc. Le drone est en léger vol stationnaire à gauche (même loi).
 */
import * as THREE from 'three';
import type { SceneHandle, SceneSpec, SimState } from '../types';
import { C, box, cyl, markerBall, mat, textSprite } from '../common';

const H_MAX = 40; // m — fond d'échelle de l'altimètre
const SCALE_H = 0.16; // 1 m d'altitude → 0,16 unités scène

function build(): SceneHandle {
  const root = new THREE.Group();

  // Nuages (ellipsoïdes translucides)
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI * 2) / 9;
    const c = new THREE.Mesh(
      new THREE.SphereGeometry(0.9 + 0.5 * Math.abs(Math.sin(i * 3.1)), 12, 10),
      new THREE.MeshStandardMaterial({ color: 0x8ab4d8, transparent: true, opacity: 0.13, roughness: 1 }),
    );
    c.scale.set(2.6, 0.7, 1.1);
    c.position.set(16 * Math.cos(a), 1.5 + 3.5 * Math.abs(Math.sin(a * 2.3)), 13 * Math.sin(a));
    root.add(c);
  }

  // Sol lointain (plan sombre + grille)
  const groundP = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.MeshStandardMaterial({ color: 0x060a12, roughness: 0.9, metalness: 0.1 }),
  );
  groundP.rotation.x = -Math.PI / 2;
  groundP.position.y = -4;
  root.add(groundP);
  const grid = new THREE.GridHelper(90, 45, 0x1a3050, 0x0e1c30);
  grid.position.y = -3.96;
  root.add(grid);

  // Plan fantôme de consigne (altitude hc) — mobile
  const tgtPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(26, 18),
    new THREE.MeshBasicMaterial({ color: C.amber, transparent: true, opacity: 0.10, side: THREE.DoubleSide, depthWrite: false }),
  );
  tgtPlane.rotation.x = -Math.PI / 2;
  root.add(tgtPlane);
  const tgtRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.2, 0.04, 8, 48),
    mat(C.amber, { emissive: C.amber, emissiveIntensity: 0.9 }),
  );
  tgtRing.rotation.x = Math.PI / 2;
  root.add(tgtRing);
  const tgtLbl = textSprite('consigne hc', '#fbbf24', 34);
  root.add(tgtLbl);

  // ------- Avion (Airbus) -------
  const plane = new THREE.Group();
  const fus = cyl(0.34, 0.3, 4.6, 0xe2e8f0, { metal: 0.7, rough: 0.3 });
  fus.rotation.z = Math.PI / 2; // axe X
  plane.add(fus);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.33, 16, 12), mat(0xe2e8f0, { metal: 0.7, rough: 0.3 }));
  nose.position.x = 2.3;
  plane.add(nose);
  const cockpit = new THREE.Mesh(new THREE.SphereGeometry(0.3, 16, 12), mat(0x1c2f4a, { metal: 0.6, rough: 0.2 }));
  cockpit.scale.set(0.6, 0.55, 0.9);
  cockpit.position.set(1.85, 0.16, 0);
  plane.add(cockpit);
  const wing = box(1.15, 0.07, 6.4, 0xd3dced, { metal: 0.6, rough: 0.4 });
  wing.rotation.x = 0.06;
  wing.position.set(-0.25, -0.05, 0);
  plane.add(wing);
  // stabilisateurs + dérive
  const stab = box(0.62, 0.055, 2.2, 0xd3dced, { metal: 0.6, rough: 0.4 });
  stab.position.set(-2.0, 0.12, 0);
  plane.add(stab);
  const fin = box(0.7, 1.15, 0.06, 0xd3dced, { metal: 0.6, rough: 0.4 });
  fin.position.set(-2.05, 0.68, 0);
  plane.add(fin);
  // gouverne de profondeur (mobile, ∝ ε) + gouverne de direction
  const elev = box(0.34, 0.05, 2.0, C.cyan, { emissive: C.cyan, emissiveIntensity: 0.85 });
  elev.position.set(-2.36, 0.12, 0);
  plane.add(elev);
  // moteurs
  for (const z of [-2.1, -1.15, 1.15, 2.1]) {
    const eng = cyl(0.22, 0.22, 0.72, 0x33506e, { metal: 0.75, rough: 0.3 });
    eng.rotation.z = Math.PI / 2;
    eng.position.set(0.55, -0.3, z);
    plane.add(eng);
  }
  const elevLbl = textSprite('gouverne ∝ ε', '#7dd3fc', 26);
  elevLbl.position.set(-2.5, -0.75, 0);
  plane.add(elevLbl);
  root.add(plane);

  // ------- Drone (même loi, en stationnaire) -------
  const drone = new THREE.Group();
  const dBody = box(0.42, 0.2, 0.42, 0x37507a, { metal: 0.6, rough: 0.4 });
  drone.add(dBody);
  const rotors: THREE.Group[] = [];
  for (const [dx, dz] of [[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]] as const) {
    const armD = box(0.5, 0.045, 0.06, 0x94a3b8, { metal: 0.7, rough: 0.35 });
    armD.position.set(dx / 2, 0.06, dz / 2);
    armD.rotation.y = Math.atan2(dz, dx);
    drone.add(armD);
    const rot = new THREE.Group();
    rot.position.set(dx, 0.14, dz);
    for (let k = 0; k < 2; k++) {
      const bladeD = box(0.42, 0.02, 0.055, 0xb9c6d8, { metal: 0.6, rough: 0.3 });
      bladeD.rotation.y = (k * Math.PI) / 2;
      rot.add(bladeD);
    }
    rotors.push(rot);
    drone.add(rot);
  }
  drone.position.set(-6.5, 1, -1.5);
  root.add(drone);
  const droneLbl = textSprite('drone — même loi de commande', '#5b7a99', 26);
  droneLbl.position.set(-6.5, 1.1, -1.5);
  root.add(droneLbl);

  // ------- Altimètre (échelle verticale) -------
  const alt = new THREE.Group();
  const rail = box(0.14, 8.2, 0.14, C.dark, { metal: 0.6, rough: 0.5 });
  alt.add(rail);
  for (let i = 0; i <= 4; i++) {
    const hM = (i * H_MAX) / 4;
    const tick = box(0.34, 0.04, 0.05, 0x3d5a7a, { metal: 0.5, rough: 0.5 });
    tick.position.set(0.22, -4 + i * 2.04, 0);
    alt.add(tick);
    const lbl = textSprite(`${Math.round(hM)} m`, '#6d8bab', 30);
    lbl.position.set(1.15, -4 + i * 2.04, 0);
    alt.add(lbl);
  }
  const altTitle = textSprite('altitude h', '#7dd3fc', 34);
  altTitle.position.set(0.35, 4.65, 0);
  alt.add(altTitle);
  const cur = new THREE.Group(); // curseur cyan = h
  const curWing = box(0.72, 0.1, 0.1, C.cyan, { emissive: C.cyan, emissiveIntensity: 1.2 });
  cur.add(curWing, markerBall(0.1, C.cyan, 1.4));
  alt.add(cur);
  const set = new THREE.Group(); // repère ambré = hc
  const setMark = box(0.5, 0.07, 0.07, C.amber, { emissive: C.amber, emissiveIntensity: 1.2 });
  set.add(setMark);
  alt.add(set);
  alt.position.set(8.6, 1.2, 0);
  root.add(alt);

  const yOf = (hM: number) => -4 + (Math.max(0, Math.min(H_MAX * 1.1, hM)) / H_MAX) * 8.16;
  let prevY = 0;

  return {
    root,
    cameraPos: [11.5, 5.5, 13.5],
    cameraTarget: [0.5, 1.4, 0],
    update(s: SimState, dt: number) {
      const yVis = Math.max(0, s.y) * SCALE_H;
      plane.position.set(0, 0.5 + yVis, 0);
      tgtPlane.position.set(0.5, 0.5 + Math.max(0, s.yd) * SCALE_H, 0);
      tgtRing.position.set(-3.6, 0.5 + Math.max(0, s.yd) * SCALE_H, -2.2);
      tgtLbl.position.set(-3.6, 1.1 + Math.max(0, s.yd) * SCALE_H, -2.2);
      // assiette : pente ∝ vitesse verticale (dh/dt, bornée ±18°)
      const climb = Math.max(-1, Math.min(1, (s.y - prevY) / Math.max(1e-9, dt * 3)));
      prevY = s.y;
      const pitch = THREE.MathUtils.clamp(climb * 0.3, -0.32, 0.32);
      plane.rotation.z = pitch;
      // gouverne de profondeur : u ∝ ε
      const u = THREE.MathUtils.clamp(s.e / Math.max(0.5, Math.abs(s.yd)), -1, 1);
      elev.rotation.x = -u * 0.5;
      // avion en légère translation avant (boucle visuelle)
      plane.position.x = 0.5 * Math.sin(s.t * 0.35);
      // drone : suit l'altitude avec un léger flottement
      drone.position.y = 1 + yVis * 0.9 + 0.08 * Math.sin(s.t * 2.2);
      drone.rotation.z = pitch * 0.5;
      for (const r of rotors) r.rotation.y += dt * 26;
      // altimètre
      cur.position.y = yOf(s.y);
      set.position.y = yOf(s.yd);
      (curWing.material as THREE.MeshStandardMaterial).emissiveIntensity =
        Math.abs(s.e) < 0.6 && s.t > 0.5 ? 1.9 : 1.2;
    },
  };
}

export const airbusScene: SceneSpec = {
  build,
  consigne: { label: 'Consigne hc (altitude)', unit: 'm', min: 1, max: 36, step: 0.5, def: 20 },
  outLabel: 'h',
  outUnit: 'm',
  legend: [
    "Plan translucide ambré = altitude de consigne hc · l'avion (cyan) est à l'altitude h calculée par la FTBF.",
    "La gouverne de profondeur (aile cyan à l'arrière) dévie proportionnellement à l'erreur : c'est la commande qui travaille.",
    "Altimètre à droite : curseur cyan = h, repère ambré = hc — l'écart entre les deux est l'erreur ε. Le drone (gauche) obéit à la même loi.",
  ],
  playDuration: 7,
};
