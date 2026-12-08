/**
 * AutoLab — Tests de vérification du moteur mathématique
 * Chaque test confronte le moteur aux valeurs du cours de Pr. Chatti
 * (ou à un recalcul indépendant). Exécuter : npx tsx scripts/engine-tests.ts
 */
import { TF } from '../src/lib/engine/tf';
import { pRoots, pFromRoots } from '../src/lib/engine/poly';
import { cx, cAbs } from '../src/lib/engine/complex';
import {
  step1st,
  step2nd,
  metrics2nd,
  simulateStep,
  simulateRamp,
  regimeOf,
  impulse2nd,
  impulseResponse,
  ramp1st,
} from '../src/lib/engine/time';
import { freqResponse, margins, bodeAsymptotic, solveKFor } from '../src/lib/engine/freq';
import { routhTable, criticalK, isStableWithK } from '../src/lib/engine/routh';
import { erreurTable } from '../src/lib/engine/errors';
import { blackAbaque, toBlack } from '../src/lib/engine/black';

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

function approx(a: number, b: number, tol = 1e-6): boolean {
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
}

console.log('— Racines (Durand-Kerner) —');
{
  const r = pRoots([6, 5, 1]); // p² + 5p + 6
  check('p²+5p+6 → racines {−2, −3}', r.some((z) => approx(z.re, -2)) && r.some((z) => approx(z.re, -3)));
  const r2 = pRoots([2, 0, 1]); // p² + 2 → ±j·√2
  check(
    'p²+2 → racines ±j√2',
    r2.some((z) => approx(z.im, Math.SQRT2)) && r2.some((z) => approx(z.im, -Math.SQRT2)),
  );
  const rebuilt = pFromRoots([cx(-2), cx(-3)], 1);
  check('reconstruction (p+2)(p+3)', rebuilt.length === 3 && approx(rebuilt[0], 6) && approx(rebuilt[1], 5));
}

console.log('— 1ᵉʳ ordre —');
{
  const s = step1st(2, 3, 30, 600);
  const at = (t: number) => {
    const i = Math.round((t / 30) * 600);
    return s[i].y;
  };
  check('s(τ) = 63,2 % de K', approx(at(3), 2 * (1 - Math.exp(-1)), 1e-3));
  check('s(3τ) ≈ 95 % de K', approx(at(9), 2 * (1 - Math.exp(-3)), 1e-3));
}

console.log('— 2ᵉ ordre : les 3 régimes (formules du cours) —');
{
  // m = 0,7 → D% ≈ 4,6 % (le compromis du cours)
  const M = metrics2nd(1, 0.7, 1);
  check('m=0,7 → D% ≈ 4,6 %', approx(M.Dpct!, 4.6, 0.02), `obtenu ${M.Dpct}`);
  check('m=0,7 → t₁ = π/(ω₀√(1−m²))', approx(M.t1!, Math.PI / Math.sqrt(1 - 0.49), 1e-9));
  check('Tp = 2·t₁', approx(M.Tp!, 2 * M.t1!, 1e-12));

  // m = 0,2 : D% = 100·e^(−π·0,2/√(0,96))
  const M2 = metrics2nd(1, 0.2, 2);
  const Dtheo = 100 * Math.exp((-Math.PI * 0.2) / Math.sqrt(0.96));
  check('m=0,2 → D% formule exacte', approx(M2.Dpct!, Dtheo, 1e-9));

  // régimes
  check('régimes : 0,2/1/2', regimeOf(0.2) === 'pseudo' && regimeOf(1) === 'critique' && regimeOf(2) === 'aperiodique');

  // s(0) = 0 et s(∞) = K dans les 3 régimes
  for (const m of [0.3, 1, 1.5]) {
    const s = step2nd(2, m, 1.5, 60, 6000);
    check(
      `m=${m} : s(0)=0 et s(∞)=K`,
      Math.abs(s[0].y) < 1e-9 && approx(s[s.length - 1].y, 2, 1e-6),
    );
  }

  // m=1 formule critique : s(t) = 1 − (1+ω₀t)e^{−ω₀t}
  const sc = step2nd(1, 1, 2, 5, 500);
  const t = sc[123].t; // point de grille exact
  const theo = 1 - (1 + 2 * t) * Math.exp(-2 * t);
  check('m=1 : formule (1+ω₀t)e^{−ω₀t}', approx(sc[123].y, theo, 1e-12));
}

