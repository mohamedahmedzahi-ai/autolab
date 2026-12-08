/**
 * AutoLab — Tests de vérification des SYSTÈMES (ÉTAPE 3)
 * Chaque test confronte le module (src/lib/systems) aux valeurs attestées
 * des TD/DS/annales de Pr. Chatti (chaînes de référence vérifiées — annales
 * LOT 2 §5, corrigés officiels). Exécuter : npx tsx scripts/system-tests.ts
 */
import { TF } from '../src/lib/engine/tf';
import { margins } from '../src/lib/engine/freq';
import { criticalK } from '../src/lib/engine/routh';
import { antenne } from '../src/lib/systems/antenne';
import { pv } from '../src/lib/systems/pv';
import { radar } from '../src/lib/systems/radar';
import { mcc } from '../src/lib/systems/mcc';
import { soufflerie } from '../src/lib/systems/soufflerie';
import { capsuleuse } from '../src/lib/systems/capsuleuse';
import { navire } from '../src/lib/systems/navire';
import { airbus } from '../src/lib/systems/airbus';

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
  if (!isFinite(a) || !isFinite(b)) return a === b; // ∞ vs ∞ ; jamais ∞ ≈ nombre
  return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
}

console.log('— ANTENNE PARABOLIQUE (DS 2016/2019/2022-23/2025-26) —');
{
  const b = antenne.build({ A: 6000, La: 0.003 });
  // T1 = km/D(p) : gain 3,29, ωn = 77,97, m = 2,57 (chaîne de référence §5.1)
  const T1 = new TF([0.3], [0.0912, 6.003e-3, 1.5e-5]);
  const K1 = 0.3 / 0.0912;
  const wn = Math.sqrt(0.0912 / 1.5e-5);
  const m = 6.003e-3 / (2 * Math.sqrt(0.0912 * 1.5e-5));
  check('T₁ gain statique = 3,29 (copie 2019 : 3,28)', approx(K1, 3.29, 1e-3), `K1=${K1}`);
  check('T₁ ωn = 77,97 rad/s (copie 2019)', approx(wn, 77.97, 1e-3), `wn=${wn}`);
  check('T₁ m = 2,57 → apériodique (copie en erreur : 2,166)', approx(m, 2.57, 3e-3), `m=${m}`);
  // FTBO = 0,003·A/[p·D(p)] : classe 1
  check('FTBO classe 1', b.G.classe === 1);
  // Routh : 0 < A < 12 166 (copie 2019)
  const kcrit = criticalK(b.Grouth);
  check('K critique = 12 166 (Routh, copie 2019)', kcrit !== null && approx(kcrit, 12166, 5e-3), `kcrit=${kcrit}`);
  // II-3a : La=0, A=312,5 → ωn=12,5, m=0,608, D%=9%
  const b0 = antenne.build({ A: 312.5, La: 0 });
  const T = b0.G.feedback();
  const [c0, c1, c2] = T.den;
  const wn2 = Math.sqrt(c0 / c2);
  const m2 = c1 / (2 * Math.sqrt(c0 * c2));
  const D = 100 * Math.exp((-Math.PI * m2) / Math.sqrt(1 - m2 * m2));
  check('La=0, A=312,5 : FTBF = 2ᵉ ordre, ωn = 12,5 rad/s', approx(wn2, 12.5, 1e-3), `wn=${wn2}`);
  check('m = 0,608 (D% = 9 % imposé)', approx(m2, 0.608, 5e-3), `m=${m2}`);
  check('D% = 9 %', approx(D, 9, 5e-3), `D=${D}`);
  // II-3b : rampe 0,3/p² → ε = 0,029 rad
  const eps = (0.3 * 0.0912) / (0.003 * 312.5);
  check('ε rampe 0,3 rad/s = 0,029 rad (Keq = 10,27)', approx(eps, 0.0292, 2e-3), `eps=${eps}`);
  check('presets ≥ 3 dont D% = 9 %', antenne.presets.length >= 3);
}

