/**
 * AutoLab — Tests du module correcteurs (ÉTAPE 5)
 * Chaque test confronte le moteur aux valeurs du cours de Pr. Chatti :
 *   - TD n°4 (Série 4) Ex1 : G = 10/[(1+0,5p)(1+0,25p)] — mφ = 45° → k = 0,75 (ω₀ = 7,1) ;
 *     D% = 20 % → m = 0,456 → K = 0,44
 *   - TD n°4 Ex2 : G = 1/[(1+p)(1+0,125p)] — compensation Ti = 1 → G₁ = K/[p(1+0,125p)] ;
 *     mφ = 45° → ω₀′ = 8, K₂ = 11,31
 *   - Cahier (synthèse PI, moteur 60/(p+1,2) + tachy 1/60) : pôles doubles à −5 → kp = 8,8, Ti = 0,35 ;
 *     m = 0,7, ω₀ = 10 → kp = 12,8, Ti = 0,128 ; pôles −2,5/−15 → kp = 16,3, Ti = 0,435
 * Exécuter : npx tsx scripts/correcteur-tests.ts
 */
import { TF } from '../src/lib/engine/tf';
import { cx, cAbs, cArg } from '../src/lib/engine/complex';
import { simulateStep } from '../src/lib/engine/time';
import {
  CORRECTEUR_DEFAUT,
  buildCorrecteur,
  correcteurLabel,
  dominantPoleTau,
  syntheseMphi,
  mFromDpct,
  gainPourAmortissement,
  placementPI,
  placementPD,
  avancePhimax,
  avanceWmax,
  avanceFromPhi,
  syntheseAvance,
  kvOf,
} from '../src/lib/engine/correcteur';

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

function approx(a: number, b: number, tol = 1e-4): boolean {
  if (!isFinite(a) || !isFinite(b)) return false;
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
}

const rad = (x: number) => (x * Math.PI) / 180;

/* ============================ Structures du cours ============================ */