console.log('— RK4 vs formules exactes —');
{
  const K = 1.4, m = 0.45, w0 = 2.2;
  const exact = step2nd(K, m, w0, 12, 2400);
  const num = simulateStep(TF.secondOrder(K, m, w0), 12, 2400);
  let maxErr = 0;
  for (let i = 0; i < exact.length; i++)
    maxErr = Math.max(maxErr, Math.abs(exact[i].y - num[i].y));
  check('RK4 = exact (2ᵉ ordre, max err < 1e-3)', maxErr < 1e-3, `err ${maxErr}`);

  const exact1 = step1st(1.3, 0.8, 8, 800);
  const num1 = simulateStep(TF.firstOrder(1.3, 0.8), 8, 800);
  let maxErr1 = 0;
  for (let i = 0; i < exact1.length; i++)
    maxErr1 = Math.max(maxErr1, Math.abs(exact1[i].y - num1[i].y));
  check('RK4 = exact (1ᵉʳ ordre)', maxErr1 < 1e-3, `err ${maxErr1}`);
}

console.log('— Fonctions de transfert —');
{
  const H = TF.secondOrder(2, 0.5, 3);
  const c2 = H.canonical2();
  check('détection canonique 2ᵉ ordre', !!c2 && approx(c2.K, 2) && approx(c2.m, 0.5) && approx(c2.w0, 3));
  check('pôles sur le cercle |p| = ω₀', H.poles.every((z) => approx(cAbs(z), 3, 1e-9)));

  // formule de Black : T = G/(1+G), gain statique K/(1+K)
  const G = TF.secondOrder(2, 0.5, 3);
  const T = G.feedback();
  check('Black : gain statique K/(1+K)', approx(T.dcGain, 2 / 3, 1e-12));

  // série : G·K
  const S = G.series(TF.K(4));
  check('série : gain ×4', approx(S.dcGain, 8, 1e-12));

  // retard : e^{−jω}
  const D = TF.delayTF(1);
  const h = D.evalJw(0.7);
  check('retard e^{−jω}', approx(h.re, Math.cos(0.7), 1e-12) && approx(h.im, -Math.sin(0.7), 1e-12));

  // classe
  check('classe : intégrateur = 1', TF.integrator().classe === 1);
  check(
    'classe : 1/(p(1+τp)) = 1',
    TF.integrator().series(TF.firstOrder(1, 0.5)).classe === 1,
  );
}

console.log('— Fréquentiel —');
{
  // 2ᵉ ordre en ω = ω₀ : |H| = K/(2m)
  const H = TF.secondOrder(5, 0.25, 2);
  const pts = freqResponse(H, 1.999, 2.001, 2);
  check('|H(jω₀)| = K/(2m)', approx(pts[1].modDB, 20 * Math.log10(5 / 0.5), 1e-6));

  // phase 2ᵉ ordre : 0° à basse fréquence → −180° à haute
  const ph = freqResponse(H, 1e-3, 1e3, 1000);
  check(
    'phase : 0° → −180°',
    Math.abs(ph[0].phaseDeg) < 0.05 && Math.abs(ph[ph.length - 1].phaseDeg + 180) < 0.2,
  );

  // marges : G = 10/((1+p)(1+0,5p)(1+0,2p))
  const G = TF.K(10).series(TF.firstOrder(1, 1)).series(TF.firstOrder(1, 0.5)).series(TF.firstOrder(1, 0.2));
  const mg = margins(G, 1e-2, 1e2, 8000);
  check(
    'marges définies et positives',
    mg.mPhiDeg !== null && mg.mGDdB !== null && mg.mPhiDeg > 0 && mg.mGDdB > 0,
    `mφ=${mg.mPhiDeg} mG=${mg.mGDdB}`,
  );
  if (mg.wGain !== null) {
    const atCross = cAbs(G.evalJw(mg.wGain));
    check('au point de mesure : |H| = 1', approx(atCross, 1, 1e-3));
  }

  // asymptotes : intégrateur → −20 dB/déc
  const asym = bodeAsymptotic(TF.K(5).series(TF.integrator()));
  check(
    'asymptote intégrateur : pente −20 dB/déc',
    asym.alpha === 1 && Math.abs(asym.segments[asym.segments.length - 1].slope) === 20,
  );
}

