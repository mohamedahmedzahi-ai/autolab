/**
 * AutoLab — sonde préalable au MODE TP (ÉTAPE 7) : calcule avec le moteur
 * exactement ce que les onglets afficheront, pour écrire les corrigés
 * du fascicule avec les vrais nombres.
 * Exécuter : npx tsx scripts/tp-probe.ts
 */
import { TF } from '../src/lib/engine/tf';
import { simulateStep, metrics2nd } from '../src/lib/engine/time';
import { margins } from '../src/lib/engine/freq';
import { buildCorrecteur } from '../src/lib/engine/correcteur';
import { autoRange, numericPerf } from '../src/lib/studio';
import { antenne } from '../src/lib/systems/antenne';
import { mcc } from '../src/lib/systems/mcc';
import { navire } from '../src/lib/systems/navire';

/* ===== mêmes calculs que l'onglet Temporel ===== */
function dpctAffiche(T: TF): number | null {
  const c2 = T.canonical2();
  if (c2) return metrics2nd(c2.K, c2.m, c2.w0).Dpct;
  const poles = T.poles;
  const maxRe = Math.max(...poles.map((p) => p.re), 0);
  const taus = poles.filter((p) => p.re < -1e-9).map((p) => 1 / Math.abs(p.re));
  const tauDom = taus.length ? Math.max(...taus) : 1;
  const tMax = maxRe > 1e-9 ? Math.min(Math.max(3 / maxRe, 1), 20) : Math.min(Math.max(5 * tauDom, 2), 80);
  return numericPerf(simulateStep(T, tMax, 1600)).Dpct;
}
function marges(G: TF) {
  const [wMin, wMax] = autoRange(G);
  return margins(G, wMin / 1.5, wMax * 1.5, 8000);
}
const r = (x: number | null | undefined, d = 2) =>
  x === null || x === undefined || !isFinite(x) ? String(x) : x.toFixed(d).replace('.', ',');

/* ===== TP1 — MCC ===== */
const W0 = (90 * 1.35) / (1 + 1.55 * 90 * 1.35);
const R5 = 19 / W0;
const T10 = (29.6 * 1.35 * 90) / (1 + 1.55 * 1.35 * 90 + 29.6 * 1.35 * 90);
const T20 = -90 / (1 + 1.55 * 1.35 * 90 + 29.6 * 1.35 * 90);
console.log('== TP1 MCC ==');
console.log('W0 =', r(W0, 4), ' R(eps 5%) =', r(R5, 2), ' T10 =', r(T10, 4), ' T20 =', r(T20, 4));
console.log('Omega(inf) =', r(T10 * 157 + T20 * 12, 2), ' chute Cr =', r(Math.abs(T20 * 12), 3));
console.log('eps 3D (157, sans Cr) =', r(157 * (1 - T10), 2));
console.log('mcc build outputs:', JSON.stringify(mcc.build({ R: 29.6, ke: 1.55, Cr: 12 }).outputs, null, 0));
console.log('mcc build outputs (Cr=0):', JSON.stringify(mcc.build({ R: 29.6, ke: 1.55, Cr: 0 }).outputs, null, 0));

/* ===== TP2 — antenne ===== */
console.log('\n== TP2 antenne ==');
const gA = (A: number, La: number) => antenne.build({ A, La }).G;
const T312 = gA(312.5, 0).feedback();
console.log('A=312,5 La=0 : FTBF', T312.toString());
const c312 = T312.canonical2();
if (c312) console.log('  m =', r(c312.m, 4), ' w0 =', r(c312.w0, 2), ' D% exact =', r(metrics2nd(c312.K, c312.m, c312.w0).Dpct, 2), ' tr5 =', r(metrics2nd(c312.K, c312.m, c312.w0).tr5, 2));
console.log('  D% affiché =', r(dpctAffiche(T312), 2));
console.log('A=100 La=0 : D% affiché =', r(dpctAffiche(gA(100, 0).feedback()), 2));
console.log('A=3000 La=3mH : D% affiché =', r(dpctAffiche(gA(3000, 0.003).feedback()), 2));
const m6000 = marges(gA(6000, 0.003));
console.log('A=6000 La=3mH : mφ =', r(m6000.mPhiDeg, 2), ' mG =', r(m6000.mGDdB, 2), ' (wG =', r(m6000.wGain, 2), ')');
const m312 = marges(gA(312.5, 0));
console.log('A=312,5 La=0 : mφ =', r(m312.mPhiDeg, 2), ' mG =', r(m312.mGDdB, 2));
console.log('K crit (Routh) =', r(antenne.build({ A: 1, La: 0.003 }).Grouth ? undefined : undefined));
import { criticalK } from '../src/lib/engine/routh';
console.log('K crit =', r(criticalK(antenne.build({ A: 6000, La: 0.003 }).Grouth, 1e9), 1));