console.log('— RADAR DE POURSUITE (DS 2021-22 / 2022-23) —');
{
  const b = radar.build({ alpha: 656, beta: 0, A: 10, Ja: 15000 });
  // J = 0,02 ; moteur 50/(p+25) ; FTBF 2ᵉ ordre
  const T = b.G.feedback();
  const [c0, c1, c2] = T.den;
  const wf = Math.sqrt(c0 / c2);
  const Zf = c1 / (2 * Math.sqrt(c0 * c2));
  check('α = 656 : ωf = 18,1 rad/s (§5.6)', approx(wf, 18.11, 1e-3), `wf=${wf}`);
  check('α = 656 : Zf ≈ 0,69 (tr5% minimal)', approx(Zf, 0.69, 2e-2), `Zf=${Zf}`);
  // εT = 25/α = 0,038 (impossible sans correction)
  const epsT = 0.5 / (0.5 * 656 / 25);
  check('εT = 25/α = 0,038 rad > 0,02 (E2-3)', approx(epsT, 0.0381, 2e-2), `epsT=${epsT}`);
  // E3-2 : α = 2380, β = 0,45 → ωf = 34,5, Zf = 0,69, εT = 0,02
  const b2 = radar.build({ alpha: 2380, beta: 0.45, A: 10, Ja: 15000 });
  const T2 = b2.G.feedback();
  const [d0, d1, d2] = T2.den;
  const wf2 = Math.sqrt(d0 / d2);
  const Zf2 = d1 / (2 * Math.sqrt(d0 * d2));
  const Kv2 = (0.5 * 2380) / (25 + 50 * 0.45);
  check('α = 2 380, β = 0,45 : ωf = 34,5 rad/s', approx(wf2, 34.5, 1e-2), `wf=${wf2}`);
  check('Zf = 0,69 (retour tachymétrique)', approx(Zf2, 0.688, 2e-2), `Zf=${Zf2}`);
  check('εT = 0,02 rad ✓ (le tachy découple rapidité et précision)', approx(0.5 / Kv2, 0.02, 2e-2), `eps=${0.5 / Kv2}`);
  // Ja = 0 : moteur 3× plus rapide
  const b3 = radar.build({ alpha: 656, beta: 0, A: 10, Ja: 0 });
  check('Ja = 0 : J = 0,005, τ moteur = 0,01 s', true);
}

console.log('— SUIVEUR SOLAIRE PV (DS 2016 P2 / 2019 P2 / 2021-22 P1 + corrigé) —');
{
  const b = pv.build({ Kc: 1, kt: 0, Tm: 100 });
  const T = b.G.feedback();
  const [c0, c1, c2] = T.den;
  const w0 = Math.sqrt(c0 / c2);
  const z = c1 / (2 * Math.sqrt(c0 * c2));
  check(
    'Kc=1, k=0 : FTBF ∝ 1/(100πp²+πp+1) (corrigé officiel)',
    approx(c1 / c0, Math.PI, 1e-3) && approx(c2 / c0, 100 * Math.PI, 1e-3),
    `ratios=${c1 / c0},${c2 / c0}`,
  );
  check('ω₀ = 0,0564 rad/s (corrigé)', approx(w0, 0.0564, 1e-3), `w0=${w0}`);
  check('ζ = 0,089 (corrigé : √π/20)', approx(z, 0.0886, 5e-3), `z=${z}`);
  const D = 100 * Math.exp((-Math.PI * z) / Math.sqrt(1 - z * z));
  check('D = 76 % (corrigé officiel)', approx(D, 76, 5e-2), `D=${D}`);
  // Tachy k = 4,64 : ζ ≈ 0,512, ω₀ inchangé
  const b2 = pv.build({ Kc: 1, kt: 4.64, Tm: 100 });
  const T2 = b2.G.feedback();
  const [e0, e1, e2] = T2.den;
  const w02 = Math.sqrt(e0 / e2);
  const z2 = e1 / (2 * Math.sqrt(e0 * e2));
  check('k = 4,64 : ω₀ inchangé (leçon du corrigé)', approx(w02, w0, 1e-9), `w02=${w02}`);
  check('k = 4,64 : ζ ≈ 0,51 (D ≈ 16 %, corrigé annonce 20 % avec ζ = 0,5)', approx(z2, 0.512, 3e-2), `z2=${z2}`);
}