console.log('— Routh —');
{
  // D = p³+6p²+11p+6 (racines −1,−2,−3) : stable
  const ok = routhTable([6, 11, 6, 1]);
  check('p³+6p²+11p+6 stable', ok.stable);

  // D = p³ + p + 1 : instable (pas de terme p²)
  const bad = routhTable([1, 1, 0, 1]);
  check('p³+p+1 instable (Condition 1)', !bad.stable);

  // cas piégé : D = (p²+1)(p+1)(p+2) = p⁴+3p³+3p²+3p+2 → ligne nulle, ±j
  const aux = routhTable([2, 3, 3, 3, 1]);
  check('ligne nulle détectée', aux.special === 'zero-row');
  check('racines ±j·1 détectées', aux.jwRoots.some((w) => approx(w, 1, 1e-9)), `obtenu ${aux.jwRoots}`);

  // gain critique : G = 1/((1+p)(1+0,5p)(1+0,2p)) → Kc = 12,6 (calcul indépendant)
  const G = TF.K(1).series(TF.firstOrder(1, 1)).series(TF.firstOrder(1, 0.5)).series(TF.firstOrder(1, 0.2));
  const kc = criticalK(G);
  check('K critique = 12,6', kc !== null && approx(kc, 12.6, 1e-4), `obtenu ${kc}`);
  check('stable à K = 12, instable à K = 13', isStableWithK(G, 12) && !isStableWithK(G, 13));
}

console.log('— Erreurs statiques —');
{
  const c0 = erreurTable(0, 9);
  check('classe 0 : εp = 1/(1+K)', approx(c0.ep!, 0.1, 1e-12) && c0.ev === null);
  const c1 = erreurTable(1, 9);
  check('classe 1 : εp = 0, εv = 1/K', c1.ep === 0 && approx(c1.ev!, 1 / 9, 1e-12));
  const c2 = erreurTable(2, 9);
  check('classe 2 : εv = 0, εa = 1/K', c2.ev === 0 && approx(c2.ea!, 1 / 9, 1e-12));
}

console.log('— Bode : cassures 1/τ —');
{
  // 1ᵉʳ ordre τ = 0,5 → cassure ω = 1/τ = 2 rad/s
  const a1 = bodeAsymptotic(TF.firstOrder(1, 0.5), 1e-2, 1e2);
  check('pôle 1ᵉʳ ordre : cassure à 1/τ = 2', a1.corners.some((w) => approx(w, 2, 1e-9)), `obtenu ${a1.corners}`);
  // zéro 1+τp
  const az = bodeAsymptotic(new TF([1, 0.5], [1]), 1e-2, 1e2);
  check('zéro 1+τp : cassure à 1/τ = 2', az.corners.some((w) => approx(w, 2, 1e-9)), `obtenu ${az.corners}`);
  // 2ᵉ ordre : cassure à ω₀
  const a2 = bodeAsymptotic(TF.secondOrder(1, 0.7, 3), 1e-2, 1e2);
  check('pôle 2ᵉ ordre : cassure à ω₀ = 3', a2.corners.some((w) => approx(w, 3, 1e-6)), `obtenu ${a2.corners}`);
}

