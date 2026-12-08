/**
 * AutoLab — Scène 3D n°4 : MOTEUR CC (asservissement de vitesse, Série 2 Ex3).
 * Le volant d'inertie tourne à la vitesse Ω calculée par la double boucle
 * (correcteur R + retour tachymétrique ke) ; le tachymètre à aiguille lit Ω
 * (aiguille cyan) contre le repère de consigne Ωc (ambre). Une perturbation
 * de couple Cr (bouton dans l'onglet) fait chuter Ω : la boucle rattrape.
 */
import * as THREE from 'three';
import type { SceneHandle, SceneSpec, SimState } from '../types';
import { C, box, cyl, ground, markerBall, mat, textSprite } from '../common';

const OMEGA_GAUGE = 320; // rad/s fond d'échelle du tachymètre (Ωc max ≈ 260)

function build(): SceneHandle {
  const root = new THREE.Group();
  root.add(ground(34));

  // Bâti moteur (horizontal, axe X)
  const bed = box(4.6, 0.45, 1.7, C.dark, { metal: 0.6, rough: 0.5 });
  bed.position.y = 0.5;
  root.add(bed);
  const bodyM = cyl(0.62, 0.62, 2.4, 0x33506e, { metal: 0.7, rough: 0.35 });
  bodyM.rotation.z = Math.PI / 2;
  bodyM.position.set(-0.7, 1.25, 0);
  root.add(bodyM);
  // ailettes de refroidissement
  for (let i = 0; i < 6; i++) {
    const fin = box(0.3, 1.0, 0.055, 0x27405c, { metal: 0.7, rough: 0.4 });
    fin.position.set(-1.75 + i * 0.4, 1.25, 0);
    root.add(fin);
  }
  const bellL = cyl(0.5, 0.62, 0.35, C.steelDark, { metal: 0.7, rough: 0.35 });
  bellL.rotation.z = Math.PI / 2;
  bellL.position.set(-2.05, 1.25, 0);
  const bellR = bellL.clone();
  bellR.position.set(0.65, 1.25, 0);
  root.add(bellL, bellR);

  // Arbre + volant d'inertie marqué (la rotation se VOIT)
  const shaft = cyl(0.09, 0.09, 2.4, 0xb9c6d8, { metal: 0.9, rough: 0.25 });
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0.4, 1.25, 0);
  root.add(shaft);

  const wheel = new THREE.Group();
  wheel.position.set(1.75, 1.25, 0); // axe de rotation = X (tout est construit dans le plan YZ)
  const disc = cyl(1.15, 1.15, 0.16, 0x42597a, { metal: 0.75, rough: 0.3 });
  disc.rotation.z = Math.PI / 2; // axe du cylindre → X
  wheel.add(disc);
  // 4 secteurs alternés + repère lumineux au bord
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const sec = box(0.9, 0.17, 0.24, k % 2 === 0 ? 0x1b2c44 : 0x5b7ba6, { metal: 0.6, rough: 0.4 });
    sec.position.set(Math.cos(a) * 0.55, 0, Math.sin(a) * 0.55);
    sec.rotation.y = -a;
    wheel.add(sec);
  }
  const spot = markerBall(0.16, C.amber, 1.6);
  spot.position.set(0, 1.02, 0);
  wheel.add(spot);
  root.add(wheel);

  // ------- Tachymètre (cadran vertical à droite) -------
  const gauge = new THREE.Group();
  gauge.position.set(4.3, 2.1, 0);
  gauge.rotation.y = -0.5; // légèrement tourné vers la caméra
  const plate = cyl(1.35, 1.35, 0.1, 0x0e1a2c, { metal: 0.5, rough: 0.5 });
  plate.rotation.x = Math.PI / 2;
  gauge.add(plate);
  const rimG = new THREE.Mesh(
    new THREE.TorusGeometry(1.35, 0.05, 10, 64),
    mat(C.steelDark, { metal: 0.8, rough: 0.3 }),
  );
  gauge.add(rimG);
  // graduations 0..320
  for (let i = 0; i <= 8; i++) {
    const v = (i * OMEGA_GAUGE) / 8;
    const ang = angleOf(v);
    const tick = box(0.045, 0.22, 0.03, i % 4 === 0 ? C.cyanSoft : 0x3d5a7a, { emissive: 0x0c2038, emissiveIntensity: 0.4 });
    tick.position.set(1.08 * Math.sin(ang), 1.08 * Math.cos(ang), 0.06);
    tick.rotation.z = -ang;
    gauge.add(tick);
    if (i % 2 === 0) {
      const lbl = textSprite(`${Math.round(v)}`, '#6d8bab', 30);
      lbl.position.set(0.82 * Math.sin(ang), 0.82 * Math.cos(ang), 0.09);
      gauge.add(lbl);
    }
  }
  const gaugeTitle = textSprite('Ω (rad/s)', '#7dd3fc', 34);
  gaugeTitle.position.set(0, -0.42, 0.1);
  gauge.add(gaugeTitle);
  // repère de consigne (mobile)
  const setMark = new THREE.Group();
  const cArrow = box(0.09, 0.34, 0.04, C.amber, { emissive: C.amber, emissiveIntensity: 1.1 });
  cArrow.position.set(1.12, 0, 0.1);
  setMark.add(cArrow);
  gauge.add(setMark);
  // aiguille
  const needle = new THREE.Group();
  const nShaft = box(0.05, 1.05, 0.03, C.cyan, { emissive: C.cyan, emissiveIntensity: 0.9 });
  nShaft.position.y = 0.5;
  const nHub = cyl(0.09, 0.09, 0.07, 0xb9c6d8, { metal: 0.9, rough: 0.3 });
  nHub.rotation.x = Math.PI / 2;
  needle.add(nShaft, nHub);
  needle.position.z = 0.14;
  gauge.add(needle);
  root.add(gauge);

  let wheelAngle = 0;

  /** angle du tachymètre pour Ω (0 rad/s → +130° ; pleine échelle → −130°). */
  function angleOf(w: number): number {
    const f = Math.min(1.15, Math.max(0, w / OMEGA_GAUGE));
    return (130 * Math.PI) / 180 - (f * 260 * Math.PI) / 180;
  }

  return {
    root,
    cameraPos: [6.5, 4.5, 8.5],
    cameraTarget: [1.2, 1.6, 0],
    update(s: SimState, dt: number) {
      // vitesse visuelle : Ω × 0,055 rad/s (à Ωc = 157 : ~8,6 rad/s ≈ 1,4 tr/s)
      const wVis = Math.max(-1.5, Math.min(600, s.y)) * 0.055;
      wheelAngle += wVis * dt;
      wheel.rotation.x = wheelAngle;
      needle.rotation.z = angleOf(Math.max(0, s.y));
      setMark.rotation.z = angleOf(Math.max(0, s.yd));
    },
  };
}

export const mccScene: SceneSpec = {
  build,
  consigne: { label: 'Consigne Ωc (vitesse)', unit: 'rad/s', min: 10, max: 260, step: 5, def: 157 },
  outLabel: 'Ω',
  outUnit: 'rad/s',
  legend: [
    "Le volant tourne à Ω × 0,055 rad/s (échelle visuelle) — le repère ambré du tachymètre est la consigne Ωc = 157 rad/s de la Série 2.",
    "L'aiguille cyan monte selon la constante de temps du moteur : les deux boucles (R + tachymétrie) raidissent la réponse.",
    "Observer l'écart aiguille/repère : c'est ε — il se stabilise à εp = 5 % de la consigne (classe 0 : l'écart ne s'annule pas seul ; le correcteur PI l'annulera).",
  ],
  playDuration: 6,
};
