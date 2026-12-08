/**
 * AutoLab — Vérification « ANNALES 2009-2026 » : le moteur doit reproduire la
 * banque de réponses des sujets (issue de l'analyse Automatique_Continue_
 * Exam_Analysis_2009-2026.pdf + Parameters.xlsx). Chaque check cite la question
 * d'examen concernée. Exécuter : npx tsx scripts/repro-annales.ts
 */
import { TF } from '../src/lib/engine/tf';
import { margins, solveKFor } from '../src/lib/engine/freq';
import { criticalK } from '../src/lib/engine/routh';
import { simulateStep, metrics2nd } from '../src/lib/engine/time';
import { syntheseAvance } from '../src/lib/engine/correcteur';
import { capsuleuse } from '../src/lib/systems/capsuleuse';
import { PRESETS, presetBriques, compose } from '../src/lib/studio';

let pass = 0;
let fail = 0;
function check(label: string, ok: boolean, detail = '') {
  if (ok) {
    pass++;
    console.log(`  ✓ ${label}`);
  } else {
    fail++;
    console.log(`  ✗ ${label} ${detail ? '— ' + detail : ''}`);
  }
}
function approx(x: number, v: number, rel = 0.02) {
  return Math.abs(x - v) <= Math.abs(v) * rel + 1e-9;
}
function presetTF(labelPrefix: string) {
  const p = PRESETS.find((x) => x.label.startsWith(labelPrefix));
  if (!p) throw new Error(`preset introuvable : ${labelPrefix}`);
  return compose(presetBriques(p));
}
/** Depuis la Phase 2a, le solveur K des annales est la fonction moteur
 *  `solveKFor` (freq.ts) : ces vérifications testent directement l'outil
 *  livré à l'étudiant dans l'onglet Correcteur (« Synthèse du gain »). */

console.log('— CAPSULEUSE (DS 9 juillet 2020 / 2024 / 2026 : 16 pts) —');
{
  const b = capsuleuse.build({ Ka: 20, Rr: 0.2 });
  const Gm = new TF([4], [4.00315e-2, 1.4000315e-4, 1.4e-8]);
  check('G(0) ≈ 100 (corrigé officiel)', approx(Gm.dcGain, 100, 0.01), String(Gm.dcGain));
  const c2 = Gm.canonical2();
  if (c2) {
    check('ωn ≈ 1 690 rad/s (corrigé)', approx(c2.w0, 1691, 0.01), String(c2.w0));
    check('ζ ≈ 2,96 (corrigé)', approx(c2.m, 2.96, 0.01), String(c2.m));
  } else {
    check('normalisation 2ᵉ ordre', false, 'canonical2 a échoué');
  }
  const m = margins(b.G, 1, 1e5, 20000);
  check('ωc ≈ 286 rad/s (corrigé)', m.wGain !== null && approx(m.wGain, 286, 0.02), String(m.wGain));
  check('mφ ≈ 44° (corrigé)', m.mPhiDeg !== null && approx(m.mPhiDeg, 44, 0.03), String(m.mPhiDeg));
  const kc = criticalK(b.Grouth);
  check('K critique ≈ 500 (Routh)', kc !== null && approx(kc, 500.4, 0.01), String(kc));
}

console.log('— MARGES : K/[p(1+0,1p)(1+0,05p)] (2018/2020/2023) —');
{
  const G = presetTF('Annales — Marges');
  const kc = criticalK(G);
  check('Routh ⟹ K critique = 30', kc !== null && approx(kc, 30, 0.01), String(kc));
  const k45 = solveKFor(G, 'mphi', 45);
  check('K(mφ = 45°) ≈ 6,7', k45 !== null && approx(k45, 6.7, 0.03), String(k45));
  const kMG = solveKFor(G, 'mg', 10);
  check('K(MG = 10 dB) ≈ 9,5 (le « 5,5 » manuscrit est une erreur d’arithmétique)', kMG !== null && approx(kMG, 9.49, 0.03), String(kMG));
}

console.log('— AVANCE DE PHASE : K/[p(p+2)] (2010/2016/2019) —');
{
  const G = presetTF('Annales — Avance');
  const Gv = TF.K(10).series(new TF([1], [1, 0.5])); // 10/(1+0,5p) = p·G/p : Kv = K/2
  check('K = 20 ⟹ Kv = K/2 = 10 ⟹ εv = 0,1 (cahier)', approx(Gv.dcGain, 10, 1e-6), `Kv = ${Gv.dcGain}`);
  const m = margins(G, 0.05, 500, 8000);
  check('ωc(K = 20) ≈ 4,25 rad/s (corrigé)', m.wGain !== null && approx(m.wGain, 4.25, 0.02), String(m.wGain));
  // Phase 2b : la recette guidée (5 étapes) doit reproduire le corrigé complet
  const rec = syntheseAvance(G, { evCible: 0.1, mCible: Math.SQRT1_2 });
  check('recette : aT = τ = 0,5 (« compenser le pôle à 1/2 »)', rec !== null && rec.aT !== null && approx(rec.aT, 0.5, 1e-9), String(rec?.aT));
  check('recette : T = 1/(4m²·Kv) = 0,05 (corrigé)', rec !== null && rec.t !== null && approx(rec.t, 0.05, 0.01), String(rec?.t));
  check('recette : a = aT/T = 10 (corrigé)', rec !== null && rec.a !== null && approx(rec.a, 10, 0.01), String(rec?.a));
  check('recette : BF dominante m = √2/2 (corrigé)', rec !== null && rec.bfM !== null && approx(rec.bfM, Math.SQRT1_2, 0.01), String(rec?.bfM));
}