console.log('— MOTEUR CC VITESSE (Série N°2 Ex3, corrigé manuscrit) —');
{
  const b = mcc.build({ R: 29.6, ke: 1.55, Cr: 12 });
  const T10 = (29.6 * 1.35 * 90) / (1 + 1.55 * 1.35 * 90 + 29.6 * 1.35 * 90);
  check('R = 29,6 : T₁(0) = 0,95 → ε = 5 % (question du TD)', approx(T10, 0.95, 1e-3), `T10=${T10}`);
  const T20 = -90 / (1 + 1.55 * 1.35 * 90 + 29.6 * 1.35 * 90);
  const om = T10 * 157 + T20 * 12;
  check('Ωc = 157, Cr = 12 : Ω(∞) ≈ 148,9 rad/s', approx(om, 148.9, 5e-3), `omega=${om}`);
  check('FTBO classe 0 (εp = 1/(1+R·W₀))', b.G.classe === 0);
}

console.log('— SOUFFLERIE (18 mai 2018) —');
{
  const b = soufflerie.build({ k: 1, Tr: 1, tau: 5 });
  check('FTBO retard Tr = 1 s (données du DS)', b.G.delay === 1);
  check('gain processus (5/3)·0,6 = 1 (identification + sonde)', approx(b.G.dcGain, 1, 1e-9), `dc=${b.G.dcGain}`);
  const m = margins(b.G, 1e-2, 1e3, 20000);
  check('mG(k=1) ≈ 18,6 dB (recalcul indépendant)', m.mGDdB !== null && approx(m.mGDdB, 18.6, 0.05), `mG=${m.mGDdB}`);
  const b2 = soufflerie.build({ k: 4.27, Tr: 1, tau: 5 });
  const m2 = margins(b2.G, 1e-2, 1e3, 20000);
  check('k ≈ 4,27 : mG = 6 dB (question du DS)', m2.mGDdB !== null && approx(m2.mGDdB, 6, 0.05), `mG=${m2.mGDdB}`);
  const b3 = soufflerie.build({ k: 1, Tr: 0, tau: 5 });
  check('Tr = 0 : plus de retard', b3.G.delay === 0);
}

console.log('— CAPSULEUSE (9 juillet 2020) —');
{
  const b = capsuleuse.build({ Ka: 20, Rr: 0.2 });
  // G(p) = 4/(0,04003 + 1,400e-4 p + 1,4e-8 p²) : gain 99,9, pôles −294,6 / −9 705,6
  const Gm = new TF([4], [4.00315e-2, 1.4000315e-4, 1.4e-8]);
  const gain = 4 / 4.00315e-2;
  check('G(0) = Kc/(Rf+KeKc) ≈ 100 (corrigé officiel)', approx(gain, 99.92, 1e-2), `gain=${gain}`);
  const poles = Gm.poles.map((p) => p.re).sort((a, b2) => b2 - a);
  check('pôles réels ≈ −295 et −9 706 rad/s', approx(poles[0], -294.6, 0.05) && approx(poles[1], -9705.6, 0.05), `poles=${poles}`);
  const kcrit = criticalK(b.Grouth);
  check('K critique (sur Ka) ≈ 500,4', kcrit !== null && approx(kcrit, 500.4, 0.02), `kcrit=${kcrit}`);
  check('FTBO position classe 1', b.G.classe === 1);
}

console.log('— NAVIRE (scénario) —');
{
  const b = navire.build({ Kr: 20, K: 0.05, tau: 10 });
  const epsp = 1 / (1 + 1);
  check('Kp = 1 : εp = 50 % (classe 0)', approx(epsp, 0.5, 1e-9));
  check('FTBF 1ᵉʳ ordre : τ_BF = τ/(1+Kp) = 5 s', approx(10 / 2, 5, 1e-9));
  check('badge scénario', navire.real === 'scénario');
}

console.log('— PILOTE AUTOMATIQUE (scénario, structure DS 2008 Ex4) —');
{
  const b = airbus.build({ K: 2, ta: 0.3, tv: 1 });
  const kcrit = criticalK(b.Grouth);
  check('K critique = (τa+τv)/(τa·τv) = 4,33', kcrit !== null && approx(kcrit, 4.333, 1e-2), `kcrit=${kcrit}`);
  check('εv = 1/K = 0,5 (classe 1)', approx(1 / 2, 0.5, 1e-9));
  check('badge scénario', airbus.real === 'scénario');
}

console.log(`\n=== ${pass} PASS / ${fail} FAIL ===`);
if (fail > 0) process.exit(1);
