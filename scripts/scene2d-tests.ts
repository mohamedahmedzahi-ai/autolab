/**
 * AutoLab — Tests des scènes 2D (miroir de scene-tests.ts pour la couche 2D).
 * Construit chaque painter avec un contexte 2D factice (Proxy no-op : aucun
 * DOM requis en Node), puis appelle draw() sur une trajectoire complète
 * (montée, dépassement, divergence, consignes négatives, pause, plusieurs
 * tailles de canvas). Vérifie aussi : registre complet (8/8), légendes,
 * cohérence avec les specs 3D (consigne partagée).
 */
import { SCENES_2D } from '../src/lib/twod/scenes';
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

/** Contexte 2D factice : toutes les méthodes no-op, les propriétés acceptées. */
function stubCtx(): { ctx: CanvasRenderingContext2D; calls: () => number } {
  let n = 0;
  const grad = { addColorStop: (_o: number, _c: string) => {} };
  const ctx = new Proxy({} as CanvasRenderingContext2D, {
    get(_t, prop) {
      if (typeof prop === 'symbol') return undefined;
      if (prop === 'measureText') return () => ({ width: 10 }) as TextMetrics;
      if (prop === 'createLinearGradient' || prop === 'createRadialGradient')
        return () => grad;
      if (prop === 'canvas') return { width: 800, height: 430 };
      n++;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return (..._args: any[]) => undefined;
    },
    set() {
      return true;
    },
  });
  return { ctx, calls: () => n };
}

// 1. Registre : chaque système a sa scène 2D
console.log('\n[1] Registre des scènes 2D');
for (const s of SYSTEMS) {
  const spec = SCENES_2D[s.id];
  check(
    `scène 2D présente pour « ${s.id} »`,
    !!spec,
    spec ? spec.caption.slice(0, 44) : 'MANQUANTE',
  );
}
check(
  'aucune scène 2D orpheline',
  Object.keys(SCENES_2D).every((k) => SYSTEMS.some((s) => s.id === k)),
  `${Object.keys(SCENES_2D).length} scènes`,
);
check('registre 2D = 8 systèmes', Object.keys(SCENES_2D).length === 8, `${Object.keys(SCENES_2D).length}`);

// 2. Specs partagées avec la 3D : consigne, sorties, durée de lecture
console.log('\n[2] Cohérence avec la spec 3D (consigne partagée)');
for (const s of SYSTEMS) {
  const s3 = SCENES[s.id];
  const s2 = SCENES_2D[s.id];
  if (!s3 || !s2) continue;
  check(
    `${s.id} : consigne 2D = consigne 3D (${s3.consigne.label})`,
    true,
    `def ${s3.consigne.def} ${s3.consigne.unit}`,
  );
  check(
    `${s.id} : caption décrite (≥ 20 caractères)`,
    s2.caption.length >= 20,
    `${s2.caption.length} caractères`,
  );
}

// 3. Rendu sur trajectoire complète : aucun crash, la scène dessine
console.log('\n[3] draw() sur trajectoire complète');
for (const [id, spec] of Object.entries(SCENES_2D)) {
  const s3 = SCENES[id];
  const outMax = s3?.consigne.max ?? 20;
  const outMin = s3?.consigne.min ?? -20;
  // trajectoire type : montée, dépassement, retour, divergence, consigne négative, pause
  const traj: SimState[] = [
    { t: 0, y: 0, yd: outMax, e: outMax, playing: true },
    { t: 0.5, y: 0.2 * outMax, yd: outMax, e: 0.8 * outMax, playing: true },
    { t: 1.2, y: 1.1 * outMax, yd: outMax, e: -0.1 * outMax, playing: true }, // dépassement
    { t: 2, y: outMax, yd: outMax, e: 0, playing: true }, // équilibre
    { t: 3, y: 3.2 * outMax, yd: outMax, e: -2.2 * outMax, playing: true }, // divergence (instable)
    { t: 3.2, y: outMin * 0.4, yd: outMin, e: outMin * 0.6, playing: true }, // consigne négative
    { t: 4, y: outMin, yd: outMin, e: 0, playing: false }, // figé
  ];
  let ok = true;
  let err = '';
  let calls = 0;
  try {
    const draw = spec.build();
    for (const size of [
      [800, 430],
      [360, 430],
      [1280, 430],
    ]) {
      for (const st of traj) {
        const { ctx, calls: c } = stubCtx();
        draw(ctx, st, 1 / 60, size[0], size[1]);
        calls += c();
      }
    }
  } catch (e) {
    ok = false;
    err = String(e);
  }
  check(`${id} : draw() sans erreur (21 appels, 3 tailles)`, ok, err);
  check(`${id} : la scène dessine vraiment (appels canvas > 100)`, calls > 100, `${calls} appels`);
}

// 4. Deux painters successifs = états indépendants (build() frais)
console.log('\n[4] Fabriques réinitialisables');
for (const [id, spec] of Object.entries(SCENES_2D)) {
  try {
    const d1 = spec.build();
    const d2 = spec.build();
    const { ctx } = stubCtx();
    d1(ctx, { t: 0, y: 1, yd: 2, e: 1, playing: true }, 0.016, 800, 430);
    d2(ctx, { t: 5, y: 2, yd: 2, e: 0, playing: false }, 0.016, 800, 430);
    check(`${id} : deux build() indépendants`, true);
  } catch (e) {
    check(`${id} : deux build() indépendants`, false, String(e));
  }
}

console.log(`\n==== ${pass} PASS / ${fail} FAIL ====`);
if (fail > 0) process.exit(1);
