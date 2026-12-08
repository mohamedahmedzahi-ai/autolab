/**
 * AutoLab — Système n°7a : SOUFFLERIE (régulation de température, retard de transport)
 * Source : Examen du 18 mai 2018 (session principale), P1 — « Problèmes Automatique (DS&Exams) ».
 * Données attestées : turbine + résistance chauffante + sondes θs/θe ; d = 1 m ; S = 0,1 m² ;
 * Q = 0,1 m³/s (retard de transport Tr = d/(Q/S) = 1 s) ; FT 1ᵉʳ ordre identifiée :
 * u = 3 V → θs(∞) = 5, τ ≈ 5 s ; sonde Vs = 0,6·θe ; pont potentiométrique ±15 V ;
 * question : k = R₁/R pour une marge de gain de 6 dB ; 3ᵉ partie : boucle interne λ → εp = 0.
 */
import { TF } from '../engine/tf';
import { margins } from '../engine/freq';
import type { SysModule, SysBuild } from './types';
import { fmtS } from './types';

/** Marge de gain (dB) de G, calcul largement étalé en ω. */
function margeGain(G: TF): number | null {
  const m = margins(G, 1e-2, 1e3, 20000);
  return m.mGDdB;
}

/** k tel que k·G ait une marge de gain cible (mG exactement translatée de −20·log10 k). */
function kForMargeGain(G: TF, targetDb: number): number | null {
  const m1 = margeGain(G);
  if (m1 === null || !isFinite(m1)) return null;
  return Math.pow(10, (m1 - targetDb) / 20);
}

