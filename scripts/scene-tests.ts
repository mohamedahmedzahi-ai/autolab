/**
 * AutoLab — Tests des scènes 3D (ÉTAPE 4).
 * Construit chaque scène en Node (Three.js fonctionne sans WebGL tant qu'on
 * ne rend pas), puis appelle update() sur une trajectoire complète
 * (montée, dépassement, divergence, consignes négatives, pause).
 * Vérifie aussi : registre complet (8/8), consignes cohérentes, caméras.
 */
import * as THREE from 'three';
import { SCENES } from '../src/lib/three/scenes';
import { SYSTEMS } from '../src/lib/systems';
import type { SimState } from '../src/lib/three/types';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, extra = '') {
  if (cond) {
    pass++;
    console.log(`  ✓ ${name}${extra ? ' — ' + extra : ''}`);
  } else {
    fail++;
    console.log(`  ✗ ${name}${extra ? ' — ' + extra : ''}`);
  }
}

// 1. Registre : chaque système a sa scène
console.log('\n[1] Registre des scènes');
for (const s of SYSTEMS) {
  const spec = SCENES[s.id];
  check(
    `scène présente pour « ${s.id} »`,
    !!spec,
    spec ? `${spec.consigne.label} (def ${spec.consigne.def} ${spec.consigne.unit})` : 'MANQUANTE',
  );
}
check(
  'aucune scène orpheline',
  Object.keys(SCENES).every((k) => SYSTEMS.some((s) => s.id === k)),
  `${Object.keys(SCENES).length} scènes`,
);

// 2. Construction + update sur trajectoire complète
console.log('\n[2] Construction + update()');
for (const [id, spec] of Object.entries(SCENES)) {
  let ok = true;
  let err = '';
  let count = 0;
  try {
    const h = spec.build();
    check(`${id} : root est un Object3D`, h.root instanceof THREE.Object3D);
    check(
      `${id} : caméra définie`,
      Array.isArray(h.cameraPos) && h.cameraPos.length === 3 && Array.isArray(h.cameraTarget),
    );
    check(
      `${id} : légende (≥2 lignes)`,
      spec.legend.length >= 2,
      `${spec.legend.length} lignes`,
    );
    check(
      `${id} : consigne min < def ≤ max`,
      spec.consigne.min < spec.consigne.def && spec.consigne.def <= spec.consigne.max,
    );
    const states: SimState[] = [];
    // trajectoire réaliste : montée + oscillation amortie
    const yd = spec.deg ? (spec.consigne.def * Math.PI) / 180 : spec.consigne.def;
    for (let i = 0; i <= 40; i++) {
      const t = i / 10;
      const y = yd * (1 - Math.exp(-t) * Math.cos(3 * t));
      states.push({ t, y, yd, e: yd - y, playing: true });
    }
    // cas limites : divergence (instabilité), consigne négative, pause
    states.push({ t: 12, y: yd * 50, yd, e: yd - yd * 50, playing: true });
    states.push({ t: 12.1, y: -yd * 3, yd: -yd, e: -yd + yd * 3, playing: true });
    states.push({ t: 12.2, y: yd, yd, e: 0, playing: false });
    states.push({ t: 0, y: 0, yd, e: yd, playing: false });
    for (const st of states) {
      h.update(st, 1 / 60);
      count++;
    }
    h.dispose?.();
  } catch (e) {
    ok = false;
    err = e instanceof Error ? e.message : String(e);
  }
  check(`${id} : update() × ${count} sans exception`, ok, err);
}

console.log(`\n==== ${pass} PASS / ${fail} FAIL ====`);
process.exit(fail ? 1 : 0);