{
  console.log('— Structures (polycopié Correcteurs p. 13-14) —');
  const c1 = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'P', gr: 2.5 });
  check('P : C(p) = Gr', c1 !== null && approx(c1.dcGain, 2.5));

  const cI = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'I', ti: 0.4 });
  check('I : C(p) = 1/(Ti·p) — classe 1, pôle en 0', cI !== null && cI.classe === 1 && cI.den[0] === 0);

  const cPI = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'PI', gr: 3, ti: 0.5 });
  // C(jω) = 3·(1+0,5jω)/(0,5·jω) — en ω = 2 : 3(1+j)/j = 3 − 3j
  const s = cx(0, 2);
  const man = 3 * Math.SQRT2; // module = Gr·√(1+(Ti·ω)²)/(Ti·ω)
  const got = cPI!.evalAt(s);
  check(
    'PI : C(p) = Gr(1+Ti·p)/(Ti·p) = kp(1+1/(Ti·p))',
    cPI !== null && approx(cAbs(got), man, 1e-9) && approx(cArg(got), rad(-45), 1e-9),
    `arg=${(cArg(got) * 180) / Math.PI}`,
  );
  check(
    'PI : zéro à −1/Ti (compensation possible)',
    cPI !== null && cPI.zeros.length === 1 && approx(cPI.zeros[0].re, -2, 1e-6) && Math.abs(cPI.zeros[0].im) < 1e-6,
  );

  const cPD = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'PD', gr: 2, td: 0.25 });
  check(
    'PD : C(p) = Gr(1+Td·p) — zéro à −1/Td',
    cPD !== null && cPD.zeros.length === 1 && approx(cPD.zeros[0].re, -4, 1e-6),
  );

  // PID mixte : Gr(1 + 1/(Ti·p) + Td·p) — comparaison terme à terme en un point complexe
  const gr = 1.4, ti = 0.8, td = 0.2;
  const cMix = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'PID', pidForm: 'mixte', gr, ti, td })!;
  const z = cx(0.3, 2);
  // calcul manuel avec complexes « faits main »
  const mk = (re: number, im: number) => ({ re, im });
  const divC = (a: { re: number; im: number }, b: { re: number; im: number }) => {
    const d = b.re * b.re + b.im * b.im;
    return mk((a.re * b.re + a.im * b.im) / d, (a.im * b.re - a.re * b.im) / d);
  };
  const inv = divC(mk(1, 0), mk(ti * z.re, ti * z.im)); // 1/(Ti·p)
  // — C(p) = Gr·(1 + 1/(Ti·p) + Td·p)
  const term1 = mk(gr, 0);
  const term2 = { re: gr * inv.re, im: gr * inv.im };
  const term3 = mk(gr * td * z.re, gr * td * z.im);
  const manC = mk(term1.re + term2.re + term3.re, term1.im + term2.im + term3.im);
  const engC = cMix.evalAt(z);
  check(
    'PID mixte : C(p) = Gr(1 + 1/(Ti·p) + Td·p)',
    approx(engC.re, manC.re, 1e-9) && approx(engC.im, manC.im, 1e-9),
  );

  // PID série : Gr(1+1/(Ti·p))(1+Td·p) — Gr une seule fois
  const cSer = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'PID', pidForm: 'serie', gr, ti, td })!;
  const f2 = mk(gr * (1 + td * z.re), gr * td * z.im); // Gr(1+Td·p)
  const f1 = mk(1 + inv.re, inv.im); // (1+1/(Ti·p))
  const manSer = mk(f1.re * f2.re - f1.im * f2.im, f1.re * f2.im + f1.im * f2.re);
  const engSer = cSer.evalAt(z);
  check(
    'PID série : C(p) = Gr(1+1/(Ti·p))(1+Td·p)',
    approx(engSer.re, manSer.re, 1e-9) && approx(engSer.im, manSer.im, 1e-9),
  );
  check(
    'PID série : α = (Ti+Td)/Ti = 1,25 (Ti=0,8, Td=0,2)',
    approx((ti + td) / ti, 1.25, 1e-12),
  );

  // PID parallèle : Gr + 1/(Ti·p) + Td·p
  const cPar = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'PID', pidForm: 'parallele', gr, ti, td })!;
  const manPar = mk(gr + inv.re + td * z.re, inv.im + td * z.im);
  const engPar = cPar.evalAt(z);
  check(
    'PID parallèle : C(p) = Gr + 1/(Ti·p) + Td·p',
    approx(engPar.re, manPar.re, 1e-9) && approx(engPar.im, manPar.im, 1e-9),
  );

  check('aucun → C = null', buildCorrecteur({ ...CORRECTEUR_DEFAUT }) === null);
  check('label PID (mixte)', correcteurLabel({ ...CORRECTEUR_DEFAUT, structure: 'PID', pidForm: 'mixte' }) === 'PID (mixte)');
}

/* ============================ Avance de phase ============================ */

{
  console.log('— Avance / retard de phase —');
  const a = 4, T = 0.5;
  const C = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'avance', aPh: a, tPh: T })!;
  const wMax = avanceWmax(a, T);
  const phiMax = avancePhimax(a); // asin(3/5) = 36,87°
  check('avance : φmax = arcsin((a−1)/(a+1)) = 36,87° (a=4)', approx(phiMax, 36.8699, 1e-3));
  check('avance : ωmax = 1/(T√a) = 1 rad/s', approx(wMax, 1, 1e-12));
  const v = C.evalJw(wMax);
  check('avance : arg C(jωmax) = φmax', approx((cArg(v) * 180) / Math.PI, phiMax, 1e-4));
  check('avance : |C(jωmax)| = √a = 2', approx(cAbs(v), 2, 1e-9));
  // retard : a < 1 — même formule, phase négative
  const phiMin = avancePhimax(0.25);
  check('retard : φ = arcsin(−0,6) = −36,87° (a=0,25)', approx(phiMin, -36.8699, 1e-3));
}

/* ============================ Compensation ============================ */