/* ===== TP3 — navire + mcc ===== */
console.log('\n== TP3 navire/mcc ==');
const Gn = navire.build({ Kr: 20, K: 0.05, tau: 10 }).G;
console.log('navire G =', Gn.toString(), ' epsp% =', r(1 / (1 + 20 * 0.05) * 100, 1));
const CI = buildCorrecteur({ structure: 'I', pidForm: 'mixte', gr: 1, ti: 10, td: 0.1, aPh: 4, tPh: 0.5 })!;
const TI = CI.series(Gn).feedback();
console.log('I(10) FTBF =', TI.toString(), ' D% =', r(dpctAffiche(TI), 2), ' final =', r(TI.dcGain, 4));
const CPI = buildCorrecteur({ structure: 'PI', pidForm: 'mixte', gr: 1, ti: 10, td: 0.1, aPh: 4, tPh: 0.5 })!;
const TPI = CPI.series(Gn).feedback();
console.log('PI(10) FTBF =', TPI.toString(), ' D% =', r(dpctAffiche(TPI), 2), ' dcGain =', r(TPI.dcGain, 4));
const Gm = mcc.build({ R: 29.6, ke: 1.55, Cr: 12 }).G;
console.log('mcc G =', Gm.toString(), ' epsp% =', r(1 / (1 + 29.6 * W0) * 100, 2));
const CPIm = buildCorrecteur({ structure: 'PI', pidForm: 'mixte', gr: 1, ti: 0.09, td: 0.1, aPh: 4, tPh: 0.5 })!;
const TPIm = CPIm.series(Gm).feedback();
console.log('mcc PI(0,09) dcGain =', r(TPIm.dcGain, 4), ' D% =', r(dpctAffiche(TPIm), 2));

/* ===== TP4 — antenne PID ===== */
console.log('\n== TP4 antenne PID ==');
const G4 = antenne.build({ A: 3000, La: 0.003 }).G;
console.log('G(A=3000) =', G4.toString(), ' classe =', G4.classe);
console.log('dominant tau: poles de G =', G4.poles.map((p) => r(p.re, 3)).join(' ; '));
const mG4 = marges(G4);
console.log('A=3000 sans corr : mφ =', r(mG4.mPhiDeg, 2), ' mG =', r(mG4.mGDdB, 2));
console.log('epsv (pente 1) = 1/Kv =', r(0.0912 / 9, 5), ' rad ; rampe 0,3 →', r(0.3 * 0.0912 / 9, 5), 'rad');
console.log('D% sans corr (A=3000) =', r(dpctAffiche(G4.feedback()), 2));
// PI compensé
const CPId = (ti: number, td: number) =>
  buildCorrecteur({ structure: 'PID', pidForm: 'mixte', gr: 1, ti, td, aPh: 4, tPh: 0.5 })!;
const CPI4 = buildCorrecteur({ structure: 'PI', pidForm: 'mixte', gr: 1, ti: 0.063, td: 0.1, aPh: 4, tPh: 0.5 })!;
const GCPI = CPI4.series(G4);
console.log('PI(0,063) : classe =', GCPI.classe);
const TPI4 = GCPI.feedback();
const maxRe = Math.max(...TPI4.poles.map((p) => p.re));
console.log('PI(0,063) boucle : maxRe(pôles FTBF) =', r(maxRe, 3), '→', maxRe > 1e-9 ? 'INSTABLE' : 'stable');
// scan Td minimal (pas du slider = 0,005 s)
let tdMin: number | null = null;
for (let td = 0.005; td <= 5.0001; td += 0.005) {
  const T = CPId(0.063, td).series(G4).feedback();
  const mre = Math.max(...T.poles.map((p) => p.re));
  if (mre < -1e-9) {
    tdMin = Math.round(td * 1000) / 1000;
    break;
  }
}
console.log('Td minimal stable (pas 0,005) =', tdMin);
for (const td of [0.005, 0.01, 0.05, 0.1, 0.2]) {
  const T = CPId(0.063, td).series(G4).feedback();
  const mre = Math.max(...T.poles.map((p) => p.re));
  console.log(`  Td=${r(td, 3)} : maxRe = ${r(mre, 4)} ${mre < -1e-9 ? 'stable' : 'INSTABLE'} D% = ${r(dpctAffiche(T), 1)}`);
}
const Tfinal = CPId(0.063, 0.05).series(G4).feedback();
const mFinal = marges(CPId(0.063, 0.05).series(G4));
console.log('PID(0,063 ; 0,05) : D% =', r(dpctAffiche(Tfinal), 2), ' mφ =', r(mFinal.mPhiDeg, 2), ' mG =', r(mFinal.mGDdB, 2), ' dcGain =', r(Tfinal.dcGain, 4), ' classe(Gc) =', CPId(0.063, 0.05).series(G4).classe);
// rampe : epsilon v avec PID (classe 2)
const Gc2 = CPId(0.063, 0.05).series(G4);
console.log('Kv équivalent (p·Gc en 0) :', r(Gc2.num[0] / Gc2.den[1], 2), '→ εv =', r(Gc2.den[1] / Gc2.num[0], 5));
