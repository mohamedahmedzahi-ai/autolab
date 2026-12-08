/**
 * AutoLab — Atelier « Identification Bode » (Phase 3) : tests moteur.
 * 1. Banque d'annales : chaque spec ↔ TF cohérente (cassures, classe, K).
 * 2. Cible DS 2026 : pentes −1/−2/−1/−3, paliers, phase BF/HF, forme factorisée.
 * 3. Formules exactes gain/phase vs TF.evalJw (briques vs moteur polynomial).
 * 4. Générateur aléatoire (graine fixe) : déterminisme + structures valides.
 * 5. Comparateur de réponses : tolérances (±0,05 déc, ±1 dB), score, parfait.
 * Exécuter : npx tsx scripts/identification-tests.ts
 */
import { bodeAsymptotic } from '../src/lib/engine/freq';
import { cAbs, cArg } from '../src/lib/engine/complex';
import {
  ID_BANK,
  DS2026_CIBLE,
  mulberry32,
  randomIdExercise,
  idAsymSegments,
  idExactGainDB,
  idPhaseDeg,
  idPaliers,
  idSpecToTF,
  idSpecToString,
  idWindow,
  compareIdAnswers,
} from '../src/lib/engine/identification';
import type { IdSpec, IdAnswer } from '../src/lib/engine/identification';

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
function approx(x: number, v: number, tol = 1e-6) {
  return Math.abs(x - v) <= tol;
}
/** Réponse « idéale » dérivée de la spec (l'étudiant qui lit tout juste). */
function answerOf(s: IdSpec): IdAnswer {
  return { K: s.K, alpha: s.alpha, breaks: s.breaks.map((b) => ({ ...b })) };
}

console.log('— BANQUE D’ANNALES : spec ↔ TF (cassures, classe, K) —');
for (const spec of ID_BANK) {
  const G = idSpecToTF(spec);
  const asym = bodeAsymptotic(G);
  const label = (spec.origine ?? '').split('—')[0].trim();
  // classe
  const classeOk = G.classe === spec.alpha;
  // cassures : multiset des corners (racines) = multiset des ω de la spec
  // (une cassure double ⟹ DEUX corners — la multiplicité compte)
  const tBr = spec.breaks.flatMap((b) => Array<number>(b.mult).fill(b.w)).sort((a, b) => a - b);
  const cBr = asym.corners.slice().sort((a, b) => a - b);
  let cornersOk = tBr.length === cBr.length;
  if (cornersOk)
    for (let i = 0; i < tBr.length; i++)
      if (!approx(cBr[i], tBr[i], tBr[i] * 1e-6 + 1e-9)) cornersOk = false;
  // K : ancrage BF — |G(jω)|·ω^α = K sous la 1ʳᵉ cassure
  const wRef = (tBr[0] ?? 1) / 100;
  const kEff = cAbs(G.evalJw(wRef)) * Math.pow(wRef, spec.alpha);
  const kOk = approx(kEff, Math.abs(spec.K), Math.abs(spec.K) * 0.01);
  check(
    `${label} : classe ${spec.alpha}, ${spec.breaks.length} cassure(s), K = ${spec.K}`,
    classeOk && cornersOk && kOk,
    `classe=${G.classe}/${spec.alpha} corners=[${cBr.join(',')}] vs [${tBr.join(',')}] kEff=${kEff}`,
  );
}

