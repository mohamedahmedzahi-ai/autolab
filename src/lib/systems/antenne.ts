/**
 * AutoLab — Système n°2 : ANTENNE PARABOLIQUE ⭐
 * Source : DS avril 2016 P1 ≡ DS mars 2019 P1 ≡ 2022-23 P1 ≡ 2025-26 P1
 * (chaîne de référence vérifiée numériquement — annales LOT 2, §5.1).
 * Données invariables : Ra=1,2 Ω ; La=3 mH ; ke=km=0,3 ; fe=10⁻³ ;
 * Je=5·10⁻³ kg·m² ; n=0,1 ; k=0,1 V/rad.
 */
import { TF } from '../engine/tf';
import { criticalK } from '../engine/routh';
import type { SysModule, SysBuild } from './types';
import { fmtS } from './types';

export const antenne: SysModule = {
  id: 'antenne',
  name: 'Antenne parabolique',
  emoji: '📡',
  famille: 'Asservissement de position',
  tagline: 'Le classique absolu : 5 apparitions sur les 6 derniers DS de mars.',
  source: 'DS avril 2016 P1 · mars 2019 P1 · 2022-23 P1 · 2025-26 P1 (annales INSAT)',
  real: true,
  description: [
    "L'antenne repose sur un plateau tournant entraîné par un moteur à courant continu via un réducteur de rapport n. " +
      "L'angle de rotation α = θc est mesuré par un transformateur différentiel (TR) rotatif de gain k, qui fournit e₂ = k·α. " +
      "Ce signal est comparé à ed = k·αd produit par un potentiomètre gradué ; l'écart est amplifié (gain A) pour commander le moteur.",
    "Le moteur met en jeu les 6 équations du cours (électrique, f.é.m., couple, mécanique moteur + charge, réducteur). " +
      "La réduction à l'arbre moteur donne Je = Jm + n²Jc et fe = fm + n²fc, puis la forme imposée T₁/T₂/T₃ par superposition.",
  ],
  equations: [
    { label: 'Induit', eq: 'ea = Ra·ia + La·diₐ/dt + ec' },
    { label: 'f.é.m.', eq: 'ec = ke·ωm' },
    { label: 'Couple', eq: 'Cm = km·ia' },
    { label: 'Mécanique (ramenée)', eq: 'Cm − n·Cr = Je·ω̇m + fe·ωm' },
    { label: 'Réducteur', eq: 'n = ωc/ωm = θc/θm = C₁/C₂' },
    { label: 'Superposition', eq: 'Ωm = T₁·Ea − T₂·Cr ; T₃ = 1/p' },
  ],
  chain: {
    input: 'α_d',
    inputSub: 'k·α_d',
    output: 'α = θc',
    blocks: [
      { label: 'A', sub: 'ampli' },
      { label: 'T₁(p)', sub: 'moteur' },
      { label: 'T₃(p)', sub: '1/p' },
      { label: 'n', sub: 'réducteur' },
    ],
    feedback: { label: 'k (TR)', sub: 'capteur' },
    sumIn: { label: 'C_r (via T₂)', sign: '−', at: 1 },
  },
  params: [
    { key: 'A', label: 'Amplificateur A', unit: 'V/V', min: 1, max: 14000, step: 1, isGain: true },
    { key: 'La', label: 'Inductance La', unit: 'H', min: 0, max: 0.01, step: 0.0005 },
  ],
  defaults: { A: 6000, La: 0.003 },
  presets: [
    {
      label: 'A = 312,5 · La = 0 — D% = 9 %',
      note: "DS 2016 II-3a : on néglige La, puis D% = 9 % ⟹ m = 0,608, ωn = 12,5 rad/s ⟹ A = 2ωn² = 312,5 (confirmé par la copie 2019).",
      values: { A: 312.5, La: 0 },
    },
    {
      label: 'A = 12 166 — K critique',
      note: 'DS 2016 II-2 : Routh sur 5·10⁻³p³ + 2,001p² + 30,4p + A ⟹ 0 < A < 12 166 (limite de stabilité).',
      values: { A: 12165, La: 0.003 },
    },
    {
      label: 'A = 3 000 — milieu stable',
      note: 'Un gain confortable sous la limite : marges visibles en Bode, réponse pseudo-périodique amortie.',
      values: { A: 3000, La: 0.003 },
    },
    {
      label: 'Rampe 0,3 rad/s — ε = 0,029 rad',
      note: "DS 2016 II-3b : αd = 0,3/p² ⟹ ε(∞) = 0,3/Keq = 0,3·0,0912/(0,003·A) — à lire dans « Valeurs » (Keq = 10,27 à A = 312,5).",
      values: { A: 312.5, La: 0 },
    },
  ],
  build(v: Record<string, number>): SysBuild {
    const A = v.A ?? 6000;
    const La = v.La ?? 0.003;
    const Ra = 1.2,
      ke = 0.3,
      km = 0.3,
      fe = 1e-3,
      Je = 5e-3,
      n = 0.1,
      k = 0.1;

    // D(p) = (Ra + La·p)(fe + Je·p) + ke·km  —  coefficients croissants
    const d0 = Ra * fe + ke * km; // 0,0912
    const d1 = Ra * Je + La * fe; // 6,003·10⁻³
    const d2 = La * Je; // 1,5·10⁻⁵
    const Dp = [d0, d1, d2];

    // T1 = km/D(p) (moteur seul), T2 = n(Ra+La·p)/D(p) (voie Cr), T3 = 1/p
    const T1 = new TF([km], Dp.slice());
    const T2 = new TF([n * Ra, n * La], Dp.slice());

    // FTBO (αd → α, retour unitaire) = k·A·n·km / [p·D(p)]
    const gLoop = k * n * km; // 0,003
    const G = new TF([gLoop * A], [0, d0, d1, d2]);
    const Grouth = new TF([gLoop], [0, d0, d1, d2]);

    // Paramètres de T1 (2ᵉ ordre apériodique)
    const K1 = km / d0; // 3,29
    const wn = Math.sqrt(d0 / d2); // 77,97 (si La > 0)
    const m = d1 / (2 * Math.sqrt(d0 * d2)); // 2,57
    const poles = T1.poles;

    // K critique (Routh sur Grouth → multiplie la boucle)
    const kcrit = criticalK(Grouth);

    // Erreur de traînage, rampe 0,3 rad/s : Keq = FTBO(0)·p → kAnkm/d0
    const Keq = (gLoop * A) / d0;
    const epsRampe = 0.3 / Keq;

    const steps: string[] = [
      `Inerties ramenées : Je = Jm + n²·Jc = ${fmtS(Je)} kg·m² ; fe = fm + n²·fc = ${fmtS(fe)} (données du sujet)`,
      `D(p) = (Ra+La·p)(fe+Je·p) + ke·km = ${fmtS(d2)}·p² + ${fmtS(d1)}·p + ${fmtS(d0)}`,
      `T₁ = km/D(p) → gain K = ${fmtS(K1, 2)} ; ${La > 0 ? `ωn = ${fmtS(wn, 1)} rad/s ; m = ${fmtS(m, 2)} (> 1 → apériodique)` : 'La = 0 : 1ᵉʳ ordre en vitesse, pôle réel ' + fmtS(-d0 / d1, 1) + ' rad/s'}`,
      `T₂ = n(Ra+La·p)/D(p) (voie Cr) ; T₃ = 1/p`,
      `FTBO = k·A·n·km / [p·D(p)] = ${fmtS(gLoop)}·A / [p·D(p)] — classe 1 (εp = 0)`,
      kcrit !== null && isFinite(kcrit)
        ? `Routh : 0 < A < ${fmtS(kcrit, 0)} (copie 2019 : 12 166)`
        : 'Routh : toujours stable',
    ];

    const outputs = [
      { label: 'Gain de boucle k·A·n·km', value: `${fmtS(gLoop * A)} V/rad` },
      { label: 'T₁ — gain statique', value: `${fmtS(K1, 2)}` },
      ...(La > 0
        ? [
            { label: 'T₁ — ωn', value: `${fmtS(wn, 1)} rad/s` },
            { label: 'T₁ — m', value: `${fmtS(m, 2)} (apériodique)` },
          ]
        : []),
      { label: 'T₁ — pôles', value: poles.map((p) => `${fmtS(p.re, 1)}`).join(' ; ') + ' rad/s' },
      { label: 'K critique (Routh)', value: kcrit !== null && isFinite(kcrit) ? fmtS(kcrit, 0) : '∞' },
      { label: 'Keq (boucle)', value: `${fmtS(Keq)} s⁻¹` },
      { label: 'ε rampe 0,3 rad/s', value: `${fmtS(epsRampe)} rad (${fmtS((epsRampe * 180) / Math.PI, 1)}°)` },
    ];

    const warns: string[] = [];
    if (La === 0) warns.push("La = 0 (hypothèse du DS) : la FTBF devient un 2ᵉ ordre pur — l'onglet Temporel donne D%, t₁, Tp exacts.");
    if (kcrit !== null && isFinite(kcrit) && A > kcrit)
      warns.push(`A = ${fmtS(A, 0)} > K critique = ${fmtS(kcrit, 0)} : la boucle fermée est INSTABLE.`);

    return { G, Grouth, steps, outputs, warns };
  },
};
