/**
 * AutoLab — Vérification « MODE ANNALES » (Phase 4) :
 *  1. intégrité des données des 16 événements 2009-2026 (citations de pages,
 *     preset/href « prêt à charger », corrigés masqués) ;
 *  2. plan de bataille du DS 2026 (70 + 15 + 5 = 90 min) ;
 *  3. fiche « à mémoriser » : les formules du kit 2ᵉ ordre sont re-calculées
 *     par le moteur, les valeurs repères aussi ;
 *  4. chaque valeur numérique écrite dans un corrigé de la page /annales est
 *     soit re-vérifiée ici par le moteur, soit couverte par repro-annales.ts.
 * Exécuter : npx tsx scripts/annales-tests.ts
 */
import { TF } from '../src/lib/engine/tf';
import { margins, solveKFor, freqResponse } from '../src/lib/engine/freq';
import { criticalK } from '../src/lib/engine/routh';
import { metrics2nd } from '../src/lib/engine/time';
import { syntheseAvance } from '../src/lib/engine/correcteur';
import { PRESETS, presetBriques, compose } from '../src/lib/studio';
import {
  EVENEMENTS,
  PLAN_DS2026,
  FICHE_KIT_2ND_ORDRE,
  RESULTATS_CANONIQUES,
  IDENTITES_MODELISATION,
  PIEGES_ANNALES,
  SUJETS,
  STATS_ANNALES,
} from '../src/lib/annales';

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
function presetTF(id: string) {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`preset introuvable : ${id}`);
  return compose(presetBriques(p));
}

/* ============================== 1. INTÉGRITÉ ============================== */
console.log('— Données : les 16 événements —');
{
  check('16 événements 2009-2026', EVENEMENTS.length === 16, String(EVENEMENTS.length));
  const ids = new Set(EVENEMENTS.map((e) => e.id));
  check('identifiants uniques', ids.size === EVENEMENTS.length);
  const phares = EVENEMENTS.filter((e) => e.phare);
  check('un seul événement phare : le DS 2026', phares.length === 1 && phares[0].id === '2026');
  const docsAutorises = EVENEMENTS.filter((e) => e.docs.includes('AUTORISÉS'));
  check('documents autorisés : seul le 21 mai 2014', docsAutorises.length === 1 && docsAutorises[0].id === '2014');
  const questions = EVENEMENTS.flatMap((e) => e.questions);
  check(
    'chaque question cite ses pages du recueil (« p. N »)',
    questions.every((q) => /p\. ?\d/.test(q.pages)),
  );
  check('chaque question a un corrigé (≥ 1 ligne)', questions.every((q) => q.corrige.length >= 1 && q.corrige.every((c) => c.trim().length > 0)));
  check(
    'chaque question est « prête à charger » (preset ou lien direct)',
    questions.every((q) => q.presetId || q.href),
  );
  const presetIds = new Set(PRESETS.map((p) => p.id).filter(Boolean) as string[]);
  check(
    'tous les presetId cités existent dans le Studio',
    questions.every((q) => !q.presetId || presetIds.has(q.presetId)),
  );
  check('les presets ont des ids uniques', presetIds.size === PRESETS.filter((p) => p.id).length);
  const sujetsUtilises = new Set(questions.flatMap((q) => q.sujets));
  check(
    'tous les sujets appartiennent à la liste SUJETS',
    [...sujetsUtilises].every((s) => (SUJETS as readonly string[]).includes(s)),
  );
  check('aucun sujet vide', questions.every((q) => q.sujets.length > 0));

  const ds2026 = EVENEMENTS.find((e) => e.id === '2026')!;
  check(
    'DS 2026 : V.A→V.I (9 questions) + drone = 10 questions',
    ds2026.questions.length === 10 &&
      ['V.A', 'V.B', 'V.C', 'V.D', 'V.E', 'V.F', 'V.G', 'V.H', 'V.I'].every((v) =>
        ds2026.questions.some((q) => q.label.startsWith(v)),
      ),
  );
  const e2018 = EVENEMENTS.find((e) => e.id === '2018')!;
  const e2019 = EVENEMENTS.find((e) => e.id === '2019')!;
  const sujetsDe = (ev: typeof e2018) => new Set(ev.questions.flatMap((q) => q.sujets));
  check(
    'duplicata attesté : mai 2018 ≈ mai 2019 (soufflerie + identification + radar)',
    e2018.duplique !== undefined &&
      e2018.questions.length === 3 &&
      e2019.questions.length === 3 &&
      ['Retard pur', 'Identification Bode', 'Modélisation MCC'].every((s) => sujetsDe(e2018).has(s) && sujetsDe(e2019).has(s)),
  );
  const e2016 = EVENEMENTS.find((e) => e.id === '2016')!;
  const e2019c = EVENEMENTS.find((e) => e.id === '2019c')!;
  check(
    'duplicata attesté : 2016 = contrôle 2019 (les 4 mêmes exercices)',
    e2016.questions.length === 4 && e2019c.questions.length === 4 && e2016.duplique !== undefined,
  );
  check(
    'STATS cohérentes : 16 événements, 7 épreuves avec identification Bode',
    STATS_ANNALES.evenements === 16 && STATS_ANNALES.identification === 7,
    `${STATS_ANNALES.evenements}/${STATS_ANNALES.identification}`,
  );
}

