/**
 * AutoLab — Scène 3D n°3 : RADAR DE POURSUITE (grosse charge Ja, r = 1000).
 * Le missile (ambre) décrit un azimut (la consigne Θs*) ; le radar (cyan)
 * — charge Ja = 15 000 ramenée par le réducteur r = 1000 — le poursuit :
 * rotation lente et bien amortie grâce au retour tachymétrique k.
 */
import * as THREE from 'three';
import type { SceneHandle, SceneSpec, SimState } from '../types';
import { C, box, cyl, ground, groundRing, markerBall, mat, textSprite } from '../common';

const R = 12;

function build(): SceneHandle {
  const root = new THREE.Group();
  root.add(ground(52));
  root.add(groundRing(R, C.steelDark, 0.9));

  // Plateforme
  root.add(box(3.2, 0.55, 3.2, C.dark, { metal: 0.6, rough: 0.5 }));
  const foot = cyl(0.7, 0.95, 1.6, C.steelDark, { metal: 0.7, rough: 0.35 });
  foot.position.y = 1.05;
  root.add(foot);

  const head = new THREE.Group();
  head.position.y = 2.1;
  const carriage = cyl(0.75, 0.6, 0.5, C.dark, { metal: 0.7, rough: 0.4 });
  head.add(carriage);
  // Bâti + panneau réseau (array rectangulaire, face +Z)
  const yoke = box(0.5, 0.9, 0.4, C.steelDark, { metal: 0.7, rough: 0.35 });
  yoke.position.y = 0.55;
  head.add(yoke);
  const array = new THREE.Group();
  array.position.set(0, 1.5, 0.25);
  array.rotation.x = -0.35; // légère élévation
  const panel = box(3.1, 1.9, 0.16, 0x18314f, { metal: 0.65, rough: 0.35, emissive: 0x0c2038, emissiveIntensity: 0.5 });
  array.add(panel);
  // trame d'éléments rayonnants
  for (let i = -3; i <= 3; i++)
    for (let j = -2; j <= 2; j++) {
      const e = box(0.3, 0.3, 0.05, 0x3b82f6, { metal: 0.5, rough: 0.4, emissive: 0x1d4ed8, emissiveIntensity: 0.55 });
      e.position.set(i * 0.42, j * 0.36, 0.1);
      array.add(e);
    }
  head.add(array);
  root.add(head);

  // Faisceau de poursuite (cône plat translucide)
  const beamMat = new THREE.MeshBasicMaterial({ color: C.cyan, transparent: true, opacity: 0.12, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.85, 8.5, 24, 1, true), beamMat);
  root.add(beam);

  // Missile : cône + corps + flamme + traînée de moteur (bien visible)
  const missile = new THREE.Group();
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.3, 20), mat(0xd8dee9, { metal: 0.75, rough: 0.3 }));
  nose.rotation.x = Math.PI / 2;
  nose.position.z = 1.1;
  const bodyM = cyl(0.34, 0.34, 2.6, 0x94a3b8, { metal: 0.75, rough: 0.35 });
  bodyM.rotation.x = Math.PI / 2;
  const finM = box(0.08, 0.9, 0.5, 0x5b7ba6, { metal: 0.7, rough: 0.4 });
  finM.position.set(0, 0.35, -1.15);
  const finM2 = finM.clone();
  finM2.rotation.z = Math.PI / 2;
  finM2.position.set(0.35, 0, -1.15);
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 1.8, 16),
    new THREE.MeshBasicMaterial({ color: 0xffa94d, transparent: true, opacity: 0.9 }),
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.z = -2.1;
  const mLight = new THREE.PointLight(0xffa94d, 14, 9, 1.8);
  mLight.position.z = -1.6;
  missile.add(nose, bodyM, finM, finM2, flame, mLight);
  // traînée
  const trail: THREE.Mesh[] = [];
  for (let i = 0; i < 6; i++) {
    const t = new THREE.Mesh(
      new THREE.SphereGeometry(0.3 - i * 0.04, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0xff7a3d, transparent: true, opacity: 0.5 - i * 0.075, depthWrite: false }),
    );
    trail.push(t);
    root.add(t);
  }
  missile.scale.setScalar(1.9);
  const mLabel = textSprite('missile — consigne Θs*', '#fbbf24', 36);
  mLabel.position.y = 1.1;
  missile.add(mLabel);
  root.add(missile);

  const markC = markerBall(0.3, C.amber, 1.4);
  const markY = markerBall(0.3, C.cyan, 1.4);
  root.add(markC, markY);

  const setMissile = (az: number) => {
    missile.position.set(R * Math.sin(az), 6.2, R * Math.cos(az));
    missile.rotation.y = az + Math.PI / 2; // tangente au cercle
    // traînée : derrière le missile, le long de la tangente (sens az croissant)
    for (let i = 0; i < trail.length; i++) {
      const back = 3.6 + i * 0.9;
      trail[i].position.set(R * Math.sin(az) - Math.cos(az) * back, 6.2, R * Math.cos(az) + Math.sin(az) * back);
    }
  };

  return {
    root,
    cameraPos: [14, 8.5, 15],
    cameraTarget: [0, 3, 0],
    update(s: SimState) {
      const a = s.y;
      head.rotation.y = a;
      setMissile(s.yd);
      const dir = new THREE.Vector3(Math.sin(a), 0.42, Math.cos(a)).normalize();
      const origin = new THREE.Vector3(0, 3.5, 0).add(dir.clone().multiplyScalar(0.4));
      beam.position.copy(origin).add(dir.clone().multiplyScalar(4.25));
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const aligned = Math.abs(s.e) < 0.05 && s.t > 0.4;
      beamMat.color.set(aligned ? C.green : C.cyan);
      markC.position.set(R * Math.sin(s.yd), 0.35, R * Math.cos(s.yd));
      markY.position.set(R * Math.sin(a), 0.35, R * Math.cos(a));
      // flamme scintille
      (flame.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.35 * Math.abs(Math.sin(s.t * 14));
    },
  };
}

export const radarScene: SceneSpec = {
  build,
  consigne: { label: 'Consigne Θs* (azimut du missile)', unit: '°', min: -170, max: 170, step: 5, def: -80 },
  deg: true,
  outLabel: 'Θs',
  outUnit: 'rad',
  legend: [
    "Le missile vole à l'azimut de la consigne (marqueur ambré) ; le radar le poursuit (marqueur cyan).",
    "Ja = 15 000 kg·m² ramenée par r = 1000 : la poursuite est massive — le retour tachymétrique k découple rapidité et précision.",
    "Le faisceau passe au vert quand le radar verrouille le missile (ε ≈ 0, soit εT = 0,02 près pour le DS).",
  ],
  playDuration: 7,
};
