/**
 * AutoLab — Scène 3D n°7 : NAVIRE DE GUERRE (pilote de cap, scénario).
 * Convention : NORD = +Z, ψ = 0 → le navire pointe le nord, ψ croissant vers
 * l'Est (vue de dessus, sens horaire). La mer est animée (houle). Le navire
 * tourne au cap ψ calculé (1ᵉʳ ordre) ; la barre arrière dévie proportion-
 * nellement à l'erreur ε : la loi étant de classe 0, la barre RESTE déviée en
 * régime permanent — on voit physiquement l'erreur de cap. Compas : aiguille
 * cyan = cap ψ, cône ambré = consigne ψc.
 */
import * as THREE from 'three';
import type { SceneHandle, SceneSpec, SimState } from '../types';
import { C, box, cyl, groundRing, markerBall, mat, textSprite } from '../common';

const R = 9; // rayon du compas

function build(): SceneHandle {
  const root = new THREE.Group();

  // ------- Mer (plan animé, houle sinusoïdale) -------
  const seaGeo = new THREE.PlaneGeometry(46, 34, 46, 34);
  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x0b2e4f,
    metalness: 0.35,
    roughness: 0.25,
    transparent: true,
    opacity: 0.94,
    flatShading: true,
  });
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.rotation.x = -Math.PI / 2;
  root.add(sea);
  const pos = seaGeo.attributes.position as THREE.BufferAttribute;
  const base = new Float32Array(pos.array as Float32Array);

  // ------- Compas -------
  root.add(groundRing(R, 0x2a4a66, 0.9));
  const dirs: [string, number][] = [
    ['N', 0],
    ['E', Math.PI / 2],
    ['S', Math.PI],
    ['O', -Math.PI / 2],
  ];
  for (const [t, a] of dirs) {
    const s = textSprite(t, '#5b7a99', 40);
    s.position.set((R + 0.9) * Math.sin(a), 0.5, (R + 0.9) * Math.cos(a));
    root.add(s);
  }
  // marque consigne (cône ambré, pointe vers l'extérieur)
  const markC = new THREE.Group();
  const cCone = new THREE.Mesh(
    new THREE.ConeGeometry(0.28, 1.0, 14),
    mat(C.amber, { emissive: C.amber, emissiveIntensity: 1.0 }),
  );
  cCone.rotation.x = -Math.PI / 2; // pointe +Z local
  cCone.position.z = 0.6;
  markC.add(cCone, markerBall(0.16, C.amber, 1.4));
  root.add(markC);
  // marque cap réel (flèche cyan)
  const markY = new THREE.Group();
  const yArrow = box(0.14, 0.1, 1.4, C.cyan, { emissive: C.cyan, emissiveIntensity: 1.1 });
  yArrow.position.z = 0.7;
  markY.add(yArrow);
  root.add(markY);

  // ------- Navire (proue = +Z) -------
  const ship = new THREE.Group();
  const hull = box(1.5, 0.62, 5.0, 0x2b3d55, { metal: 0.55, rough: 0.45 });
  hull.position.y = 0.32;
  const bow = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.6, 4), mat(0x2b3d55, { metal: 0.55, rough: 0.45, flat: true }));
  bow.rotation.x = Math.PI / 2; // pointe +Z
  bow.rotation.y = Math.PI / 4;
  bow.position.set(0, 0.32, 3.25);
  const deck = box(1.28, 0.5, 4.4, 0x37507a, { metal: 0.5, rough: 0.5 });
  deck.position.y = 0.78;
  const super1 = box(1.0, 0.85, 1.7, 0x54657f, { metal: 0.5, rough: 0.5 });
  super1.position.set(0, 1.45, -0.7);
  const bridge = box(0.78, 0.55, 0.9, 0x63788f, { metal: 0.5, rough: 0.5 });
  bridge.position.set(0, 2.12, -0.85);
  const mastBase = cyl(0.05, 0.07, 1.6, 0x94a3b8, { metal: 0.8, rough: 0.35 });
  mastBase.position.set(0, 2.7, -0.9);
  const gun = cyl(0.11, 0.13, 1.3, 0x3b4b63, { metal: 0.75, rough: 0.35 });
  gun.rotation.x = Math.PI / 2;
  gun.position.set(0, 1.2, 1.35);
  ship.add(hull, bow, deck, super1, bridge, mastBase, gun);
  // barre arrière (au vent, −Z)
  const rudder = new THREE.Group();
  const rudderPivot = cyl(0.09, 0.09, 0.5, 0x94a3b8, { metal: 0.8, rough: 0.35 });
  rudderPivot.rotation.x = Math.PI / 2;
  rudderPivot.position.z = -0.1;
  const blade = box(0.09, 1.05, 0.75, 0x8fa3bd, { metal: 0.7, rough: 0.4 });
  blade.position.set(0, -0.28, -0.48);
  rudder.add(rudderPivot, blade);
  rudder.position.set(0, -0.02, -2.55);
  ship.add(rudder);
  const shipLabel = textSprite('barre arrière = commande u ∝ ε', '#7dd3fc', 30);
  shipLabel.position.set(0, 3.9, 0);
  ship.add(shipLabel);
  root.add(ship);

  // sillage (disques cyan derrière le navire)
  const wakePts: THREE.Mesh[] = [];
  for (let i = 0; i < 14; i++) {
    const w = new THREE.Mesh(
      new THREE.CircleGeometry(0.28 + i * 0.055, 16),
      new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.32 - i * 0.021, depthWrite: false }),
    );
    w.rotation.x = -Math.PI / 2;
    w.position.y = 0.06;
    root.add(w);
    wakePts.push(w);
  }

  const setMark = (m: THREE.Object3D, psi: number) => {
    m.position.set(R * Math.sin(psi), 0.4, R * Math.cos(psi));
    m.rotation.y = psi; // +Z local → direction (sin ψ, 0, cos ψ)
  };

  return {
    root,
    cameraPos: [11, 9.5, 13],
    cameraTarget: [0, 0.6, 0],
    update(s: SimState) {
      const t = s.t;
      // houle
      for (let i = 0; i < pos.count; i++) {
        const x = base[i * 3];
        const z = base[i * 3 + 2];
        pos.setZ(i, 0.22 * Math.sin(x * 0.55 + t * 1.3) + 0.16 * Math.sin(z * 0.75 + t * 0.9 + 2.1));
      }
      pos.needsUpdate = true;
      seaGeo.computeVertexNormals();
      // cap + tangage/roulis
      ship.rotation.y = s.y;
      ship.rotation.x = 0.02 * Math.sin(t * 1.1);
      ship.rotation.z = 0.03 * Math.sin(t * 0.8 + 1.0);
      ship.position.y = 0.05 * Math.sin(t * 1.4);
      // barre : u ∝ ε (loi P du scénario), saturée à ±35°
      const u = THREE.MathUtils.clamp(s.e / Math.max(0.5, Math.abs(s.yd)), -1, 1);
      rudder.rotation.y = -u * 0.61;
      setMark(markC, s.yd);
      setMark(markY, s.y);
      // sillage derrière le navire (opposé du cap)
      for (let i = 0; i < wakePts.length; i++) {
        const d = 3.3 + i * 0.55;
        wakePts[i].position.x = -Math.sin(s.y) * d;
        wakePts[i].position.z = -Math.cos(s.y) * d;
      }
    },
  };
}

export const navireScene: SceneSpec = {
  build,
  consigne: { label: 'Consigne ψc (cap)', unit: '°', min: -170, max: 170, step: 5, def: 70 },
  deg: true,
  outLabel: 'ψ',
  outUnit: 'rad',
  legend: [
    "Compas au sol : flèche cyan = cap réel ψ · cône ambré = consigne ψc (N = +Z, E = +X, sens horaire vu de dessus).",
    "La barre arrière dévie proportionnellement à l'erreur : en régime établi elle RESTE déviée (classe 0, pas d'intégrateur) → l'erreur de cap permanente se voit physiquement sur la barre.",
    "Le navire répond comme un 1ᵉʳ ordre (constante de temps du scénario) — même famille de réponse que le moteur CC en vitesse.",
  ],
  playDuration: 6,
};
