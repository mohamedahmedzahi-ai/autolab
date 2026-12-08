/**
 * AutoLab — Scène 3D n°5 : SOUFFLERIE (régulation de température, retard Tr).
 * Veine de soufflage : résistance chauffante (braise rouge = puissance),
 * flux d'air (particules) qui met Tr = d·S/Q à parcourir le mètre jusqu'à la
 * sonde lointaine θe. Thermomètre à colonne : niveau cyan = θe mesurée,
 * repère ambré = consigne θc. La couleur de l'air dans la veine suit la
 * température — on VOIT le retard de transport.
 */
import * as THREE from 'three';
import type { SceneHandle, SceneSpec, SimState } from '../types';
import { C, box, cyl, mat, sphere, textSprite } from '../common';

const T_MAX = 24; // °C fond d'échelle du thermomètre (θc max = 20)

function build(): SceneHandle {
  const root = new THREE.Group();

  // Bâti support
  for (const x of [-4, -1.4, 1.4, 4]) {
    const leg = box(0.28, 1.4, 0.28, C.dark, { metal: 0.6, rough: 0.5 });
    leg.position.set(x, 0.7, 0);
    root.add(leg);
  }
  root.add(box(10.4, 0.22, 1.4, C.dark, { metal: 0.6, rough: 0.5 }));

  // Veine (tube translucide, axe X)
  const veilMat = new THREE.MeshStandardMaterial({
    color: 0x8ab4d8,
    metalness: 0.1,
    roughness: 0.15,
    transparent: true,
    opacity: 0.13,
    side: THREE.DoubleSide,
  });
  const veil = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 9.6, 36, 1, true), veilMat);
  veil.rotation.z = Math.PI / 2;
  veil.position.set(-0.6, 2.15, 0);
  root.add(veil);
  // Cercles de renfort
  for (const x of [-4.4, -2.6, -0.6, 1.4, 3.4]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.035, 8, 40), mat(C.steelDark, { metal: 0.8, rough: 0.3 }));
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(x, 2.15, 0);
    root.add(hoop);
  }

  // Air chaud dans la veine : cylindre coloré dont la teinte suit θe
  const airMat = new THREE.MeshBasicMaterial({ color: 0x274763, transparent: true, opacity: 0.4, depthWrite: false });
  const air = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 6.8, 32), airMat);
  air.rotation.z = Math.PI / 2;
  air.position.set(0.8, 2.15, 0);
  root.add(air);

  // Turbine (aspiration) : moyeu + 5 pales (spinner : rotation propre autour de l'axe X)
  const fan = new THREE.Group();
  fan.position.set(-5.0, 2.15, 0);
  const spinner = new THREE.Group();
  fan.add(spinner);
  const hub = cyl(0.22, 0.22, 0.5, 0x94a3b8, { metal: 0.85, rough: 0.25 });
  spinner.add(hub);
  for (let i = 0; i < 5; i++) {
    const arm = new THREE.Group();
    arm.rotation.y = (i * Math.PI * 2) / 5;
    const blade = box(0.06, 0.55, 0.6, 0x5b7ba6, { metal: 0.7, rough: 0.3 });
    blade.position.set(0, 0.5, 0.14);
    blade.rotation.y = 0.55; // pas de pale
    arm.add(blade);
    spinner.add(arm);
  }
  fan.rotation.z = -Math.PI / 2; // axe de rotation local Y → world +X
  root.add(fan);
  const fanLbl = textSprite('turbine (débit Q constant)', '#5b7a99', 30);
  fanLbl.position.set(-5.0, 3.35, 0);
  root.add(fanLbl);

  // Résistance chauffante (braise) : 3 torces + support
  const heater = new THREE.Group();
  heater.position.set(-3.4, 2.15, 0);
  const coils: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const coil = new THREE.Mesh(
      new THREE.TorusGeometry(0.34 - i * 0.07, 0.05, 10, 32),
      mat(0x7f1d1d, { emissive: 0xff4500, emissiveIntensity: 0.2, rough: 0.5 }),
    );
    coil.rotation.y = Math.PI / 2;
    coil.position.x = i * 0.22;
    coils.push(coil);
    heater.add(coil);
  }
  heater.position.x = -3.4;
  root.add(heater);
  const heatLbl = textSprite('résistance chauffante (u)', '#f87171', 30);
  heatLbl.position.set(-3.3, 3.35, 0);
  root.add(heatLbl);

  // Sonde proche θs (rouge) / sonde lointaine θe (cyan) — séparées de d = 1 m
  const probeS = new THREE.Group();
  probeS.position.set(-2.4, 2.15, 0.95);
  const pS = sphere(0.13, C.red, { emissive: C.red, emissiveIntensity: 1.0 });
  probeS.add(pS);
  const lblS = textSprite('sonde θs (sortie)', '#f87171', 30);
  lblS.position.y = 0.55;
  probeS.add(lblS);
  root.add(probeS);
  const probeE = new THREE.Group();
  probeE.position.set(2.4, 2.15, 0.95);
  const pE = sphere(0.13, C.cyan, { emissive: C.cyan, emissiveIntensity: 1.0 });
  probeE.add(pE);
  const lblE = textSprite('sonde θe (mesure, à 1 m)', '#7dd3fc', 30);
  lblE.position.y = 0.55;
  probeE.add(lblE);
  root.add(probeE);
  // distance d entre les sondes
  const dLine = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 4.8, 8),
    mat(C.steel, { metal: 0.7, rough: 0.4 }),
  );
  dLine.rotation.z = Math.PI / 2;
  dLine.position.set(0, 2.15, 1.25);
  root.add(dLine);
  const dLbl = textSprite('d = 1 m → Tr = d·S/Q = 1 s', '#fbbf24', 32);
  dLbl.position.set(0, 1.7, 1.55);
  root.add(dLbl);

  // Particules d'air (vitesse constante = débit)
  const parts: { m: THREE.Mesh; x: number }[] = [];
  const partMat = new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.8 });
  for (let i = 0; i < 26; i++) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), partMat);
    const r = 0.55 * Math.sqrt(Math.random());
    const a = Math.random() * Math.PI * 2;
    m.position.set(-5 + Math.random() * 10, 2.15 + r * Math.sin(a), r * Math.cos(a));
    parts.push({ m, x: m.position.x });
    root.add(m);
  }

  // ------- Thermomètre à colonne -------
  const thermo = new THREE.Group();
  thermo.position.set(6.6, 2.2, 0);
  const tBody = cyl(0.42, 0.42, 3.4, 0x0e1a2c, { metal: 0.5, rough: 0.5 });
  tBody.position.y = 0;
  thermo.add(tBody);
  const bulb = sphere(0.52, C.dark, { metal: 0.55, rough: 0.45 });
  bulb.position.y = -1.9;
  thermo.add(bulb);
  const bulbFill = sphere(0.4, C.red, { emissive: C.red, emissiveIntensity: 0.55 });
  bulbFill.position.y = -1.9;
  thermo.add(bulbFill);
  // graduations
  for (let i = 0; i <= 4; i++) {
    const tick = box(0.3, 0.035, 0.035, 0x5b7a99, { metal: 0.5, rough: 0.5 });
    tick.position.set(0.44, -1.45 + i * 0.97, 0);
    thermo.add(tick);
    const lbl = textSprite(`${Math.round((i * T_MAX) / 4)}`, '#6d8bab', 30);
    lbl.position.set(1.05, -1.45 + i * 0.97, 0);
    thermo.add(lbl);
  }
  const unit = textSprite('θe (°C)', '#7dd3fc', 34);
  unit.position.set(0, 2.05, 0);
  thermo.add(unit);
  // colonne (hauteur ∝ θe) + repère consigne
  const col = cyl(0.16, 0.16, 1, C.cyan, { emissive: C.cyan, emissiveIntensity: 0.8, transparent: true, opacity: 0.9 });
  thermo.add(col);
  const cst = new THREE.Group();
  const cstMark = box(0.62, 0.075, 0.06, C.amber, { emissive: C.amber, emissiveIntensity: 1.1 });
  cst.add(cstMark);
  thermo.add(cst);
  root.add(thermo);

  let fanAngle = 0;

  return {
    root,
    cameraPos: [8.5, 6.5, 10.5],
    cameraTarget: [0.4, 2.1, 0],
    update(s: SimState, dt: number) {
      // turbine : débit constant (indépendant de la température)
      fanAngle += dt * 7.5;
      spinner.rotation.y = fanAngle;
      // particules : vitesse constante 2,4 u/s (Q constant) — le retard est un TEMPS de vol
      for (const p of parts) {
        p.x += dt * 2.4;
        if (p.x > 5.2) p.x = -5.2;
        p.m.position.x = p.x;
      }
      const f = Math.max(0, Math.min(1.1, s.y / T_MAX));
      const h = Math.max(0.02, f * 3.0);
      col.scale.y = h;
      col.position.y = -1.75 + h / 2;
      cst.position.y = -1.75 + Math.max(0, Math.min(1.1, s.yd / T_MAX)) * 3.0;
      // couleur de l'air et de la braise : bleu → orange
      airMat.color.setRGB(0.13 + 0.82 * f, 0.3 + 0.3 * f, 0.4 - 0.28 * f);
      airMat.opacity = 0.28 + 0.4 * f;
      for (const coil of coils)
        (coil.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.15 + 1.5 * Math.min(1.35, f);
      (pE.material as THREE.MeshStandardMaterial).emissiveIntensity = 0.7 + 0.5 * Math.sin(s.t * 5);
    },
  };
}

export const soufflerieScene: SceneSpec = {
  build,
  consigne: { label: 'Consigne θc (température)', unit: '°C', min: 1, max: 20, step: 0.5, def: 10 },
  outLabel: 'θe',
  outUnit: '°C',
  legend: [
    "La braise rougit (puissance de chauffe), l'air colore la veine, mais la sonde θe est à 1 m : la chaleur met Tr = d·S/Q = 1 s à arriver.",
    "Particules = débit d'air constant Q/S = 1 m/s : le retard de transport est un temps de vol, visible entre la braise et la sonde cyan.",
    "Thermomètre : colonne cyan = θe mesurée, repère ambré = consigne θc. Le retard fait s'effondrer la phase — voir l'onglet Bode.",
  ],
  playDuration: 9,
};