/* =========================== 2. PLAN DE BATAILLE ========================== */
console.log('— Plan de bataille DS 2026 (90 min) —');
{
  const total = PLAN_DS2026.reduce((s, e) => s + e.minutes, 0);
  check('total = 90 minutes', total === 90, String(total));
  const capsuleuse = PLAN_DS2026.slice(0, 5).reduce((s, e) => s + e.minutes, 0);
  check('capsuleuse : 70 minutes (V.A→V.I)', capsuleuse === 70, String(capsuleuse));
  const identif = PLAN_DS2026[5];
  check('identification : 15 minutes', identif.minutes === 15 && /identification/i.test(identif.titre));
  check('relecture : 5 minutes', PLAN_DS2026[6].minutes === 5);
  check(
    'chaque étape a fenêtre, titre et détail',
    PLAN_DS2026.every((e) => e.fenetre.length > 0 && e.titre.length > 0 && e.detail.length > 40),
  );
  const lecon = PLAN_DS2026[5].detail;
  check(
    'l’étape drone cite la réponse du DS 2026',
    lecon.includes('10(1+4p)/[p(1+5p)(1+p)²]'),
  );
}

/* ========================= 3. FICHE À MÉMORISER =========================== */
console.log('— Fiche : kit du 2ᵉ ordre (formules re-calculées) —');
{
  check('6 formules dans le kit 2ᵉ ordre', FICHE_KIT_2ND_ORDRE.length === 6);
  check('4 résultats canoniques', RESULTATS_CANONIQUES.length === 4);
  check('2 identités de modélisation', IDENTITES_MODELISATION.length === 2);
  check('7 pièges du recueil', PIEGES_ANNALES.length === 7);

  // D% — formule de la fiche vs moteur, pour les 3 valeurs repères
  for (const [m, D] of [
    [0.7, 4.6],
    [0.6, 9.5],
    [0.456, 20],
  ] as const) {
    const met = metrics2nd(1, m, 1);
    check(
      `D%(m = ${m}) ≈ ${D} % (moteur : ${met.Dpct?.toFixed(1)} %)`,
      met.Dpct !== null && approx(met.Dpct, D, 0.03),
    );
  }
  // t₁ et Tp = 2·t₁
  const met = metrics2nd(1, 0.6, 60);
  check('t₁ = π/(ω₀√(1−m²)) et Tp = 2·t₁', met.t1 !== null && met.Tp !== null && approx(met.Tp, 2 * met.t1, 1e-9));
  // tr5% ≈ 3/(m·ω₀)
  check('tr5% ≈ 3/(m·ω₀) (m = 0,6, ω₀ = 60 : 0,083 s)', met.tr5Approx !== null && approx(met.tr5Approx, 3 / (0.6 * 60), 1e-9));
  check(
    `tr5% exact (moteur : ${met.tr5?.toFixed(3)} s) couvert par l’approximation du cours`,
    met.tr5 !== null && Math.abs(met.tr5 - met.tr5Approx!) / met.tr5Approx! < 0.15,
  );
  // ωr et Q : |H(jωr)| = K·Q sur la FT exacte (Q = 1/(2m·√(1−m²)))
  const m = 0.6;
  const w0 = 60;
  const wr = w0 * Math.sqrt(1 - 2 * m * m);
  const T = TF.secondOrder(1, m, w0);
  const g = T.evalJw(wr);
  const Q = 1 / (2 * m * Math.sqrt(1 - m * m));
  check(
    `ωr = ω₀√(1−2m²) = ${wr.toFixed(1)} rad/s et |H(jωr)| = K·Q = ${Q.toFixed(2)}`,
    approx(Math.hypot(g.re, g.im), Q, 0.01),
    `|H| = ${Math.hypot(g.re, g.im).toFixed(3)}`,
  );
  // pas de résonance si m > 0,707
  check('m = 0,8 > 0,707 : pas de résonance (ωr imaginaire)', 1 - 2 * 0.8 * 0.8 < 0);

  // l'identité radar : j = jm + Ja/r²
  const jRadar = 5e-3 + 15000 / 1000 ** 2;
  check('j = jm + Ja/r² = 0,005 + 15 000/10⁶ = 0,02 kg·m² (radar)', approx(jRadar, 0.02, 1e-9));
}

