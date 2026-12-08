/**
 * AutoLab — Tests du MODE TP (ÉTAPE 7)
 * Vérifie : structure des 4 fascicules (ids uniques, chaque valeur attendue
 * calculable et finie, chaque QCM a exactement une bonne réponse, corrigés
 * présents), VALEURS ATTENDUES (recoupées avec les annales : W₀ = 0,642 et
 * R = 29,6 du TD Série 2, D% = 9 % et A max = 12 166 du DS 2016, mG = 6,1 dB
 * à A = 6 000, navire I → m = 0,5, MCC εp = 5 % → 0 avec PI, antenne PI
 * compensé instable puis sauvé par la dérivée), et cohérence avec ce que les
 * ONGLETS affichent (mêmes fonctions : dpctAffiche, margesAffichees).
 * Exécuter : npx tsx scripts/tp-tests.ts
 */
import { TF } from '../src/lib/engine/tf';
import { buildCorrecteur } from '../src/lib/engine/correcteur';
import type { CorrecteurState } from '../src/lib/engine/correcteur';
import { TPS, getTP, tpItems, verifieRow, dpctAffiche, allRows, allQcms } from '../src/lib/tp';
import { mcc } from '../src/lib/systems/mcc';
import { antenne } from '../src/lib/systems/antenne';
import { navire } from '../src/lib/systems/navire';

let pass = 0;
let fail = 0;

function check(name: string, cond: boolean, detail = '') {
  if (cond) {
    pass++;
    console.log(`  PASS  ${name}`);
  } else {
    fail++;
    console.log(`  FAIL  ${name}  ${detail}`);
  }
}

function approx(a: number, b: number, tol = 1e-3): boolean {
  if (!isFinite(a) || !isFinite(b)) return a === b;
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
}

function corr(structure: CorrecteurState['structure'], gr: number, ti: number, td = 0.1): CorrecteurState {
  return { structure, pidForm: 'mixte', gr, ti, td, aPh: 4, tPh: 0.5 };
}
const Gant = (A: number, La: number) => antenne.build({ A, La }).G;

/* ============ 1. Structure ============ */
console.log('== Structure ==');
check('4 TPs (tp1..tp4)', TPS.length === 4 && TPS.every((t, i) => t.id === `tp${i + 1}`));
check(
  'ids de steps uniques par TP + titres/corrigés/consignes présents',
  TPS.every((tp) => {
    const ids = new Set<string>();
    for (const st of tp.steps) {
      if (ids.has(st.id)) return false;
      ids.add(st.id);
      if (!st.titre || !st.but || !st.consignes.length) return false;
      for (const r of st.rows ?? []) if (!r.corrige || !r.label) return false;
      if (st.qcm && !st.qcm.corrige) return false;
    }
    return true;
  }),
);
check(
  'chaque step a au moins un item (row ou qcm)',
  TPS.every((tp) => tp.steps.every((s) => (s.rows?.length ?? 0) + (s.qcm ? 1 : 0) > 0)),
);
check(
  'chaque QCM a exactement une bonne réponse (≥ 3 choix)',
  allQcms().every(({ qcm }) => qcm.choices.length >= 3 && qcm.choices.filter((c) => c.ok).length === 1),
);
check(
  'toutes les valeurs attendues sont finies',
  allRows().every(({ row }) => {
    const v = row.expected();
    return typeof v === 'number' && isFinite(v);
  }),
);
check(
  'chaque relevé a une tolérance et un nombre d\u2019items cohérent',
  allRows().every(({ row }) => (row.tolRel ?? 0) > 0 || (row.tolAbs ?? 0) > 0) && TPS.every((t) => tpItems(t) > 0),
);
check('les liens pointent vers des onglets existants', (() => {
  const okTabs = new Set(['chaine', 'sim3d', 'correcteur', 'bode', 'nyquist', 'black', 'routh', 'temporel', 'precision', 'etude']);
  const sysIds = new Set([mcc.id, antenne.id, navire.id]);
  return TPS.every((tp) => tp.steps.every((s) => {
    if (!s.lien) return true;
    const m = s.lien.href.match(/^\/systemes\/([a-z]+)\?tab=([a-z0-9]+)$/);
    return !!m && sysIds.has(m[1]) && okTabs.has(m[2]);
  }));
})());