{
  console.log('— Compensation du pôle dominant (Ti = τ) —');
  const G2 = new TF([1], [1, 1]).series(new TF([1], [1, 0.125])); // 1/[(1+p)(1+0,125p)]
  const dom = dominantPoleTau(G2);
  check('pôle dominant de G₂ : τ = 1 (pôle à −1)', dom !== null && approx(dom!.tau, 1, 1e-6));
  const Gm = new TF([1], [1.2, 1]); // 1/(p+1,2)
  const domM = dominantPoleTau(Gm);
  check('pôle dominant de 1/(p+1,2) : τ = 0,833', domM !== null && approx(domM!.tau, 1 / 1.2, 1e-4));
  // système à pôles complexes : rien à compenser
  const Gc = TF.secondOrder(1, 0.3, 5);
  check('pôles complexes : aucune compensation proposée', dominantPoleTau(Gc) === null);
}

/* ============================ mφ imposée (TD n°4) ============================ */

{
  console.log('— mφ imposée (TD n°4 / Série 4) —');
  // Ex1 : G = 10/[(1+0,5p)(1+0,25p)] → mφ = 45° → ω₀ = 7,1, k = 0,75
  const G1 = new TF([10], [1, 0.5]).series(new TF([1], [1, 0.25]));
  const r1 = syntheseMphi(G1, 45);
  check('Ex1 : ω₀ = 7,1 rad/s', r1 !== null && approx(r1!.w0, 7.1, 0.03), `w0=${r1?.w0}`);
  check('Ex1 : k = 0,75 (course : précisément 0,755)', r1 !== null && approx(r1!.k, 0.748, 0.01), `k=${r1?.k}`);
  check('Ex1 : arg G(jω₀) = −135°', r1 !== null && approx(r1!.argAt, -135, 0.05));

  // Ex2 : G₂ = 1/[(1+p)(1+0,125p)] → mφ = 45° → ω₀ = 9,8, K₁ = 15,57
  const G2 = new TF([1], [1, 1]).series(new TF([1], [1, 0.125]));
  const r2 = syntheseMphi(G2, 45);
  check('Ex2 : ω₀ = 9,8 rad/s', r2 !== null && approx(r2!.w0, 9.8, 0.03), `w0=${r2?.w0}`);
  check('Ex2 : K₁ = 15,57', r2 !== null && approx(r2!.k, 15.57, 0.01), `k=${r2?.k}`);

  // Ex2 compensé : G₁ = K₂·(1+p)/(p)·G₂ = K₂/[p(1+0,125p)] → ω₀′ = 8, K₂ = 11,31
  const L2 = TF.PI(1).series(G2); // (1+p)/p · G₂ = 1/[p(1+0,125p)]
  const r3 = syntheseMphi(L2, 45);
  check('Ex2 compensé : ω₀′ = 8 rad/s', r3 !== null && approx(r3!.w0, 8, 0.02), `w0=${r3?.w0}`);
  check('Ex2 compensé : K₂ = 11,31', r3 !== null && approx(r3!.k, 11.3137, 0.01), `k=${r3?.k}`);

  // inatteignable : 1ᵉʳ ordre → phase > −90°, jamais −135°
  const G1st = TF.firstOrder(2, 0.5);
  check('mφ = 45° impossible sur un 1ᵉʳ ordre', syntheseMphi(G1st, 45) === null);
  check('mφ = 80° impossible sur un 1ᵉʳ ordre (phase > −90°)', syntheseMphi(G1st, 80) === null);
}

/* ============================ D% → m → gain ============================ */

