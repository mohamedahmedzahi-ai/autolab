/**
 * AutoLab — Système n°4 : MOTEUR CC — ASSERVISSEMENT DE VITESSE (2 boucles)
 * Source : TD n°2 / Série N°2, Exercice 3 (2016/2017, énoncé + corrigé manuscrit).
 * Structure attestée : Ωc → R(p) → (⊗ − tachy ke) → Kc(=1,35) → Cm, −Cr, F(p)=90/(1+17p),
 * retour unitaire sur la vitesse. T1 = R·Kc·F/(1+Ke·Kc·F+R·Kc·F) ; T2 = −F/(…) ;
 * question du TD : A (gain R) pour ε statique 5 % ; à Ωc = 157 rad/s avec Cr = 12 Nm.
 */
import { TF } from '../engine/tf';
import type { SysModule, SysBuild } from './types';
import { fmtS } from './types';

export const mcc: SysModule = {
  id: 'mcc',
  name: 'Moteur CC — vitesse (2 boucles)',
  emoji: '⚙️',
  famille: 'Asservissement de vitesse',
  tagline: 'Boucle interne tachymétrique + correcteur R : le socle « moteur CC » de 12 sujets sur 14.',
  source: 'TD n°2 / Série N°2 Ex3 (2016-17, corrigé manuscrit) — annales INSAT',
  real: true,
  description: [
    "Asservissement de vitesse d'un moteur CC : la consigne Ωc (rad/s) est comparée à la vitesse Ω mesurée. " +
      "Le correcteur R(p) (gain) commande un convertisseur Kc = 1,35 qui fournit le couple Cm ; " +
      "une perturbation de couple résistant Cr s'applique sur l'arbre ; le bloc F(p) = 90/(1+17p) est la mécanique (couple → vitesse).",
    "Une boucle tachymétrique interne (capteur ke = 1,55) referme la vitesse sur l'entrée du convertisseur : " +
      "elle amortit sans dégrader la précision — la même leçon que le radar et le suiveur solaire.",
    "Le TD demande le gain R pour un écart statique de 5 %, puis la vitesse d'équilibre à Ωc = 157 rad/s avec Cr = 12 Nm : " +
      "T₁(0) = R·Kc·F₀/(1+ke·Kc·F₀+R·Kc·F₀), et Ω(∞) = T₁(0)·Ωc + T₂(0)·Cr.",
  ],
  equations: [
    { label: 'Boucle interne', eq: 'W(p) = Kc·F/(1 + ke·Kc·F)' },
    { label: 'FTBO (boucle externe)', eq: 'G(p) = R·W(p) — classe 0 : εp = 1/(1+G(0))' },
    { label: 'FTBF consigne', eq: 'T₁ = R·Kc·F / (1 + ke·Kc·F + R·Kc·F)' },
    { label: 'FTBF perturbation', eq: 'T₂ = −F / (1 + ke·Kc·F + R·Kc·F)' },
    { label: 'Équilibre', eq: 'Ω(∞) = T₁(0)·Ωc + T₂(0)·Cr' },
  ],
  chain: {
    input: 'Ωc',
    output: 'Ω',
    blocks: [
      { label: 'R', sub: 'correcteur' },
      { label: 'Kc = 1,35', sub: 'convertisseur' },
      { label: '90/(1+17p)', sub: 'mécanique' },
    ],
    sumIn: { label: 'C_r', sign: '−', at: 1 },
    inner: { label: 'ke (tachy)', from: 1, to: 2 },
  },
  params: [
    { key: 'R', label: 'Correcteur R', unit: 'V/V', min: 0.1, max: 60, step: 0.1, isGain: true },
    { key: 'ke', label: 'Tachymètre ke', unit: 'V·s/rad', min: 0, max: 3, step: 0.05 },
    { key: 'Cr', label: 'Couple résistant Cr', unit: 'N·m', min: 0, max: 20, step: 0.5 },
  ],
  defaults: { R: 29.6, ke: 1.55, Cr: 12 },
  presets: [
    {
      label: 'R = 29,6 — ε = 5 %',
      note: 'Question du TD : T₁(0) = R·W₀/(1+R·W₀) = 0,95 ⟹ R·W₀ = 19 avec W₀ = 0,642 → R ≈ 29,6.',
      values: { R: 29.6, ke: 1.55, Cr: 12 },
    },
    {
      label: 'R = 1 — mou',
      note: 'Gain faible : écart statique énorme (classe 0) — lenteur visible dans l’onglet Temporel.',
      values: { R: 1, ke: 1.55, Cr: 12 },
    },
    {
      label: 'ke = 0 — sans tachymètre',
      note: 'Sans boucle interne : W = Kc·F directement — comparer l’amortissement et la robustesse au retour tachymétrique.',
      values: { R: 29.6, ke: 0, Cr: 12 },
    },
    {
      label: 'Sans perturbation — Cr = 0',
      note: 'Cr = 0 : la vitesse d’équilibre ne dépend plus que de T₁(0)·Ωc — l’écart restant est l’erreur statique pure.',
      values: { R: 29.6, ke: 1.55, Cr: 0 },
    },
  ],
  build(v: Record<string, number>): SysBuild {
    const R = v.R ?? 29.6;
    const ke = v.ke ?? 1.55;
    const Cr = v.Cr ?? 12;
    const Kc = 1.35;
    const F = TF.firstOrder(90, 17);
    const W0 = (Kc * 90) / (1 + ke * Kc * 90);

    // W = Kc·F/(1+ke·Kc·F)  (boucle interne) ; FTBO externe = R·W
    const W = TF.K(Kc)
      .series(F)
      .feedback(TF.K(ke));
    const G = TF.K(R).series(W);
    const Grouth = W;

    // T1 (consigne) et T2 (perturbation), valeurs finales
    const T10 = (R * Kc * 90) / (1 + ke * Kc * 90 + R * Kc * 90);
    const T20 = -90 / (1 + ke * Kc * 90 + R * Kc * 90);
    const OMEGA_C = 157;
    const wOut = T10 * OMEGA_C + T20 * Cr;
    const epsPct = (1 / (1 + R * W0)) * 100;

    const steps: string[] = [
      `Boucle interne : W = Kc·F/(1+ke·Kc·F) — gain statique W₀ = 90·Kc/(1+ke·90·Kc) = ${fmtS(W0, 3)}`,
      `FTBO externe = R·W — classe 0 : εp = 1/(1+R·W₀) = ${fmtS(epsPct, 1)} %`,
      `T₁(0) = R·Kc·F₀/(1+ke·Kc·F₀+R·Kc·F₀) = ${fmtS(T10, 3)} ; T₂(0) = −90/(…) = ${fmtS(T20, 3)}`,
      `Équilibre (Ωc = ${OMEGA_C} rad/s, Cr = ${fmtS(Cr, 1)} N·m) : Ω(∞) = T₁(0)·Ωc + T₂(0)·Cr = ${fmtS(wOut, 1)} rad/s`,
      `Pour annuler εp il faudrait une intégration (correcteur PI — TD n°1 Ex1) : c'est LE complément naturel.`,
    ];

    const outputs = [
      { label: 'W₀ (boucle interne)', value: fmtS(W0, 3) },
      { label: 'T₁(0) — gain statique BF', value: fmtS(T10, 3) },
      { label: 'ε statique (échelon)', value: `${fmtS(epsPct, 1)} %` },
      { label: 'Ωc (consigne du TD)', value: `${OMEGA_C} rad/s (1500 tr/min)` },
      { label: 'Ω(∞) avec Cr', value: `${fmtS(wOut, 1)} rad/s` },
      { label: 'Perte due à Cr', value: `${fmtS(Math.abs(T20 * Cr), 1)} rad/s` },
    ];

    const warns: string[] = [];
    if (epsPct > 10) warns.push(`Écart statique = ${fmtS(epsPct, 1)} % > 5 % : augmenter R (question du TD : R ≈ 29,6).`);
    if (ke === 0) warns.push('Sans tachymètre la boucle interne disparaît : W = Kc·F — attention aux pôles lents (τ = 17 s).');

    return { G, Grouth, steps, outputs, warns };
  },
};