export const soufflerie: SysModule = {
  id: 'soufflerie',
  name: 'Soufflerie (retard de transport)',
  emoji: '🌬️',
  famille: 'Régulation de température',
  tagline: 'Le seul système du cours avec un retard pur e^(−Tr·p) : la phase s’effondre, Routh est inapplicable.',
  source: 'Examen du 18 mai 2018 P1 (recueil « Problèmes Automatique ») — annales INSAT',
  real: true,
  description: [
    "Une soufflerie régule une température : la résistance chauffante (commandée par u, pont potentiométrique ±15 V) " +
      "chauffe l'air aspiré ; la sonde θs mesure la température en sortie, la sonde θe la mesure en entrée. " +
      "L'air met le temps du transport pour aller de la sortie du chauffeur à l'entrée : θe(t) = θs(t − Tr).",
    "Identification du DS sur la courbe : échelon u = 3 V → θs(∞) = 5 (gain 5/3), constante de temps τ ≈ 5 s. " +
      "Le débit Q = 0,1 m³/s dans la veine de section S = 0,1 m² file à Q/S = 1 m/s sur d = 1 m : retard Tr = d·S/Q = 1 s. " +
      "La sonde de mesure délivre Vs = 0,6·θe. La question du DS : le pont k = R₁/R pour une marge de gain de 6 dB.",
  ],
  equations: [
    { label: 'Process (identifié)', eq: 'θs/u = (5/3)/(1 + 5·p)' },
    { label: 'Retard de transport', eq: 'θe = θs·e^(−Tr·p), Tr = d·S/Q = 1 s' },
    { label: 'Sonde', eq: 'Vs = 0,6·θe' },
    { label: 'FTBO', eq: 'G(p) = k·(5/3)·0,6·e^(−Tr·p)/(1+5·p) = k·e^(−p)/(1+5·p)' },
    { label: 'Phase du retard', eq: 'φ = −ω·Tr : le retard tue la phase sans toucher au module' },
  ],
  chain: {
    input: 'θc',
    output: 'θe',
    blocks: [
      { label: 'k = R₁/R', sub: 'pont' },
      { label: '(5/3)/(1+5p)', sub: 'chauffage' },
      { label: 'e^(−Tr·p)', sub: 'transport' },
      { label: '0,6', sub: 'sonde' },
    ],
  },
  params: [
    { key: 'k', label: 'Pont k = R₁/R', unit: 'V/V', min: 0.05, max: 5, step: 0.01, isGain: true },
    { key: 'Tr', label: 'Retard Tr', unit: 's', min: 0, max: 3, step: 0.05 },
    { key: 'tau', label: 'Constante τ', unit: 's', min: 1, max: 15, step: 0.5 },
  ],
  defaults: { k: 1, Tr: 1, tau: 5 },
  presets: [
    {
      label: 'k = 1 — données du DS',
      note: 'Chaîne identifiée du DS : G = e^(−p)/(1+5p) — lire mG et mφ dans l’onglet Bode (mG ≈ 18,6 dB).',
      values: { k: 1, Tr: 1, tau: 5 },
    },
    {
      label: 'mG = 6 dB — k du DS',
      note: 'Question du DS : régler le pont pour mG = 6 dB — mG baisse de 20·log10 k quand k monte (valeur calculée automatiquement pour Tr = 1 s et τ = 5 s : k ≈ 4,3).',
      values: { k: 4.27, Tr: 1, tau: 5 },
    },
    {
      label: 'Tr = 0 — sans retard',
      note: 'Sans transport (sondes au même endroit) : retour au 1ᵉʳ ordre pur, Routh redevient applicable — comparer les marges.',
      values: { k: 1, Tr: 0, tau: 5 },
    },
    {
      label: 'Retard doublé — Tr = 2 s',
      note: 'Tr = 2 s : la phase chute deux fois plus vite, la marge de gain fond — le retard est l’ennemi n°1 de la boucle.',
      values: { k: 1, Tr: 2, tau: 5 },
    },
  ],
  build(v: Record<string, number>): SysBuild {
    const k = v.k ?? 1;
    const Tr = v.Tr ?? 1;
    const tau = v.tau ?? 5;

    const G = TF.K(k)
      .series(TF.firstOrder(1, tau))
      .series(TF.delayTF(Math.max(0, Tr)));
    const Grouth = TF.firstOrder(1, tau).series(TF.delayTF(Math.max(0, Tr)));

    const m = margins(G, 1e-2, 1e3, 20000);
    const mG = m.mGDdB;
    const mPhi = m.mPhiDeg;
    const epsp = 1 / (1 + k);

    const k6 = kForMargeGain(Grouth, 6);

    const steps: string[] = [
      `Identification (courbe du DS) : gain 5/3 (u = 3 V → 5), τ ≈ ${fmtS(tau, 1)} s ; sonde 0,6 → (5/3)·0,6 = 1`,
      `Retard de transport : vitesse Q/S = 0,1/0,1 = 1 m/s sur d = 1 m → Tr = ${fmtS(Tr, 2)} s`,
      `FTBO = k·e^(−${fmtS(Tr, 2)}·p)/(1+${fmtS(tau, 1)}·p) — classe 0 : εp = 1/(1+k) = ${fmtS(epsp, 3)}`,
      Tr > 0
        ? `Le retard tourne la phase de −ω·Tr : à ω = ${m.wPhase ? fmtS(m.wPhase, 2) : '—'} rad/s la phase atteint −180° → Routh inapplicable (Nyquist obligatoire)`
        : 'Sans retard : 1ᵉʳ ordre en boucle fermée, toujours stable',
      mG !== null
        ? `Marge de gain mG = ${fmtS(mG, 1)} dB${mPhi !== null ? ` ; marge de phase mφ = ${fmtS(mPhi, 1)}°` : ''}${k6 !== null ? ` — pour mG = 6 dB (question du DS) : k = ${fmtS(k6)}` : ''}`
        : 'Aucun croisement de −180° (retard nul) : mG infinie',
    ];

    const outputs = [
      { label: 'FTBO', value: `k·e^(−${fmtS(Tr, 2)}p)/(1+${fmtS(tau, 1)}p)` },
      { label: 'Marge de gain mG', value: mG !== null ? `${fmtS(mG, 1)} dB` : '∞' },
      { label: 'Marge de phase mφ', value: mPhi !== null ? `${fmtS(mPhi, 1)}°` : '—' },
      { label: 'Pulsation à −180°', value: m.wPhase ? `${fmtS(m.wPhase, 2)} rad/s` : '—' },
      { label: 'εp (échelon)', value: fmtS(epsp, 3) },
      { label: 'k pour mG = 6 dB', value: k6 !== null ? fmtS(k6) : '—' },
    ];

    const warns: string[] = [];
    if (Tr > 0)
      warns.push('Routh est inapplicable (retard) : l’onglet Routh vous le signale — la stabilité se lit sur Nyquist/Bode.');
    if (mG !== null && mG < 6 && mG > 0)
      warns.push(`mG = ${fmtS(mG, 1)} dB < 6 dB : le cahier des charges du DS n’est pas respecté — baisser k vers ${k6 !== null ? fmtS(k6) : '—'}.`);

    return { G, Grouth, steps, outputs, warns };
  },
};