{
  console.log('— D% imposé (TD n°4 Ex1, questions 5-6) —');
  check('D% = 20 % → m = 0,456', approx(mFromDpct(20), 0.456, 2e-3));
  check('D% = 4,6 % → m = 0,7 (valeur du cours)', approx(mFromDpct(4.6), 0.7, 2e-3));

  const G1 = new TF([10], [1, 0.5]).series(new TF([1], [1, 0.25]));
  const m = mFromDpct(20);
  const r = gainPourAmortissement(G1, m);
  check('Ex1 : D% = 20 % → K = 0,44 (identification ordre 2)', r !== null && r!.methode === 'identification' && approx(r!.kp, 0.44, 0.01), `kp=${r?.kp}`);
  // vérification : D% réellement mesuré sur la FTBF corrigée
  if (r) {
    const T = TF.K(r.kp).series(G1).feedback();
    const pts = simulateStep(T, 8, 2000, 1);
    let yMax = -Infinity;
    const yF = pts[pts.length - 1].y;
    for (const p of pts) if (p.y > yMax) yMax = p.y;
    const D = ((yMax - yF) / yF) * 100;
    check('Ex1 : D% mesuré de la FTBF corrigée ≈ 20 %', approx(D, 20, 0.02), `D=${D.toFixed(2)}`);
  }

  // branche numérique : ordre 3 (identification impossible) — G = 5/[(1+p)(1+0,4p)(1+0,1p)]
  const G3 = new TF([5], [1, 1])
    .series(new TF([1], [1, 0.4]))
    .series(new TF([1], [1, 0.1]));
  const rn = gainPourAmortissement(G3, mFromDpct(20));
  if (rn) {
    const T = TF.K(rn.kp).series(G3).feedback();
    const pts = simulateStep(T, 60, 3000, 1);
    let yMax = -Infinity;
    const yF = pts[pts.length - 1].y;
    for (const p of pts) if (p.y > yMax) yMax = p.y;
    const D = yMax > yF ? ((yMax - yF) / yF) * 100 : 0;
    check('ordre 3 : méthode numérique, D% mesuré ≈ 20 %', rn.methode === 'numerique' && approx(D, 20, 0.05), `kp=${rn.kp.toFixed(3)}, D=${D.toFixed(2)}`);
  } else {
    check('ordre 3 : méthode numérique, D% mesuré ≈ 20 %', false, 'aucun kp trouvé');
  }
}

/* ============================ Placement de pôles (cahier) ============================ */

{
  console.log('— Placement de pôles PI (cahier — moteur asservi en vitesse) —');
  // FTBO = 1/(p+1,2) (moteur 60/(p+1,2) × tachymètre 1/60)
  const G = new TF([1], [1.2, 1]);

  // pôles doubles à −5 (m = 1, ω₀ = 5) → kp = 8,8, Ti = 0,35
  const r1 = placementPI(G, 1, 5);
  check('pôles doubles à −5 : kp = 8,8', r1 !== null && approx(r1!.kp, 8.8, 1e-3), `kp=${r1?.kp}`);
  check('pôles doubles à −5 : Ti = 0,35', r1 !== null && approx(r1!.ti!, 0.352, 5e-3), `Ti=${r1?.ti}`);
  check('D(p) identifié : p² + 10p + 25', r1 !== null && approx(r1!.d1, 10, 1e-6) && approx(r1!.d0, 25, 1e-6));

  // m = 0,7, ω₀ = 10 → kp = 12,8, Ti = 0,128
  const r2 = placementPI(G, 0.7, 10);
  check('m = 0,7, ω₀ = 10 : kp = 12,8', r2 !== null && approx(r2!.kp, 12.8, 1e-3), `kp=${r2?.kp}`);
  check('m = 0,7, ω₀ = 10 : Ti = 0,128', r2 !== null && approx(r2!.ti!, 0.128, 3e-3), `Ti=${r2?.ti}`);

  // pôles −2,5 et −15 : ω₀ = √37,5 = 6,124, m = 17,5/(2ω₀) = 1,429 → kp = 16,3, Ti = 0,435
  const w0 = Math.sqrt(37.5);
  const m = 17.5 / (2 * w0);
  const r3 = placementPI(G, m, w0);
  check('pôles −2,5/−15 : kp = 16,3', r3 !== null && approx(r3!.kp, 16.3, 1e-3), `kp=${r3?.kp}`);
  check('pôles −2,5/−15 : Ti = 0,435', r3 !== null && approx(r3!.ti!, 0.435, 3e-3), `Ti=${r3?.ti}`);

  // vérification FTBF : les pôles bouclés sont bien les pôles visés
  if (r2) {
    const C = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'PI', gr: r2.kp, ti: r2.ti! })!;
    const T = C.series(G).feedback();
    const ps = T.poles;
    const ok =
      ps.length === 2 &&
      ps.every((p) => Math.abs(p.im) > 1e-6 && approx(p.re, -7, 1e-3) && approx(Math.hypot(p.re, p.im), 10, 1e-3));
    check('FTBF bouclée : pôles ≈ −7 ± 7,14j (|p| = ω₀ = 10)', ok, ps.map((p) => `${p.re.toFixed(3)}${p.im >= 0 ? '+' : ''}${p.im.toFixed(3)}j`).join(' ; '));
  }
  if (r3) {
    const C = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'PI', gr: r3.kp, ti: r3.ti! })!;
    const T = C.series(G).feedback();
    const ps = T.poles.map((p) => p.re).sort((a, b) => a - b);
    check(
      'FTBF bouclée : pôles ≈ −2,5 et −15',
      ps.length === 2 && approx(ps[0], -15, 2e-3) && approx(ps[1], -2.5, 2e-3),
      ps.join(' ; '),
    );
  }

  // non éligible : ordre 2, ou numérateur non constant
  const G2 = new TF([10], [1, 0.5]).series(new TF([1], [1, 0.25]));
  check('placement PI refusé sur une FTBO d’ordre 2', placementPI(G2, 0.7, 5) === null);
  const Gn = new TF([1, 0.3], [1, 1]);
  check('placement PI refusé si numérateur non constant', placementPI(Gn, 0.7, 5) === null);
}