console.log('— CIBLE DS 2026 : 10(1+4p)/[p(1+5p)(1+p)²] (partie B, 4 pts) —');
{
  const s = DS2026_CIBLE;
  // fenêtre : 1 décade sous la 1ʳᵉ cassure (0,2), 1 au-dessus de la dernière (1)
  const win = idWindow(s);
  check('fenêtre 0,01 → 10 rad/s', win.wMin === 0.01 && win.wMax === 10, JSON.stringify(win));
  // pentes : −1, −2, −1 puis −3 (dB/déc ×20) — l'énoncé du corrigé
  const segs = idAsymSegments(s, win.wMin, win.wMax);
  const slopes = segs.map((g) => g.slope);
  check(
    'pentes −20, −40, −20, −60 dB/déc (le « −1, −2, −1, −3 » du corrigé)',
    slopes.length === 4 && slopes.every((v, i) => v === [-20, -40, -20, -60][i]),
    `[${slopes.join(', ')}]`,
  );
  // ancrage BF : la droite K/ω coupe 0 dB à ω = K = 10
  const dBAt10 = segs[0].dBStart + segs[0].slope * Math.log10(10 / segs[0].wStart);
  check('droite BF : |G| = K/ω ⟹ 0 dB à ω = K = 10 (20 dB à ω = 1)', approx(dBAt10, 0, 1e-9), String(dBAt10));
  // paliers de phase : −π/2, (−π), −π/2, −3π/2
  const pal = idPaliers(s);
  check(
    'paliers de phase −90°, −180°, −90°, −270° (BF −π/2, HF −3π/2)',
    pal.length === 4 && pal.every((v, i) => v === [-90, -180, -90, -270][i]),
    `[${pal.join(', ')}]`,
  );
  check('phase BF ≈ −90° (sous les cassures)', Math.abs(idPhaseDeg(s, 0.001) + 90) < 0.5, String(idPhaseDeg(s, 0.001)));
  check('phase HF ≈ −270° = −3π/2 (au-dessus)', Math.abs(idPhaseDeg(s, 10000) + 270) < 0.5, String(idPhaseDeg(s, 10000)));
  check(
    'forme factorisée « 10·(1+4·p)/[p·(1+5·p)·(1+p)²] »',
    idSpecToString(s) === '10·(1+4·p)/[p·(1+5·p)·(1+p)²]',
    idSpecToString(s),
  );
  // critère d'acceptation de la Phase 3 : reproduction en aveugle = parfait
  const v = compareIdAnswers(s, answerOf(s));
  check('reproduction en aveugle de la cible 2026 : score 100, parfait', v.perfect && v.score === 100, `score=${v.score}`);
}

console.log('— FORMULES EXACTES : briques vs moteur polynomial (TF.evalJw) —');
for (const spec of [DS2026_CIBLE, ID_BANK[9], ID_BANK[10]]) {
  const G = idSpecToTF(spec);
  let ok = true;
  const detail: string[] = [];
  for (const w of [0.003, 0.021, 0.3, 1.7, 23, 640]) {
    const h = G.evalJw(w);
    const db = 20 * Math.log10(Math.max(cAbs(h), 1e-12));
    const ph = (cArg(h) * 180) / Math.PI;
    const dbB = idExactGainDB(spec, w);
    // phase exacte par briques, continue (−90α + Σ arctan) — comparée à ±360k près
    // (cArg vit dans (−180°, 180°], la somme des briques est dépliée)
    const phB = idPhaseDeg(spec, w);
    const phDiff = Math.abs(ph - phB) % 360;
    if (Math.abs(db - dbB) > 1e-6 || Math.min(phDiff, 360 - phDiff) > 1e-6) {
      ok = false;
      detail.push(`ω=${w}: dB ${db.toFixed(6)}/${dbB.toFixed(6)} φ ${ph.toFixed(6)}/${phB.toFixed(6)}`);
    }
  }
  check(
    `idExactGainDB + idPhaseDeg ≡ TF.evalJw sur ${idSpecToString(spec).slice(0, 34)}…`,
    ok,
    detail.join(' ; '),
  );
}

console.log('— GÉNÉRATEUR ALÉATOIRE (graine fixe) —');
{
  const draw = (seed: number) => {
    const rnd = mulberry32(seed);
    return Array.from({ length: 20 }, () => randomIdExercise(rnd));
  };
  const a = draw(42);
  const b = draw(42);
  check('déterminisme : mulberry32(42) ⟹ 20 exercices identiques au re-tirage', JSON.stringify(a) === JSON.stringify(b));
  // validité structurelle des 20 tirages
  let ok = true;
  const why: string[] = [];
  a.forEach((s, i) => {
    const w = s.breaks.map((x) => x.w);
    if (s.K <= 0 || !isFinite(s.K)) why.push(`#${i} K=${s.K}`);
    if (![0, 1, 2].includes(s.alpha)) why.push(`#${i} α=${s.alpha}`);
    if (!w.length) why.push(`#${i} sans cassure`);
    if (w.some((x) => !(x > 0) || x < 0.005 || x > 2000)) why.push(`#${i} ω hors bornes [${w.join(',')}]`);
    for (let j = 1; j < w.length; j++)
      if (Math.log10(w[j] / w[j - 1]) < 0.05 - 1e-12) why.push(`#${i} cassures collées ${w[j - 1]}/${w[j]}`);
    if (s.breaks.some((x) => ![1, 2].includes(x.mult))) why.push(`#${i} mult invalide`);
    const last = idAsymSegments(s, ...(() => {
      const win = idWindow(s);
      return [win.wMin, win.wMax] as [number, number];
    })()).slice(-1)[0];
    if (last.slope >= 0) why.push(`#${i} HF montante (${last.slope} dB/déc)`);
    if (compareIdAnswers(s, answerOf(s)).perfect !== true) why.push(`#${i} vérité non parfaite`);
  });
  if (why.length) ok = false;
  check('20 tirages : cassures triées espacées, K > 0, HF descendante, vérité = parfait', ok, why.slice(0, 4).join(' ; '));
  // round-trip spec → TF → cassures de Routh-Durand-Kerner
  let rt = true;
  const rtWhy: string[] = [];
  a.forEach((s, i) => {
    const c = bodeAsymptotic(idSpecToTF(s)).corners.slice().sort((x, y) => x - y);
    const t = s.breaks.flatMap((x) => Array<number>(x.mult).fill(x.w)).sort((x, y) => x - y);
    if (c.length !== t.length || c.some((v, j) => !approx(v, t[j], t[j] * 1e-6 + 1e-9))) {
      rt = false;
      rtWhy.push(`#${i} [${c.map((x) => x.toPrecision(4)).join(',')}] vs [${t.join(',')}]`);
    }
  });
  check('20 tirages : spec → TF → Durand-Kerkner retrouve les cassures', rt, rtWhy.slice(0, 3).join(' ; '));
}