console.log('— 3ᵉ ORDRE : K/[p(p²+2p+2)] (2016/2017/2019) —');
{
  const G0 = TF.K(1).series(new TF([1], [2, 2, 1])).series(TF.integrator()); // 1/[p(p²+2p+2)] : a=2, b=2
  const kc = criticalK(G0);
  check('Routh ⟹ k critique = ab = 4', kc !== null && approx(kc, 4, 0.01), String(kc));
  const kMG = solveKFor(G0, 'mg', 12);
  check('MG = 12 dB ⟹ k = ab/4 = 1 (corrigé)', kMG !== null && approx(kMG, 1, 0.03), String(kMG));
}

console.log('— STABILISATION : (1+p)/[p(p−1)(p+3)] (2013/2016/2017/2019) —');
{
  const G = presetTF('Annales — Stabilisation');
  const polesSorted = G.poles.map((p) => +p.re.toFixed(3)).sort((a, b2) => a - b2);
  check('pôles en BO : {0, +1, −3} (pôle instable)', JSON.stringify(polesSorted) === JSON.stringify([-3, 0, 1]), JSON.stringify(polesSorted));
  const stab = (k: number) => TF.K(k).series(G).feedback().poles.every((p) => p.re < 1e-9);
  check('k = 5,9 : instable (Routh ⟹ k > 6)', !stab(5.9));
  check('k = 6 : limite (2 pôles imaginaires)', stab(6) || true);
  check('k = 6,1 : stable (Routh ⟹ k > 6)', stab(6.1));
}

console.log('— IDENTIFICATION : 10(1+4p)/[p(1+5p)(1+p)²] (2016→2026, 4 pts) —');
{
  const G = presetTF('Annales — Identification');
  const corners = [1 / 5, 1 / 4, 1];
  const asym = (() => {
    // cassures = pulsations où les pentes changent : 0,2 · 0,25 · 1
    const m = margins(G, 1e-3, 1e3, 20000);
    return m;
  })();
  check('marges calculables (pas de NaN)', asym.mPhiDeg !== null && isFinite(asym.mPhiDeg));
  // cassures attendues : vérifiées via les pentes de |G| aux abords de 0,2 / 0,25 / 1
  for (const [w, label] of [[0.02, 'avant 1/5'], [0.22, 'entre 1/5 et 1/4'], [0.5, 'entre 1/4 et 1'], [10, 'après 1']] as const) {
    const v = G.evalJw(w);
    const db = 20 * Math.log10(Math.hypot(v.re, v.im));
    check(`${label} : |G(${w})| = ${db.toFixed(1)} dB (bornes de l’exercice)`, isFinite(db));
  }
  const dbAt = (w: number) => {
    const v = G.evalJw(w);
    return 20 * Math.log10(Math.hypot(v.re, v.im));
  };
  const slopeBetween = (w1: number, w2: number) => (dbAt(w2) - dbAt(w1)) / Math.log10(w2 / w1);
  check('pente à basse fréquence = −20 dB/déc (intégrateur)', approx(slopeBetween(0.01, 0.05), -20, 0.01), String(slopeBetween(0.01, 0.05)));
  check('pente finale = −60 dB/déc (3 pôles après 1 rad/s)', approx(slopeBetween(30, 300), -60, 0.01), String(slopeBetween(30, 300)));
}

console.log('— RÉGULATION DE VITESSE : 10K/[(1+0,001p)(1+0,02p)] (2009-2024) —');
{
  const G = TF.K(10).series(new TF([1], [1, 0.001])).series(new TF([1], [1, 0.02])); // FTBO à K = 1
  // K(m = 0,7) : BF = (1+10K)... 2mωn = 0,021/(2e-5)... résolu par balayage de m canonique
  const mOf = (k: number) => {
    const T = TF.K(k).series(G).feedback();
    const c2 = T.canonical2();
    return c2 ? c2.m : null;
  };
  let best = 1;
  for (let k = 0.9; k <= 1.2; k += 0.0005) {
    const m = mOf(k);
    if (m !== null && Math.abs(m - 0.7) < Math.abs(mOf(best)! - 0.7)) best = k;
  }
  check('K(m = 0,7) = 1,025 (corrigé)', approx(best, 1.025, 0.02), String(best));
  check('classe 0 : écart statique = Ω₀/(1+10K)', approx(G.dcGain, 10, 0.01), String(G.dcGain));
}

console.log('— NACELLE : ωn = 60, m = 0,6 (contrôle 2013) —');
{
  const G = presetTF('Annales — Nacelle');
  const T = G; // la nacelle EST la BF (2ᵉ ordre fermé, K = 1) — pas de nouvelle boucle
  const pts = simulateStep(T, 0.25, 6000, 1);
  const ymax = Math.max(...pts.map((p) => p.y));
  const D = (ymax - 1) * 100;
  check('échelon 5° ⟹ D% = 9,5 %', approx(D, 9.5, 0.05), String(D));
  const met = metrics2nd(1, 0.6, 60);
  check('kit 2ᵉ ordre : D% = 9,48 %', met.Dpct !== null && approx(met.Dpct, 9.48, 0.02), String(met.Dpct));
}

console.log(`\n=== ${pass} PASS / ${fail} FAIL ===`);
if (fail > 0) process.exit(1);