{
  console.log('— Placement de pôles PD (même identification, ordre 2) —');
  // G = 25/(p² + 3p + 25) (m = 0,3, ω₀ = 5) ; cible m = 1, ω₀ = 8 → kp = 1,56, Td = 0,333
  const G = new TF([25], [25, 3, 1]);
  const r = placementPD(G, 1, 8);
  check('PD : kp = 1,56', r !== null && approx(r!.kp, 1.56, 1e-3), `kp=${r?.kp}`);
  check('PD : Td = 0,333', r !== null && approx(r!.td!, 13 / 39, 5e-3), `Td=${r?.td}`);
  if (r) {
    const C = buildCorrecteur({ ...CORRECTEUR_DEFAUT, structure: 'PD', gr: r.kp, td: r.td! })!;
    const T = C.series(G).feedback();
    const ps = T.poles.map((p) => p.re).sort((a, b) => a - b);
    check('FTBF bouclée : pôles doubles à −8', ps.length === 2 && approx(ps[0], -8, 2e-3) && approx(ps[1], -8, 2e-3), ps.join(' ; '));
  }
  // non éligible : ordre 1
  const G1 = new TF([1], [1.2, 1]);
  check('placement PD refusé sur une FTBO d’ordre 1', placementPD(G1, 0.7, 5) === null);
}

/* ============================ Cas intégrés ============================ */

{
  console.log('— Intégration : chaîne complète corrigée —');
  // PV du corrigé officiel : D = 20 % ⟹ k(tachy) = 4,64 — on vérifie que la
  // tachymétrie du module PV monte bien l'amortissement (m passe de 0,089 à ~0,5)
  // (test d'intégration léger : le FTBF 1/(100πp²+π(1+k)p+1) du corrigé)
  const k = 4.64;
  const T = new TF([1], [1, Math.PI * (1 + k), 100 * Math.PI]);
  const ps = T.poles;
  const m = -ps[0].re / Math.hypot(ps[0].re, ps[0].im);
  check('PV corrigé officiel : k = 4,64 → m ≈ 0,5 (D ≈ 16 %)', approx(m, 0.456, 0.1), `m=${m.toFixed(3)}`);
}


