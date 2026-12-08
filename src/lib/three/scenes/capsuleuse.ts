/**
 * AutoLab — Scène 3D n°6 : CAPSULEUSE DE BOCAUX (position, classe 1).
 * Le motoréducteur (modèle MCC complet T₁/T₂ du 9 juillet 2020) entraîne le
 * tapis : la marque cyan du tapis est à la position (θ·R) mod L, la marque
 * ambrée est l'objectif (θc·R) mod L — la tête de fermeture (portique mobile)
 * se place au-dessus. Quand les deux marques coïncident (ε ≈ 0), la tête
 * tamponne le bocal.
 */
import * as THREE from 'three';
import type { SceneHandle, SceneSpec, SimState } from '../types';
import { C, box, cyl, ground, markerBall, mat, textSprite } from '../common';

const R_PULLEY = 0.35; // rayon de poulie (unités scène)
const L_BELT = 10.4; // longueur de la boucle du tapis
const X0 = -6.8; // extrémité gauche du tapis
const N_JARS = 8;
const JAR_SPACING = L_BELT / N_JARS;

function build(): SceneHandle {
  const root = new THREE.Group();
  root.add(ground(34));

  // pieds + châssis + tapis (droite)
  for (const x of [-5.2, -2.6, 0, 2.6, 5.2]) {
    const leg = box(0.24, 0.95, 1.5, C.dark, { metal: 0.6, rough: 0.5 });
    leg.position.set(x, 0.48, 0);
    root.add(leg);
  }
  const frameB = box(L_BELT + 1.6, 0.3, 1.7, 0x141f31, { metal: 0.55, rough: 0.5 });
  frameB.position.set((X0 + X0 + L_BELT) / 2, 1.06, 0);
  root.add(frameB);
  const belt = box(L_BELT, 0.1, 1.3, 0x0b1526, { metal: 0.4, rough: 0.7 });
  belt.position.set((X0 + X0 + L_BELT) / 2, 1.26, 0);
  root.add(belt);

  // Poulie motrice + motoréducteur (à droite)
  const drive = new THREE.Group();
  drive.position.set(X0 + L_BELT + 0.55, 1.31, 0);
  const pulley = new THREE.Group();
  const pDisc = cyl(0.42, 0.42, 0.5, 0x42597a, { metal: 0.75, rough: 0.3 });
  pDisc.rotation.x = Math.PI / 2; // axe Z
  pulley.add(pDisc);
  const pSpoke = box(0.72, 0.1, 0.54, 0x1b2c44, { metal: 0.6, rough: 0.4 });
  pulley.add(pSpoke);
  const pMark = markerBall(0.09, C.cyan, 1.5);
  pMark.position.set(0.3, 0, 0.27);
  pulley.add(pMark);
  drive.add(pulley);
  root.add(drive);
  const motor = cyl(0.3, 0.3, 0.9, 0x33506e, { metal: 0.7, rough: 0.35 });
  motor.rotation.z = Math.PI / 2;
  motor.position.set(X0 + L_BELT + 1.7, 0.8, 0);
  root.add(motor);
  const gear = cyl(0.5, 0.5, 0.18, 0x27405c, { metal: 0.75, rough: 0.35 });
  gear.rotation.z = Math.PI / 2;
  gear.position.set(X0 + L_BELT + 1.05, 0.8, 0);
  root.add(gear);
  const mLabel = textSprite('motoréducteur (MCC complet)', '#5b7a99', 28);
  mLabel.position.set(X0 + L_BELT + 1.5, 1.7, 0);
  root.add(mLabel);

  // Tête de fermeture mobile (portique + tampon) — construite en local, x = 0
  const press = new THREE.Group();
  const gantryL = box(0.32, 3.0, 0.34, C.dark, { metal: 0.6, rough: 0.5 });
  gantryL.position.set(-0.75, 2.6, 0.62);
  const gantryR = gantryL.clone();
  gantryR.position.z = -0.62;
  const topBeam = box(1.9, 0.28, 1.7, 0x27405c, { metal: 0.65, rough: 0.4 });
  topBeam.position.y = 4.1;
  const rod = cyl(0.09, 0.09, 1.5, 0xb9c6d8, { metal: 0.85, rough: 0.3 });
  rod.position.y = 3.3;
  const headP = new THREE.Group();
  const headBlock = box(0.75, 0.42, 0.85, 0x33506e, { metal: 0.7, rough: 0.35 });
  headBlock.position.y = 2.5;
  headP.add(rod, headBlock);
  press.add(gantryL, gantryR, topBeam, headP);
  root.add(press);
  const pressLbl = textSprite('tête de fermeture', '#7dd3fc', 30);
  pressLbl.position.y = 4.65;
  press.add(pressLbl);

  // Bocaux sur le tapis
  const jars = new THREE.Group();
  for (let i = 0; i < N_JARS; i++) {
    const jar = new THREE.Group();
    const glass = cyl(0.22, 0.19, 0.42, 0x9db8cf, { metal: 0.15, rough: 0.15, transparent: true, opacity: 0.5 });
    glass.position.y = 0.21;
    const lid = cyl(0.2, 0.2, 0.09, 0xd9a441, { metal: 0.85, rough: 0.3 });
    lid.position.y = 0.46;
    jar.add(glass, lid);
    jars.add(jar);
  }
  root.add(jars);

  // Marques : cyan = position du tapis (θ·R mod L) · ambre = objectif (θc·R mod L)
  const markPos = box(0.1, 0.06, 1.5, C.cyan, { emissive: C.cyan, emissiveIntensity: 1.3 });
  const markObj = box(0.1, 0.06, 1.5, C.amber, { emissive: C.amber, emissiveIntensity: 1.3 });
  root.add(markPos, markObj);

  let stamp = 0;

  const track = (ang: number) => X0 + (((ang * R_PULLEY) % L_BELT + L_BELT) % L_BELT);

  return {
    root,
    cameraPos: [3.5, 5.8, 11],
    cameraTarget: [-0.6, 1.6, 0],
    update(s: SimState) {
      pulley.rotation.z = -s.y; // angle de poulie = θ
      const xNow = track(s.y);
      const xObj = track(s.yd);
      markPos.position.set(xNow, 1.34, 0);
      markObj.position.set(xObj, 1.34, 0);
      press.position.x = xObj; // le portique se place sur le bocal objectif
      for (let i = 0; i < N_JARS; i++) {
        jars.children[i].position.set(track((i * JAR_SPACING) / R_PULLEY + s.y), 1.31, 0);
      }
      // tampon quand la marque cyan atteint l'objectif (ε ≈ 0)
      const aligned = Math.abs(s.e) < 0.05 * Math.max(1, Math.abs(s.yd)) && s.t > 0.5;
      if (aligned) stamp = 1;
      stamp = Math.max(0, stamp - 0.8 * 0.016);
      const dip = Math.sin(Math.min(1, stamp) * Math.PI) * 0.5;
      headP.position.y = -dip;
      const hm = headBlock.material as THREE.MeshStandardMaterial;
      hm.emissive = new THREE.Color(dip > 0.08 ? C.green : 0x000000);
      hm.emissiveIntensity = dip > 0.08 ? 0.9 : 0;
    },
  };
}

export const capsuleuseScene: SceneSpec = {
  build,
  consigne: { label: 'Consigne θc (position du tapis)', unit: 'rad', min: 1, max: 30, step: 0.5, def: 12 },
  outLabel: 'θ',
  outUnit: 'rad',
  legend: [
    "Marque cyan = position réelle du tapis ((θ·R) mod L) · marque ambrée = position objectif ((θc·R) mod L), où le portique de fermeture se place.",
    "La poulie motrice tourne de θ : modèle MCC complet du sujet (pôles réels ≈ −295 et −9 706 rad/s, gain statique ≈ 100 — corrigé officiel).",
    "Quand la marque cyan arrive sur l'ambre (ε ≈ 0), la tête tamponne le bocal (vert = bouclage réussi).",
  ],
  playDuration: 7,
};