/* ============ 2. TP1 — MCC (Série 2 Ex3) ============ */
console.log('== TP1 — MCC ==');
const rows1 = new Map(allRows().filter((r) => r.tp === 'tp1').map((r) => [r.row.id, r.row]));
const W0 = rows1.get('tp1-m2-r1')!;
check('W₀ = 0,642 (gain statique boucle interne, TD)', approx(W0.expected(), 0.6418, 5e-4), String(W0.expected()));
check('W₀ : la lecture de l\u2019élève « 0,642 » est acceptée', verifieRow(W0, 0.642));
check('W₀ : 0,7 rejeté', !verifieRow(W0, 0.7));
const R5 = rows1.get('tp1-m3-r1')!;
check('R = 29,6 (question du TD : ε = 5 %)', approx(R5.expected(), 29.6, 3e-3), String(R5.expected()));
check('R : « 29,6 » accepté (réponse du TD)', verifieRow(R5, 29.6));
const Omg = rows1.get('tp1-m4-r1')!;
check('Ω(∞) = 148,86 rad/s', approx(Omg.expected(), 148.86, 1e-3), String(Omg.expected()));
const outOmega = mcc.build({ R: 29.6, ke: 1.55, Cr: 12 }).outputs.find((o) => o.label.startsWith('Ω(∞)'))!;
check('cohérence avec l\u2019onglet Chaîne du module MCC (affiche 148,9)', outOmega.value.startsWith('148,9'), outOmega.value);
const chute = rows1.get('tp1-m5-r1')!;
const outPerte = mcc.build({ R: 29.6, ke: 1.55, Cr: 12 }).outputs.find((o) => o.label.startsWith('Perte'))!;
check('chute Cr = 0,285 rad/s, cohérente avec l\u2019affichage « 0,3 »', approx(chute.expected(), 0.285, 1e-2) && outPerte.value.startsWith('0,3'), `${chute.expected()} / ${outPerte.value}`);
check('chute : la lecture « 0,3 » est acceptée', verifieRow(chute, 0.3));
const eps3d = rows1.get('tp1-m6-r1')!;
check('ε 3D = 7,85 rad/s (5 % de 157)', approx(eps3d.expected(), 7.85, 5e-3), String(eps3d.expected()));

/* ============ 3. TP2 — antenne (DS 2016/2019) ============ */
console.log('== TP2 — Antenne ==');
const rows2 = new Map(allRows().filter((r) => r.tp === 'tp2').map((r) => [r.row.id, r.row]));
const d9 = rows2.get('tp2-m2-r1')!;
check('D% = 9,0 % à A = 312,5 (DS 2016 II-3a)', approx(d9.expected(), 9.0, 5e-3), String(d9.expected()));
check('D% : « 9 » accepté (valeur du sujet)', verifieRow(d9, 9));
const m9 = rows2.get('tp2-m2-r2')!;
check('m = 0,608 à A = 312,5', approx(m9.expected(), 0.608, 3e-3), String(m9.expected()));
check('m : « 0,6 » accepté (abaque du cours)', verifieRow(m9, 0.6));
const d100 = rows2.get('tp2-m3-r1')!;
check('D% = 0 à A = 100 (m > 1 : apériodique)', d100.expected() === 0, String(d100.expected()));
const d3000 = rows2.get('tp2-m3-r2')!;
check('D% ≈ 62 % à A = 3 000', d3000.expected() > 50 && d3000.expected() < 75, String(d3000.expected()));
const mphi6 = rows2.get('tp2-m4-r1')!;
check('mφ = 8,1° à A = 6 000', approx(mphi6.expected(), 8.1, 1.5e-2), String(mphi6.expected()));
const mg6 = rows2.get('tp2-m4-r2')!;
check('mG = 6,14 dB = 20·log(12 166/6 000) à A = 6 000', approx(mg6.expected(), 6.14, 5e-3), String(mg6.expected()));
check('mG : cohérent avec le K critique de Routh', approx(mg6.expected(), 20 * Math.log10(12166.08 / 6000), 5e-3));
const kcrit = rows2.get('tp2-m5-r1')!;
check('A max = 12 166 (Routh, DS 2016 II-2)', approx(kcrit.expected(), 12166, 1e-4), String(kcrit.expected()));
check('A max : « 12 166 » accepté (copie 2019)', verifieRow(kcrit, 12166));
check('A max : « 12 000 » rejeté', !verifieRow(kcrit, 12000));