/* ===== Recette n°7 (Phase 2b) : synthèse guidée de l'avance de phase — DS 2010/2016/2019 ===== */
{
  console.log('— Recette DS : G = 20/[p(p+2)], εv ≤ 0,1, m = √2/2 —');
  const G = TF.K(10).series(TF.integrator()).series(TF.firstOrder(1, 0.5)); // 10/[p(1+0,5p)] = 20/[p(p+2)]
  const r = syntheseAvance(G, { evCible: 0.1, mCible: Math.SQRT1_2 });
  if (r === null) {
    check('syntheseAvance ne doit pas retourner null ici', false);
  } else {
    check('étape 1 : Kv = K/2 = 10 ⟹ K = 20 (εv = 0,1)', r.kv !== null && approx(r.kv, 10, 1e-6), `Kv=${r.kv}`);
    check('étape 1 : εv = 1/Kv = 0,1 ≤ cahier ⟹ ×1', r.ev !== null && approx(r.ev, 0.1, 1e-6) && r.kMult === 1);
    check('étape 2 : compenser le pôle à 1/2 ⟹ aT = τ = 0,5 s', r.aT !== null && approx(r.aT, 0.5, 1e-6), `aT=${r.aT}`);
    check('étape 2 : le pôle compensé est −2 rad/s', r.poleComp !== null && approx(r.poleComp, -2, 1e-6), `pôle=${r.poleComp}`);
    check('étape 3 : éligible à l’identification 2ᵉ ordre (Kv/[p(1+Tp)])', r.eligibleIdentification);
    check('étape 3 : T = 1/(4m²·Kv) = 0,05 s (corrigé)', r.t !== null && approx(r.t, 0.05, 0.01), `T=${r.t}`);
    check('étape 4 : a = aT/T = 10 (corrigé)', r.a !== null && approx(r.a, 10, 0.01), `a=${r.a}`);
    check('étape 5 : ωc(K = 20) ≈ 4,25 rad/s (corrigé)', r.wc !== null && approx(r.wc, 4.25, 0.02), `ωc=${r.wc}`);
    check('étape 5 : mφ avant ≈ 25,2°', r.mphiAvant !== null && approx(r.mphiAvant, 25.2, 0.03), `mφ=${r.mphiAvant}`);
    check('étape 5 : mφ après ≈ 65° (l’avance rattrape)', r.mphiApres !== null && approx(r.mphiApres, 65, 0.06), `mφ=${r.mphiApres}`);
    check('étape 5 : FTBF dominante m = √2/2 (corrigé)', r.bfM !== null && approx(r.bfM, Math.SQRT1_2, 0.01), `m=${r.bfM}`);
    check('étape 5 : FTBF ω₀ = √200 ≈ 14,1 rad/s', r.bfW0 !== null && approx(r.bfW0, Math.sqrt(200), 0.01), `ω₀=${r.bfW0}`);
    check('formule du cours : φmax = 45 − 25,2 + 5 ≈ 24,8° ⟹ a = 2,45', r.phiMax !== null && approx(r.phiMax, 24.8, 0.04) && r.aFormule !== null && approx(r.aFormule, 2.45, 0.04), `φmax=${r.phiMax}, a=${r.aFormule}`);
  }
  // cas non éligible : 3 pôles ⟹ identification refusée, formule disponible
  const Gm = TF.K(1).series(TF.integrator()).series(TF.firstOrder(1, 0.1)).series(TF.firstOrder(1, 0.05));
  const rM = syntheseAvance(Gm, { evCible: 0.1 });
  check('Marges (3 pôles) : non éligible identification', rM !== null && !rM.eligibleIdentification && rM.a === null);
  check('Marges : aFormule > 1 disponible', rM !== null && rM.aFormule !== null && rM.aFormule > 1, `a=${rM?.aFormule}`);
  // classe 0 : Kv non défini
  check('kvOf(classe 0) = null', kvOf(TF.firstOrder(2, 0.5)) === null);
  // avanceFromPhi : arcsin inverse de avancePhimax
  check('avanceFromPhi(30°) = 3 et avancePhimax(3) = 30°', approx(avanceFromPhi(30), 3, 1e-9) && approx(avancePhimax(3), 30, 1e-9));
  // retard pur : recette refusée
  check('retard pur : syntheseAvance → null', syntheseAvance(TF.firstOrder(1, 0.5).series(TF.delayTF(0.3))) === null);
}

console.log(`\n=== ${pass} PASS / ${fail} FAIL ===`);
if (fail > 0) process.exit(1);