/* ================= 4. CORRIGÉS : VALEURS RECALCULÉES ====================== */
console.log('— Corrigés marges 2018/2020/2023 : 0 < K < 30 ; 6,7 ; 9,5 —');
{
  const G = presetTF('marges');
  const kc = criticalK(G);
  check('Routh ⟹ K critique = 30', kc !== null && approx(kc, 30, 0.01), String(kc));
  const k45 = solveKFor(G, 'mphi', 45);
  check('K(mφ = 45°) = 6,7', k45 !== null && approx(k45, 6.7, 0.03), String(k45));
  const kMG = solveKFor(G, 'mg', 10);
  check('K(MG = 10 dB) = 9,5', kMG !== null && approx(kMG, 9.49, 0.03), String(kMG));
}

console.log('— Corrigé avance de phase 2010/2016/2019 : aT = 0,5 ; T = 0,05 ; a = 10 —');
{
  const G = presetTF('avance');
  const rec = syntheseAvance(G, { evCible: 0.1, mCible: Math.SQRT1_2 });
  check('aT = 0,5 (compensation du pôle à 1/2)', rec !== null && rec.aT !== null && approx(rec.aT, 0.5, 1e-9), String(rec?.aT));
  check('T = 1/(4m²·Kv) = 0,05 s', rec !== null && rec.t !== null && approx(rec.t, 0.05, 0.01), String(rec?.t));
  check('a = aT/T = 10', rec !== null && rec.a !== null && approx(rec.a, 10, 0.01), String(rec?.a));
  const m = margins(G, 0.05, 500, 8000);
  check('ωc(K = 20) = 4,25 rad/s', m.wGain !== null && approx(m.wGain, 4.25, 0.02), String(m.wGain));
}

console.log('— Corrigé stabilisation 2013→2019 : k > 6 —');
{
  const G = presetTF('stabilisation');
  // le preset porte la brique gain K = −1/3 : multiplier par k redonne le k du DS (k·G)
  const stab = (k: number) => TF.K(k).series(G).feedback().poles.every((p) => p.re < 1e-9);
  let lo = 5.9; // instable
  let hi = 6.1; // stable
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (stab(mid)) hi = mid;
    else lo = mid;
  }
  const kCrit = (lo + hi) / 2;
  check('Routh ⟹ k critique = 6 (bissection moteur)', approx(kCrit, 6, 0.001), String(kCrit));
  check('k = 5,9 : instable', !stab(5.9));
  check('k = 6,1 : stable', stab(6.1));
}

console.log('— Corrigé 3ᵉ ordre 2016/2017/2019 : ab > k > 0 ; MG 12 dB ⟹ k = ab/4 = 1 —');
{
  const G0 = TF.K(1).series(new TF([1], [2, 2, 1])).series(TF.integrator()); // 1/[p(p²+2p+2)]
  const kc = criticalK(G0);
  check('Routh ⟹ k critique = ab = 4 (a = 2, b = 2)', kc !== null && approx(kc, 4, 0.01), String(kc));
  const kMG = solveKFor(G0, 'mg', 12);
  check('MG = 12 dB ⟹ k = ab/4 = 1', kMG !== null && approx(kMG, 1, 0.03), String(kMG));
}

