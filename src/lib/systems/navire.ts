/**
 * AutoLab — Système n°5 : NAVIRE DE GUERRE (pilote automatique de cap) — SCÉNARIO
 * Annonce du Pr. Chatti (« navire de guerre ») mais AUCUNE annale ne le chiffre :
 * structure pédagogique « cap/barre — 1ᵉʳ ordre en cap » (Plan d'Études, Annexe B).
 * Valeurs plausibles NON attestées, clairement badgées « scénario » :
 * modèle de Nomoto 1ᵉʳ ordre ψ/δ = K/(1+τ·p) avec K = 0,05 s⁻¹, τ = 10 s
 * (ordres de grandeur usuels d'un navire).
 */
import { TF } from '../engine/tf';
import type { SysModule, SysBuild } from './types';
import { fmtS } from './types';

export const navire: SysModule = {
  id: 'navire',
  name: 'Navire de guerre (pilote de cap)',
  emoji: '⚓',
  famille: 'Asservissement de cap — scénario pédagogique',
  tagline: 'Le cap suit la barre comme un 1ᵉʳ ordre : sans intégration, l’erreur de cap ne s’annule jamais.',
  source: 'Annonce du Pr. Chatti (structure) — valeurs : scénario plausible, hors annales',
  real: 'scénario',
  description: [
    "Le barreur commande l'angle de barre δ (gouvernail) ; le cap ψ répond comme un 1ᵉʳ ordre " +
      "(modèle de Nomoto simplifié) : ψ/δ = K/(1+τ·p). Le pilote automatique compare le cap consigne ψc " +
      "au cap mesuré (compas gyroscopique) et règle la barre avec un gain Kr.",
    "Attention : la FTBO est de CLASSE 0 — l'erreur de cap en régime permanent n'est jamais nulle. " +
      "C'est exactement la leçon du tableau de précision du cours : sans intégration, εp = 1/(1+Kp). " +
      "Le vrai barreur intègre l'écart ; le correcteur PI arrive à l'ÉTAPE 5 de l'app.",
    "SCÉNARIO : la structure (cap/barre, 1ᵉʳ ordre) vient de l'annonce du Pr. Chatti et du Plan d'Études ; " +
      "les valeurs numériques (K = 0,05 s⁻¹, τ = 10 s) sont des ordres de grandeur plausibles, non attestés.",
  ],
  equations: [
    { label: 'Navire (Nomoto 1ᵉʳ)', eq: 'ψ/δ = K/(1+τ·p)' },
    { label: 'Pilote', eq: 'δ = Kr·(ψc − ψ)' },
    { label: 'FTBO', eq: 'G(p) = Kr·K/(1+τ·p) — classe 0' },
    { label: 'FTBF', eq: 'T(p) = Kr·K/(1+τ·p+Kr·K) — 1ᵉʳ ordre, sans dépassement' },
    { label: 'Erreur de cap', eq: 'εp = 1/(1+Kr·K)' },
  ],
  chain: {
    input: 'ψc',
    output: 'ψ',
    blocks: [
      { label: 'Kr', sub: 'pilote' },
      { label: 'K/(1+τp)', sub: 'barre + coque' },
    ],
    feedback: { label: '1', sub: 'compas' },
  },
  params: [
    { key: 'Kr', label: 'Gain pilote Kr', unit: 'rad/rad', min: 1, max: 200, step: 1, isGain: true },
    { key: 'K', label: 'Gain navire K', unit: 's⁻¹', min: 0.01, max: 0.2, step: 0.005 },
    { key: 'tau', label: 'Constante τ', unit: 's', min: 2, max: 40, step: 0.5 },
  ],
  defaults: { Kr: 20, K: 0.05, tau: 10 },
  presets: [
    {
      label: 'Kr = 20 — défaut',
      note: 'Kp = Kr·K = 1 : εp = 50 % — la moitié de l’ordre de cap reste en erreur ! Illustration parfaite de la classe 0.',
      values: { Kr: 20, K: 0.05, tau: 10 },
    },
    {
      label: 'Kr = 199 — erreur 1 %',
      note: 'Pour εp = 1 % il faut Kr·K = 99 → Kr = 1 980 : la barre serait saturée à ±35° — la classe 0 oblige à un gain déraisonnable.',
      values: { Kr: 199, K: 0.05, tau: 10 },
    },
    {
      label: 'Navire rapide — τ = 3 s',
      note: 'Une unité plus légère réagit plus vite : la boucle fermée devient également plus rapide (τ_BF = τ/(1+Kr·K)).',
      values: { Kr: 20, K: 0.05, tau: 3 },
    },
  ],
  build(v: Record<string, number>): SysBuild {
    const Kr = v.Kr ?? 20;
    const K = v.K ?? 0.05;
    const tau = v.tau ?? 10;

    const G = TF.K(Kr * K).series(TF.firstOrder(1, tau));
    const Grouth = TF.K(K).series(TF.firstOrder(1, tau));

    const Kp = Kr * K;
    const epsp = 1 / (1 + Kp);
    const tauBF = tau / (1 + Kp);

    const steps: string[] = [
      `FTBO = Kr·K/(1+${fmtS(tau, 1)}·p) — classe 0 (aucune intégration)`,
      `FTBF = Kr·K/(1+τ·p+Kr·K) = ${fmtS(Kp / (1 + Kp), 3)}/(1+${fmtS(tauBF, 1)}·p) — 1ᵉʳ ordre : jamais de dépassement`,
      `Erreur de cap permanente : εp = 1/(1+Kr·K) = ${fmtS(epsp * 100, 1)} % du changement de cap`,
      `Pour une erreur de 1° sur un changement de cap de 90° (εp = 1,1 %) : Kr·K ≈ 89 — et pour 0,1° : 899 !`,
      `La solution du cours : ajouter une intégration (correcteur PI, ÉTAPE 5) → classe 1, εp = 0.`,
    ];

    const outputs = [
      { label: 'Kp = Kr·K', value: fmtS(Kp, 2) },
      { label: 'εp (échelon de cap)', value: `${fmtS(epsp * 100, 1)} %` },
      { label: 'Sur un cap de 90°', value: `${fmtS(epsp * 90, 1)}° d’erreur` },
      { label: 'τ boucle fermée', value: `${fmtS(tauBF, 1)} s (τ/(1+Kp))` },
      { label: 'Classe', value: '0 — erreur permanente inévitable' },
    ];

    const warns: string[] = [
      'Scénario pédagogique : structure annoncée par Pr. Chatti, valeurs numériques non attestées (hors annales).',
    ];

    return { G, Grouth, steps, outputs, warns };
  },
};
