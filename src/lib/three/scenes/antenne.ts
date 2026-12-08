/**
 * AutoLab — Scène 3D n°2 : ANTENNE PARABOLIQUE.
 * Le satellite (ambre) est placé à l'azimut de la consigne αd ; la parabole
 * (cyan) pointe à l'azimut α calculé par la FTBF (rotation du moteur CC +
 * réducteur, inertie Je ramenée). Le faisceau bleu = axe de l'antenne :
 * quand il touche le satellite, ε ≈ 0 et le lien passe au vert.
 */
import * as THREE from 'three';
import type { SceneHandle, SceneSpec, SimState } from '../types';
import { C, box, cyl, ground, groundRing, markerBall, mat, textSprite } from '../common';

const R = 10; // rayon de l'anneau d'azimut

function build(): SceneHandle {
  const root = new THREE.Group();
  root.add(ground(46));
  root.add(groundRing(R, C.steelDark, 0.9));

  // Pied : socle + fut conique
  root.add(box(2.6, 0.5, 2.6, C.dark, { metal: 0.6, rough: 0.5 }));
  const foot = cyl(0.5, 0.75, 1.9, C.steelDark, { metal: 0.7, rough: 0.35 });
  foot.position.y = 1.2;
  root.add(foot);
  const head = new THREE.Group();
  head.position.y = 2.3;

  // Carrousel (azimut)
  const carriage = cyl(0.55, 0.45, 0.55, C.dark, { metal: 0.7, rough: 0.4 });
  head.add(carriage);
  // Châssis incliné (site fixe ≈ 35°)
  const tiltG = new THREE.Group();
  tiltG.rotation.x = -0.62; // inclinaison vers le ciel
  const arm = box(0.28, 1.5, 0.28, C.steelDark, { metal: 0.7, rough: 0.35 });
  arm.position.y = 0.7;
  tiltG.add(arm);
  // Parabole (lathe) — ouverture +Y locale
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= 16; i++) {
    const r = (1.7 * i) / 16;
    pts.push(new THREE.Vector2(r, (r * r) / 2.3));
  }
  const dish = new THREE.Mesh(
    new THREE.LatheGeometry(pts, 48),
    mat(0xe2e8f0, {
      metal: 0.85,
      rough: 0.28,
      emissive: 0x0e2036,
      emissiveIntensity: 0.35,
      side: THREE.DoubleSide,
    }),
  );
  dish.position.y = 1.45;
  dish.rotation.x = Math.PI; // ouverture vers +Y (ciel) après bascule
  tiltG.add(dish);
  // Bras focal + source
  const feedArm = cyl(0.045, 0.045, 1.35, C.steelDark, { metal: 0.8, rough: 0.3 });
  feedArm.position.set(0, 1.45 + 0.68, 0);
  tiltG.add(feedArm);
  const feed = cyl(0.16, 0.16, 0.4, C.amber, { metal: 0.4, rough: 0.3, emissive: C.amber, emissiveIntensity: 0.9 });
  feed.position.set(0, 1.45 + 1.3, 0);
  tiltG.add(feed);
  head.add(tiltG);
  root.add(head);

  // Faisceau (cône translucide depuis la source)
  const beamMat = new THREE.MeshBasicMaterial({
    color: C.cyan,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
  });
  const beam = new THREE.Mesh(new THREE.ConeGeometry(0.9, 7.4, 24, 1, true), beamMat);
  beam.rotation.x = -Math.PI / 2; // axe +Y→+Z après rotation du head
  root.add(beam);

  // Satellite (cible = consigne) : boule + anneaux + halo
  const target = new THREE.Group();
  const satBody = box(0.55, 0.4, 0.4, 0xd8dee9, { metal: 0.8, rough: 0.3 });
  target.add(satBody);
  const wingMat = mat(0x1e40af, { metal: 0.6, rough: 0.3, emissive: 0x1e40af, emissiveIntensity: 0.5 });
  const w1 = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.55), wingMat);
  w1.position.x = 1.0;
  const w2 = w1.clone();
  w2.position.x = -1.0;
  target.add(w1, w2);
  const halo = markerBall(0.12, C.amber, 1.5);
  target.add(halo);
  const tgtLabel = textSprite('satellite — consigne αd', '#fbbf24', 36);
  tgtLabel.position.y = 0.9;
  target.add(tgtLabel);
  root.add(target);

  // Repères au sol : marqueur consigne (ambre) + marqueur antenne (cyan)
  const markC = markerBall(0.3, C.amber, 1.4);
  const markY = markerBall(0.3, C.cyan, 1.4);
  root.add(markC, markY);

  const setTarget = (az: number) => {
    // azimut mesuré depuis +Z, sens trigo vu de dessus ; hauteur 5,5
    target.position.set(R * Math.sin(az), 5.5, R * Math.cos(az));
  };

  return {
    root,
    cameraPos: [12.5, 7.5, 13],
    cameraTarget: [0, 2.6, 0],
    update(s: SimState) {
      const a = s.y;
      head.rotation.y = a; // azimut antenne
      setTarget(s.yd);
      // axe de visée : direction (sin α, 0, cos α) relevée de ~35°
      const dir = new THREE.Vector3(Math.sin(a), 0.58, Math.cos(a)).normalize();
      const origin = new THREE.Vector3(0, 3.4, 0).add(dir.clone().multiplyScalar(0.4));
      beam.position.copy(origin).add(dir.clone().multiplyScalar(3.7));
      beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      const aligned = Math.abs(s.e) < 0.05 && s.t > 0.4;
      beamMat.color.set(aligned ? C.green : C.cyan);
      markC.position.set(R * Math.sin(s.yd), 0.35, R * Math.cos(s.yd));
      markY.position.set(R * Math.sin(a), 0.35, R * Math.cos(a));
      halo.material && ((halo.material as THREE.MeshStandardMaterial).emissiveIntensity = 1.1 + 0.4 * Math.sin(s.t * 4));
    },
  };
}

export const antenneScene: SceneSpec = {
  build,
  consigne: { label: 'Consigne αd (azimut du satellite)', unit: '°', min: -170, max: 170, step: 5, def: 60 },
  deg: true,
  outLabel: 'α',
  outUnit: 'rad',
  legend: [
    'Marqueur ambré au sol = azimut de la consigne αd · marqueur cyan = azimut réel α de la parabole.',
    "Le faisceau suit l'axe de l'antenne et devient vert quand il verrouille le satellite (ε ≈ 0).",
    "Inertie énorme ramenée (Je) : avec le gain A du DS, monter A → K ≈ Kcrit = 12 166 : l'antenne part en oscillation divergente.",
  ],
  playDuration: 7,
};
