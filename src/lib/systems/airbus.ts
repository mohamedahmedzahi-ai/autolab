/**
 * AutoLab — Système n°6 : PILOTE AUTOMATIQUE (Airbus & drone, commande d'altitude) — SCÉNARIO
 * Structure attestée : DS 2008 Ex4 « Pilote automatique d'un avion (commande de l'altitude) » —
 * analyse fonctionnelle (altimètre → comparateur → régulateur → actionneur électro-hydraulique →
 * gouvernail de profondeur → avion), sans valeurs. Drone et Airbus sont deux variantes de la
 * même « loi de commande » (Plan d'Études, Annexe B). Valeurs numériques : scénario plausible,
 * aligné sur la famille K·A/[p(1+Tp)] des DS 2018 Ex1 : actionneur τa = 0,3 s, dynamique
 * verticale τv = 1 s.
 */
import { TF } from '../engine/tf';
import { criticalK } from '../engine/routh';
import type { SysModule, SysBuild } from './types';
import { fmtS } from './types';

export const airbus: SysModule = {
  id: 'airbus',
  name: 'Pilote automatique — Airbus & drone',
  emoji: '✈️',
  famille: 'Commande d’altitude — scénario pédagogique',
  tagline: 'De l’analyse fonctionnelle du DS 2008 à la loi de commande : le gain règle tout… jusqu’à Routh.',
  source: 'Structure : DS 2008 Ex4 (attestée) — valeurs : scénario plausible, hors annales',
  real: 'scénario',
  description: [
    "Le pilote automatique commande l'altitude h par l'intermédiaire du gouvernail de profondeur β. " +
      "L'altimètre fournit un signal proportionnel à h, comparé à la consigne hc (altitude choisie par le pilote) ; " +
      "le signal d'erreur ε attaque un régulateur (gain K) puis un actionneur électro-hydraulique qui meut le gouvernail. " +
      "C'est l'analyse fonctionnelle demandée au DS 2008 Ex4.",
    "Modèle dynamique (scénario) : l'actionneur est un 1ᵉʳ ordre (τa = 0,3 s), la dynamique verticale de l'appareil " +
      "un 1ᵉʳ ordre (τv = 1 s : la vitesse verticale suit l'ordre de gouvernail), et l'altitude est l'intégrale de la vitesse verticale. " +
      "D'où la FTBO G(p) = K/[p·(1+τa·p)·(1+τv·p)] — la famille K·A/[p(1+Tp)] des DS 2018 Ex1.",
    "Pour le drone, la même loi de commande s'applique à l'altitude avec des constantes plus rapides : " +
      "glissez τa et τv pour passer de l'Airbus au drone (l'esprit du « 2 variantes » du plan de cours).",
  ],
  equations: [
    { label: 'Analyse fonctionnelle (DS 2008)', eq: 'hc → (⊗) → régulateur → actionneur → gouvernail β → avion → h ; altimètre en retour' },
    { label: 'Actionneur', eq: 'β/ε = K·1/(1+τa·p)' },
    { label: 'Dynamique verticale', eq: 'w/β = 1/(1+τv·p) ; h = w/p (altitude = ∫ vitesse)' },
    { label: 'FTBO', eq: 'G(p) = K/[p(1+τa·p)(1+τv·p)] — classe 1' },
    { label: 'FTBF', eq: 'T(p) = K/(τa·τv·p³ + (τa+τv)·p² + p + K)' },
  ],
  chain: {
    input: 'hc',
    output: 'h',
    blocks: [
      { label: 'K', sub: 'régulateur' },
      { label: '1/(1+τa·p)', sub: 'actionneur' },
      { label: '1/(1+τv·p)', sub: 'avion' },
      { label: '1/p', sub: 'altitude' },
    ],
    feedback: { label: '1', sub: 'altimètre' },
  },
  params: [
    { key: 'K', label: 'Régulateur K', unit: 'rad/V', min: 0.05, max: 6, step: 0.05, isGain: true },
    { key: 'ta', label: 'Actionneur τa', unit: 's', min: 0.05, max: 2, step: 0.05 },
    { key: 'tv', label: 'Dynamique τv', unit: 's', min: 0.2, max: 4, step: 0.1 },
  ],
  defaults: { K: 2, ta: 0.3, tv: 1 },
  presets: [
    {
      label: 'Airbus — K = 2',
      note: 'τa = 0,3 s, τv = 1 s : réponse amortie à un ordre d’altitude, erreur nulle en régime établi (classe 1).',
      values: { K: 2, ta: 0.3, tv: 1 },
    },
    {
      label: 'Drone — τ courts',
      note: 'Drone : actionneur et dynamique 4× plus rapides (τa = 0,08 s, τv = 0,25 s) — même loi de commande, autre machine.',
      values: { K: 2, ta: 0.08, tv: 0.25 },
    },
    {
      label: 'K = 4,33 — K critique',
      note: 'Routh sur τa·τv·p³+(τa+τv)p²+p+K : K < (τa+τv)/(τa·τv) = 4,33 (à τa = 0,3, τv = 1) — au-delà, l’avion part en pompage.',
      values: { K: 4.33, ta: 0.3, tv: 1 },
    },
    {
      label: 'K = 0,5 — très mou',
      note: 'Gain faible : montée en altitude lente, erreur de traînage énorme sur une rampe (εv = 1/K).',
      values: { K: 0.5, ta: 0.3, tv: 1 },
    },
  ],
  build(v: Record<string, number>): SysBuild {
    const K = v.K ?? 2;
    const ta = v.ta ?? 0.3;
    const tv = v.tv ?? 1;

    const G = TF.K(K)
      .series(TF.firstOrder(1, ta))
      .series(TF.firstOrder(1, tv))
      .series(TF.integrator());
    const Grouth = TF.K(1)
      .series(TF.firstOrder(1, ta))
      .series(TF.firstOrder(1, tv))
      .series(TF.integrator());

    const kcrit = criticalK(Grouth); // (τa+τv)/(τa·τv)
    const epsv = 1 / K; // classe 1 : εv = 1/Kv = 1/K

    const steps: string[] = [
      `Analyse fonctionnelle (DS 2008) : consigne hc → comparateur → régulateur K → actionneur (1ᵉʳ ordre τa) → gouvernail → avion → h ; altimètre en retour`,
      `FTBO = K/[p(1+${fmtS(ta, 2)}p)(1+${fmtS(tv, 2)}p)] — classe 1 : εp = 0, εv = 1/K = ${fmtS(epsv, 2)}`,
      `FTBF : ${fmtS(ta * tv, 4)}·p³ + ${fmtS(ta + tv, 2)}·p² + p + K`,
      kcrit !== null && isFinite(kcrit)
        ? `Routh : K critique = (τa+τv)/(τa·τv) = ${fmtS(kcrit, 2)}${K >= kcrit * 0.95 ? ' — on colle à la limite : pompage !' : ''}`
        : 'Routh : toujours stable',
      `Famille des DS 2018 Ex1 : K·A/[p(1+Tp)] — même méthode, mêmes questions (D%, K, Routh).`,
    ];

    const outputs = [
      { label: 'εv — rampe unité', value: fmtS(epsv, 3) },
      { label: 'K critique (Routh)', value: kcrit !== null && isFinite(kcrit) ? fmtS(kcrit, 2) : '∞' },
      { label: 'Marge au pompage', value: kcrit !== null && isFinite(kcrit) ? `${fmtS(((kcrit - K) / kcrit) * 100, 0)} %` : '—' },
      { label: 'Classe', value: '1 — εp = 0' },
    ];

    const warns: string[] = [
      'Scénario pédagogique : structure attestée (DS 2008 Ex4, analyse fonctionnelle), valeurs numériques non attestées.',
    ];
    if (kcrit !== null && isFinite(kcrit) && K > kcrit)
      warns.push(`K = ${fmtS(K, 2)} > K critique = ${fmtS(kcrit, 2)} : le pilote automatique instable l’avion — pompage (voir Routh et Temporel).`);

    return { G, Grouth, steps, outputs, warns };
  },
};