/* ============ 4. TP3 — navire + MCC ============ */
console.log('== TP3 — Navire/MCC ==');
const rows3 = new Map(allRows().filter((r) => r.tp === 'tp3').map((r) => [r.row.id, r.row]));
check('navire εp = 50 % (classe 0)', rows3.get('tp3-m1-r1')!.expected() === 50);
check('navire : 45° d\u2019erreur sur un cap de 90°', rows3.get('tp3-m1-r2')!.expected() === 45);
const Gn = navire.build({ Kr: 20, K: 0.05, tau: 10 }).G;
const Ti = buildCorrecteur(corr('I', 1, 10))!.series(Gn).feedback();
check(
  'I seul : D% = 16,3 % (m = 0,5 exact : 100·e^(−π/√3))',
  approx(rows3.get('tp3-m3-r2')!.expected(), 16.30, 5e-3) &&
    approx(rows3.get('tp3-m3-r2')!.expected(), 100 * Math.exp(-Math.PI / Math.sqrt(3)), 5e-3),
  String(rows3.get('tp3-m3-r2')!.expected()),
);
check('I seul : la valeur affichée par l\u2019onglet coïncide', approx(dpctAffiche(Ti) ?? -1, rows3.get('tp3-m3-r2')!.expected(), 1e-6));
const Tpi = buildCorrecteur(corr('PI', 1, 10))!.series(Gn).feedback();
check('PI compensé : D% = 0 (FTBF sans dépassement)', rows3.get('tp3-m4-r1')!.expected() === 0);
check('PI compensé : τ_BF = 10 s (τ/(KrK))', rows3.get('tp3-m4-r2')!.expected() === 10);
check('εp avant = 5,0 % (TD Série 2)', approx(rows3.get('tp3-m5-r1')!.expected(), 5.0, 3e-3), String(rows3.get('tp3-m5-r1')!.expected()));
check('εp après PI = 0 (classe 1)', rows3.get('tp3-m5-r2')!.expected() === 0);
// (le vrai contrôle : les FTBF corrigées ont un gain statique de 1)
const Gm = mcc.build({ R: 29.6, ke: 1.55, Cr: 12 }).G;
const Tm = buildCorrecteur(corr('PI', 1, 0.09))!.series(Gm).feedback();
check('MCC + PI(0,09) : s(∞) = 1,000 (εp = 0)', approx(Tm.dcGain, 1, 1e-9), String(Tm.dcGain));

/* ============ 5. TP4 — antenne PID ============ */
console.log('== TP4 — Antenne PID ==');
const rows4 = new Map(allRows().filter((r) => r.tp === 'tp4').map((r) => [r.row.id, r.row]));
const epsv = rows4.get('tp4-m1-r3')!;
check('εv = 0,0101 rad (1/Kv = 0,0912/9)', approx(epsv.expected(), 0.010133, 3e-3), String(epsv.expected()));
check('εv × 0,3 = 3,0 mrad : la rampe 0,3 rad/s du DS 2016 II-3b', approx(0.3 * epsv.expected(), 0.00304, 2e-3), String(0.3 * epsv.expected()));
check('D% sans correcteur ≈ 62 % à A = 3 000', rows4.get('tp4-m1-r1')!.expected() > 50 && rows4.get('tp4-m1-r1')!.expected() < 75);
check('mφ = 17° à A = 3 000', approx(rows4.get('tp4-m1-r2')!.expected(), 17.05, 1e-2), String(rows4.get('tp4-m1-r2')!.expected()));
// PI compensé : classe 2 et instable (le moteur le dit)
const G4 = Gant(3000, 0.003);
const CPI4 = buildCorrecteur(corr('PI', 1, 0.063))!;
const GCPI = CPI4.series(G4);
check('PI(0,063) : C·G de classe 2', GCPI.classe === 2, String(GCPI.classe));
const TPI4 = GCPI.feedback();
const maxRePI = Math.max(...TPI4.poles.map((p) => p.re));
check('PI(0,063) : boucle instable (pôles à droite) — la promesse du QCM', maxRePI > 1e-9, String(maxRePI));
const tdmin = rows4.get('tp4-m4-r1')!;
check('Td minimal stable = 0,005 s (pas du slider)', tdmin.expected() === 0.005, String(tdmin.expected()));
check('Td : « 0,005 » accepté, « 0 » rejeté', verifieRow(tdmin, 0.005) && !verifieRow(tdmin, 0));
const d05 = rows4.get('tp4-m5-r1')!;
const d10 = rows4.get('tp4-m5-r2')!;
check('D% ≈ 13 % à Td = 0,05 s', d05.expected() > 10 && d05.expected() < 17, String(d05.expected()));
check('D% ≈ 5,4 % à Td = 0,1 s (l\u2019optimum)', d10.expected() > 4 && d10.expected() < 7, String(d10.expected()));
const CPID = buildCorrecteur(corr('PID', 1, 0.063, 0.05))!;
const TPID = CPID.series(G4).feedback();
check('PID(0,063 ; 0,05) : boucle stable', Math.max(...TPID.poles.map((p) => p.re)) < -1e-9);
check('PID : C·G de classe 2 (εv = 0)', CPID.series(G4).classe === 2);
check('εv avec PID = 0', rows4.get('tp4-m5-r3')!.expected() === 0);

/* ============ 6. Cohérence générale moteur ============ */
console.log('== Cohérence ==');
check(
  'dpctAffiche(FTBF canonique) = formule exacte du cours (antenne A = 312,5)',
  approx(dpctAffiche(Gant(312.5, 0).feedback()) ?? NaN, 9.02, 5e-3),
);
const t1 = getTP('tp1');
const tX = getTP('inconnu');
check('getTP : tp1 trouvé, id inconnu → undefined', !!t1 && tX === undefined);
check('tpItems cohérent (TP1 : 7 items)', t1 ? tpItems(t1) === 7 : false, t1 ? String(tpItems(t1)) : '-');

console.log(`\n===== RÉSULTAT : ${pass} PASS / ${fail} FAIL =====`);
if (fail > 0) process.exit(1);