console.log('— COMPARATEUR : tolérances ±0,05 décade / ±1 dB —');
{
  const s = DS2026_CIBLE; // K=10, α=1, cassures 0,2P / 0,25Z / 1P×2
  check('réponse exacte ⟹ 100, parfait', compareIdAnswers(s, answerOf(s)).score === 100);
  check('K = 11 (écart 0,83 dB) accepté', compareIdAnswers(s, { ...answerOf(s), K: 11 }).kOk, '±1 dB');
  check('K = 12,5 (écart 1,9 dB) rejeté, score 70', (() => {
    const v = compareIdAnswers(s, { ...answerOf(s), K: 12.5 });
    return !v.kOk && v.score === 70;
  })());
  check('α lu 2 au lieu de 1 ⟹ score 70', (() => {
    const v = compareIdAnswers(s, { ...answerOf(s), alpha: 2 });
    return !v.alphaOk && v.score === 70;
  })());
  check('cassure 0,2 → 0,21 (+0,021 déc) acceptée, parfait conservé', (() => {
    const a = answerOf(s);
    a.breaks[0] = { w: 0.21, kind: 'pole', mult: 1 };
    const v = compareIdAnswers(s, a);
    return v.breakOks[0] && v.perfect;
  })());
  check('cassure 0,2 → 0,3 (+0,18 déc) rejetée : manquante signalée, score 87', (() => {
    const a = answerOf(s);
    a.breaks[0] = { w: 0.3, kind: 'pole', mult: 1 };
    const v = compareIdAnswers(s, a);
    return v.breakOks.includes(false) && v.missing.length === 1 && approx(v.missing[0].w, 0.2) && v.score === 87;
  })());
  check('zéro saisi pôle (0,25) ⟹ non apparié', (() => {
    const a = answerOf(s);
    a.breaks[1] = { w: 0.25, kind: 'pole', mult: 1 };
    return !compareIdAnswers(s, a).breakOks[1];
  })());
  check('multiplicité 1 au lieu de 2 (ω = 1) ⟹ non apparié', (() => {
    const a = answerOf(s);
    a.breaks[2] = { w: 1, kind: 'pole', mult: 1 };
    return !compareIdAnswers(s, a).breakOks[2];
  })());
  check('cassure en trop ⟹ non parfait, score 90', (() => {
    const a = answerOf(s);
    a.breaks.push({ w: 5, kind: 'pole', mult: 1 });
    const v = compareIdAnswers(s, a);
    return !v.perfect && v.score === 90;
  })());
  check('cassure manquante ⟹ non parfait, score 87', (() => {
    const a = answerOf(s);
    a.breaks.splice(2, 1);
    const v = compareIdAnswers(s, a);
    return !v.perfect && v.score === 87 && v.missing.length === 1;
  })());
  check('réponse vide ⟹ score 0, K illisible', (() => {
    const v = compareIdAnswers(s, { K: 0, alpha: 0, breaks: [] });
    return v.score === 0 && !v.kOk;
  })());
}

console.log(`\nIdentification : ${pass} PASS, ${fail} FAIL`);
if (fail > 0) process.exit(1);