console.log('— Black : abaque (cercles M et N) —');
{
  const b1 = toBlack(cx(0.5));
  check('toBlack : G = 0,5 → (0° ; −6,02 dB)', approx(b1.phaseDeg, 0, 1e-9) && approx(b1.gainDB, -6.0206, 1e-3));
  const b2 = toBlack(cx(-0.5));
  check('toBlack : G = −0,5 → (−180° ; −6,02 dB)', approx(b2.phaseDeg, -180, 1e-9) && approx(b2.gainDB, -6.0206, 1e-3));

  const aba = blackAbaque({ gainMin: -60, gainMax: 40 });
  const at = (label: string, phase: number): { phaseDeg: number; gainDB: number } | null => {
    for (const grp of [aba.isoModule, aba.isoPhase])
      for (const c of grp)
        if (c.label === label)
          for (const piece of c.pieces) {
            let best = piece[0];
            let bd = Infinity;
            for (const p of piece) {
              const d = Math.abs(p.phaseDeg - phase);
              if (d < bd) { bd = d; best = p; }
            }
            if (bd < 1) return best;
          }
    return null;
  };
  // iso-module +6 dB (M = 2) : cercle centre −4/3, rayon 2/3 → coupe −180° à |G| = 2/3
  const m6 = at('+6 dB', -180);
  check('iso-module +6 dB coupe −180° à −3,52 dB', m6 !== null && approx(m6.gainDB, 20 * Math.log10(2 / 3), 0.05), `${m6 ? m6.gainDB.toFixed(3) : 'absent'}`);
  // iso-module 0 dB (M = 1) : droite Re = −1/2 → coupe −180° à −6,02 dB
  const m0 = at('0 dB', -180);
  check('iso-module 0 dB coupe −180° à −6,02 dB', m0 !== null && approx(m0.gainDB, -6.0206, 0.05), `${m0 ? m0.gainDB.toFixed(3) : 'absent'}`);
  // iso-phase −30° : contient G = −1,5 − 0,866j → (−150° ; +4,77 dB)
  const p30 = at('-30°', -150);
  check('iso-phase −30° passe par (−150° ; +4,77 dB)', p30 !== null && approx(p30.gainDB, 20 * Math.log10(Math.sqrt(3)), 0.05), `${p30 ? p30.gainDB.toFixed(3) : 'absent'}`);
  // iso-phase ±90° : cercle centre (−1/2, 0), rayon 1/2 → contient (−135° ; −3,01 dB)
  const p90 = at('-90°', -135);
  check('iso-phase ±90° passe par (−135° ; −3,01 dB)', p90 !== null && approx(p90.gainDB, -3.0103, 0.05), `${p90 ? p90.gainDB.toFixed(3) : 'absent'}`);
}

console.log('— Réponse impulsionnelle & rampe —');
{
  // exact 2ᵉ ordre : aire = K
  const h = impulse2nd(2, 0.4, 5, 6, 4000);
  let area = 0;
  for (let i = 1; i < h.length; i++) area += ((h[i].y + h[i - 1].y) / 2) * (h[i].t - h[i - 1].t);
  check('impulsionnelle 2ᵉ ordre : aire = K = 2', approx(area, 2, 1e-3), `obtenu ${area.toFixed(4)}`);
  // numérique vs exact (même FT, même grille temporelle : t = 6·i/1200)
  const hn = impulseResponse(TF.secondOrder(2, 0.4, 5), 6, 2400);
  const hx = impulse2nd(2, 0.4, 5, 6, 1200);
  let dmax = 0;
  for (let i = 0; i <= 1200; i++) dmax = Math.max(dmax, Math.abs(hn[2 * i].y - hx[i].y));
  check('impulsionnelle RK4 vs formule exacte : écart < 1 % du pic', dmax < 0.07, `écart max ${dmax.toFixed(4)}`);
  // rampe générale vs formule 1ᵉʳ ordre
  const rg = simulateRamp(TF.firstOrder(2, 0.5), 4, 2000);
  const re = ramp1st(2, 0.5, 4, 2000);
  let dmax2 = 0;
  for (let i = 0; i < rg.length; i++) dmax2 = Math.max(dmax2, Math.abs(rg[i].y - re[i].y));
  check('rampe RK4 vs formule 1ᵉʳ ordre', dmax2 < 0.01, `écart max ${dmax2.toFixed(5)}`);
}

console.log('— K critique (classe 1 : intégrateur) —');
{
  // G = 1/[p(1+p)] : D = p²+p+K, stable pour tout K > 0 → Kc = ∞
  const g1 = TF.integrator().series(TF.firstOrder(1, 1));
  check('1/[p(1+p)] : K critique = ∞', criticalK(g1) === Infinity);
  // G = 1/[p(1+p)(1+0,5p)] : D = 0,5p³+1,5p²+p+K → condition 3·1 > 0,5·… → Kc = 3
  const g2 = g1.series(TF.firstOrder(1, 0.5));
  const kc = criticalK(g2);
  check('1/[p(1+p)(1+0,5p)] : K critique = 3', kc !== null && isFinite(kc) && approx(kc, 3, 1e-4), `obtenu ${kc}`);
  check('stable à K = 2,9, instable à K = 3,1', isStableWithK(g2, 2.9) && !isStableWithK(g2, 3.1));
}