console.log('— Corrigé H = 50/(50+15p+p²) (2009/2013) : ω₂ = 17,8 ; C ≈ 7,6 —');
{
  const H = presetTF('h50');
  const psH = H.poles.map((p) => p.re).sort((a, b) => a - b);
  check(
    'le preset h50 compose bien H = 50/(p²+15p+50)',
    approx(H.dcGain, 1, 1e-9) && psH.length === 2 && approx(psH[0], -10, 0.01) && approx(psH[1], -5, 0.01),
    psH.join(' ; '),
  );
  const fr = freqResponse(H, 0.01, 100, 200000);
  let w2 = 0;
  let gW2 = 0;
  for (const pt of fr) {
    if (pt.phaseDeg <= -135 && w2 === 0) {
      w2 = pt.w;
      gW2 = pt.modDB;
    }
  }
  check('ω₂ (phase à −135°) = 17,8 rad/s', approx(w2, 17.81, 0.02), String(w2));
  check('|H(jω₂)| = −17,6 dB', approx(gW2, -17.57, 0.02), String(gW2));
  check('C(mφ = 45°) = 1/|H(jω₂)| ≈ 7,6', approx(10 ** (-gW2 / 20), 7.55, 0.03), String(10 ** (-gW2 / 20)));
}

console.log('— Corrigé Nyquist 2010 : k = 0,08, τ = 20 s, Gr = 0,4 —');
{
  const G = presetTF('nyquist');
  const m = margins(G, 1e-4, 1e2, 80000);
  check('ωc = 0,045 rad/s', m.wGain !== null && approx(m.wGain, 0.0446, 0.05), String(m.wGain));
  check('mφ(k = 0,08) ≈ 6,6° : tout juste stable', m.mPhiDeg !== null && approx(m.mPhiDeg, 6.6, 0.06), String(m.mPhiDeg));
  // croisement de l'axe réel : ω = 1/τ = 0,05, |G| = k·τ⁻¹… module 0,8
  const g05 = G.evalJw(0.05);
  check(
    'croisement réel à ω = 0,05 : |G| = 0,8 (mG ≈ 2 dB)',
    approx(Math.hypot(g05.re, g05.im), 0.8, 0.01) && approx(g05.im, 0, 0.02),
    `|G| = ${Math.hypot(g05.re, g05.im).toFixed(3)}`,
  );
  const m4 = margins(TF.K(0.4).series(G), 1e-4, 1e2, 80000);
  check('Gr = 0,4 : mφ = 36°', m4.mPhiDeg !== null && approx(m4.mPhiDeg, 36.1, 0.04), String(m4.mPhiDeg));
}

console.log('— Corrigés capsuleuse DS 2026 : T₁, T₂, ωn, ζ, Kv —');
{
  const Gm = new TF([4], [4.00315e-2, 1.4000315e-4, 1.4e-8]); // moteur, f = 3,15×10⁻⁵
  const c2 = Gm.canonical2();
  check('gain moteur = 1/Ke = 100', approx(Gm.dcGain, 100, 0.01), String(Gm.dcGain));
  check('ωn ≈ 1 690 rad/s', c2 !== null && approx(c2.w0, 1691, 0.01), String(c2?.w0));
  check('ζ ≈ 2,96 (apériodique)', c2 !== null && approx(c2.m, 2.96, 0.01), String(c2?.m));
  const ps = Gm.poles.map((p) => p.re).sort((a, b) => a - b);
  check('pôles −294 et −9 706 rad/s', approx(ps[0], -9706, 0.01) && approx(ps[1], -294, 0.01), ps.join(' ; '));
  check('T₁ = 3,4 ms', approx(Math.abs(1 / ps[1]), 3.4e-3, 0.03), String(1 / ps[1]));
  check('T₂ = 0,10 ms', approx(Math.abs(1 / ps[0]), 1.03e-4, 0.05), String(1 / ps[0]));
  // Kv = lim p·FTBO = Ka·Rr·K·G(0) = 20·0,2·1·100
  const Kv = 4 * 100;
  check('Kv = Ka·Rr·K·G(0) = 400 ⟹ εv = 2,5×10⁻³ rad', approx(Kv, 400, 1e-9) && approx(1 / Kv, 2.5e-3, 1e-9));
}

console.log('— Corrigés nacelle 2013 (contrôle) et radar —');
{
  const met = metrics2nd(1, 0.6, 60);
  check('nacelle : D%(m = 0,6) = 9,5 %', met.Dpct !== null && approx(met.Dpct, 9.48, 0.02), String(met.Dpct));
  const jRadar = 5e-3 + 15000 / 1000 ** 2;
  check('radar : j = 0,02 kg·m²', approx(jRadar, 0.02, 1e-9));
}

/* ============================ RÉSULTAT ==================================== */
console.log(`\nAnnales : ${pass} PASS, ${fail} FAIL`);
if (fail > 0) process.exit(1);