console.log('— Systèmes raides (capsuleuse : pôles ≈ −9 706 / −153 rad/s) —');
{
  // FTBO capsuleuse (9 juillet 2020) : Ka·Rr·G/p, G = Kc/(LJp²+(RJ+Lf)p+(Rf+KeKc))
  const R = 1, L = 0.1e-3, Kc = 4, J = 1.4e-4, f = 3.15e-5, Ke = 0.01, Ka = 20, Rr = 0.2;
  const G = new TF([Ka * Rr * Kc], [R * f + Ke * Kc, R * J + L * f, L * J]).series(
    TF.integrator(),
  );
  const T = G.feedback();
  // avant le correctif RK4 (h trop grand) : NaN ; après : converge vers 1 (εp = 0)
  const y1 = simulateStep(T, 1, 1600, 1);
  const fin = y1[y1.length - 1].y;
  const finite = y1.every((p) => isFinite(p.y));
  check('simulateStep raide : aucune valeur NaN', finite);
  check('capsuleuse FTBF : valeur finale = 1 (εp = 0)', approx(fin, 1, 5e-3), `final ${fin.toFixed(4)}`);
  const yd = simulateStep(T, 1, 1600, 12); // consigne θc = 12 rad
  check('capsuleuse FTBF : échelon 12 rad → 12 rad', approx(yd[yd.length - 1].y, 12, 0.06), `final ${yd[yd.length - 1].y.toFixed(3)}`);
}


console.log('— Solveur K à rebours (recette n°3 des annales — Phase 2a) —');
{
  // Les trois FTBO des annales
  const Gm = TF.K(1).series(TF.integrator()).series(TF.firstOrder(1, 0.1)).series(TF.firstOrder(1, 0.05)); // 1/[p(1+0,1p)(1+0,05p)]
  const G3 = TF.K(1).series(new TF([1], [2, 2, 1])).series(TF.integrator()); // 1/[p(p²+2p+2)]
  const Gd = TF.K(1).series(TF.integrator()).series(TF.firstOrder(1, 0.5)); // 1/[p(1+0,5p)]

  const k45 = solveKFor(Gm, 'mphi', 45);
  check('Marges : K(mφ = 45°) ≈ 6,7 (corrigé 2018/2020/2023)', k45 !== null && approx(k45, 6.7, 0.02), `obtenu ${k45}`);
  const k10 = solveKFor(Gm, 'mg', 10);
  check('Marges : K(mG = 10 dB) ≈ 9,49 (corrigé)', k10 !== null && approx(k10, 9.49, 0.02), `obtenu ${k10}`);
  if (k45 !== null) {
    const m = margins(TF.K(k45).series(Gm), 1e-3, 1e5, 8000);
    check('auto-vérification : mφ(K45) = 45,0°', m.mPhiDeg !== null && approx(m.mPhiDeg, 45, 5e-3), `obtenu ${m.mPhiDeg}`);
  }
  const k12 = solveKFor(G3, 'mg', 12);
  check('3ᵉ ordre : k(mG = 12 dB) ≈ 1 = ab/4 (corrigé 2016/2017/2019)', k12 !== null && approx(k12, 1, 0.02), `obtenu ${k12}`);
  // D% : BF de K·Gd = K/(0,5p²+p+K) ⟹ m = 1/√(2K) ; D% 20 ⟹ m = 0,456 ⟹ K = 2,40
  const kd = solveKFor(Gd, 'd', 20);
  check('1/[p(1+0,5p)] : K(D% = 20 %) ≈ 2,41 (m = 0,456)', kd !== null && approx(kd, 2.405, 0.02), `obtenu ${kd}`);
  const kd95 = solveKFor(Gd, 'd', 9.5);
  check('1/[p(1+0,5p)] : K(D% = 9,5 %) ≈ 1,39 (m = 0,60)', kd95 !== null && approx(kd95, 1.389, 0.02), `obtenu ${kd95}`);
  // cahiers inatteignables
  check('1ᵉʳ ordre : mφ = 45° inatteignable → null', solveKFor(TF.firstOrder(2, 0.5), 'mphi', 45) === null);
  check('2 pôles réels : mG = 10 dB inatteignable (phase ≠ −180°) → null', solveKFor(TF.firstOrder(1, 1).series(TF.firstOrder(1, 2)), 'mg', 10) === null);
  check('goal invalide → null', solveKFor(Gm, 'mphi', 0) === null && solveKFor(Gm, 'd', 150) === null);
}

console.log(`\n=== ${pass} PASS / ${fail} FAIL ===`);
if (fail > 0) process.exit(1);
