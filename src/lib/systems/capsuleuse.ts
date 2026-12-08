/**
 * AutoLab — Système n°7b : CAPSULEUSE DE BOCAUX (motoréducteur + boucle de position)
 * Source : Examen du 9 juillet 2020, P1 — « Problèmes Automatique (DS&Exams) ».
 * Données attestées : 4 équations MCC (u = R·i + L·di/dt + E ; E = Ke·ω ; C = Kc·i ;
 * J·dω/dt = C − f·ω) avec R = 1 Ω ; L = 0,1 mH ; Kc = 4 ; J = 1,4·10⁻⁴ ;
 * f = 3,15·10⁻⁵ (copie 2020/2026B — la copie 2024 porte 10⁻³) ; Ke = 0,01 ; asservissement de position (Ka = 20, Rr = 0,2, K = 1).
 * Chaîne de référence : G(p) ≈ (1/Ke)/[(1+T₁p)(1+T₂p)] — pôles réels ≈ −295 / −9 706 rad/s
 * (corrigé officiel : gain 100, ωn ≈ 1 690 rad/s, ζ ≈ 2,96 ; boucle : ωc ≈ 286 rad/s, mφ ≈ 44°).
 * NB : la chaîne de position est reconstruite depuis l'énoncé (Ka·K·Rr·G/p) — la
 * structure « ampli × capteur × moteur + intégrateur » est celle du sujet.
 */
import { TF } from '../engine/tf';
import { criticalK } from '../engine/routh';
import type { SysModule, SysBuild } from './types';
import { fmtS } from './types';

export const capsuleuse: SysModule = {
  id: 'capsuleuse',
  name: 'Capsuleuse de bocaux',
  emoji: '🫙',
  famille: 'Asservissement de position (process industriel)',
  tagline: 'La modélisation MCC complète « T₁/T₂ » d’un sujet de juillet — gain 100, pôles réels très séparés.',
  source: 'Examen du 9 juillet 2020 P1 (recueil « Problèmes Automatique ») — annales INSAT',
  real: true,
  description: [
    "La capsuleuse ferme les bocaux grâce à un motoréducteur (croix de Malte). Le sujet pose les 4 équations du moteur CC : " +
      "u = R·i + L·di/dt + E (induit) ; E = Ke·ω (f.é.m.) ; C = Kc·i (couple) ; J·dω/dt = C − f·ω (mécanique).",
    "On en tire G(p) = Ω/U = Kc/(L·J·p² + (R·J + L·f)·p + (R·f + Ke·Kc)) ≈ (1/Ke)/[(1+T₁·p)(1+T₂·p)] " +
      "— un 2ᵉ ordre très amorti (pôles réels ≈ −295 et −9 706 rad/s, gain statique ≈ 100 : les valeurs du corrigé, gain 100 / ωn ≈ 1 690 rad/s / ζ ≈ 2,96).",
    "L'asservissement de position ajoute l'amplificateur Ka = 20, le capteur Rr = 0,2 et le gain K = 1, " +
      "avec l'intégrateur 1/p pour passer de la vitesse à la position (classe 1).",
  ],
  equations: [
    { label: 'Induit', eq: 'u = R·i + L·di/dt + E' },
    { label: 'f.é.m.', eq: 'E = Ke·ω' },
    { label: 'Couple', eq: 'C = Kc·i' },
    { label: 'Mécanique', eq: 'J·dω/dt = C − f·ω' },
    { label: 'Moteur complet', eq: 'G(p) = Kc/(L·J·p² + (R·J + L·f)·p + (R·f + Ke·Kc))' },
    { label: 'Boucle de position', eq: 'FTBO = Ka·K·Rr·G(p)/p — classe 1 : εp = 0, εv = 1/Kv' },
  ],
  chain: {
    input: 'θc',
    output: 'θ',
    blocks: [
      { label: 'Ka', sub: 'ampli' },
      { label: 'K = 1', sub: 'gain' },
      { label: 'G(p)', sub: 'motoréducteur' },
      { label: '1/p', sub: 'position' },
    ],
    feedback: { label: 'Rr = 0,2', sub: 'capteur' },
  },
  params: [
    { key: 'Ka', label: 'Amplificateur Ka', unit: 'V/V', min: 1, max: 120, step: 0.5, isGain: true },
    { key: 'Rr', label: 'Capteur Rr', unit: 'V/rad', min: 0.05, max: 1, step: 0.01 },
  ],
  defaults: { Ka: 20, Rr: 0.2 },
  presets: [
    {
      label: 'Ka = 20 — données du DS (corrigé officiel)',
      note: 'Chaîne du sujet : FTBO = 20·1·0,2·G/p = 4·G/p — gain moteur ≈ 100, ωn ≈ 1 690 rad/s, ζ ≈ 2,96, boucle ωc ≈ 286 rad/s, mφ ≈ 44°, Kv ≈ 400. ⚠ L’exposant de f varie selon les copies (10⁻⁵ en 2020/2026B, 10⁻³ en 2024, 10⁻² en 2026A probablement mal lu) — vérifier sur sa copie ; l’app suit le corrigé officiel (10⁻⁵).',
      values: { Ka: 20, Rr: 0.2 },
    },
    {
      label: 'Ka = 80 — boucle dure',
      note: 'Gain ×4 : rapidité et précision montent, la marge de phase descend — trouver le bon compromis (l’esprit du sujet).',
      values: { Ka: 80, Rr: 0.2 },
    },
    {
      label: 'Ka = 2 — boucle molle',
      note: 'Gain faible : εv énorme (classe 1), bande passante étroite — comparer à Ka = 20.',
      values: { Ka: 2, Rr: 0.2 },
    },
  ],
  build(v: Record<string, number>): SysBuild {
    const Ka = v.Ka ?? 20;
    const Rr = v.Rr ?? 0.2;
    const R = 1,
      L = 1e-4,
      Kc = 4,
      J = 1.4e-4,
      f = 3.15e-5, // copie 2020 / 2026B : le corrigé officiel (gain 100, ωn 1690, ζ 2,96, ωc 286, mφ 44°)
      // correspond à 10⁻⁵ ; la copie 2024 porte 3,15·10⁻³ (gain 92,7, ωn 1756 — ζ bouge à peine)
      Ke = 0.01;

    // G(p) = Kc/(L·J·p² + (R·J + L·f)·p + (R·f + Ke·Kc))
    const a2 = L * J;
    const a1 = R * J + L * f;
    const a0 = R * f + Ke * Kc;
    const Gm = new TF([Kc], [a0, a1, a2]);
    const gain = Kc / a0;
    const poles = Gm.poles.map((p) => p.re).sort((a, b) => b - a); // pôle lent d'abord

    // FTBO position : Ka·K·Rr·G/p (K = 1) — retour unitaire
    const G = TF.K(Ka * 1 * Rr)
      .series(Gm)
      .series(TF.integrator());
    const Grouth = TF.K(Rr)
      .series(Gm)
      .series(TF.integrator());

    const kcrit = criticalK(Grouth);
    const Kv = (Ka * 1 * Rr * gain) / 1; // lim p·G = Ka·K·Rr·G(0)
    const epsv = 1 / Kv;

    const steps: string[] = [
      `4 équations → G(p) = Kc/(LJ·p² + (RJ+Lf)·p + (Rf+KeKc)) = ${fmtS(Kc, 0)}/(${fmtS(a2)}·p² + ${fmtS(a1)}·p + ${fmtS(a0)})`,
      `Gain statique = Kc/(Rf+KeKc) = ${fmtS(gain, 1)} (≈ 1/Ke = 100 en négligeant Rf) ; pôles réels : ${poles.map((p) => fmtS(p, 0)).join(' ; ')} rad/s`,
      `Forme du DS : G ≈ ${fmtS(gain, 1)}/[(1+T₁·p)(1+T₂·p)], T₁ = ${fmtS(-1 / poles[0], 5)} s, T₂ = ${fmtS(-1 / poles[1], 6)} s (pôles très séparés : T₂ ≈ T₁/30)`,
      `Boucle de position : FTBO = Ka·K·Rr·G/p = ${fmtS(Ka * Rr, 1)}·G/p — classe 1 : εp = 0`,
      `Kv = Ka·K·Rr·G(0) = ${fmtS(Kv, 1)} s⁻¹ → εv = 1/Kv = ${fmtS(epsv, 4)} rad (par rad/s de rampe)`,
    ];

    const outputs = [
      { label: 'G(0) — gain moteur', value: fmtS(gain, 1) },
      { label: 'Pôles moteur', value: poles.map((p) => `${fmtS(p, 0)}`).join(' ; ') + ' rad/s' },
      { label: 'Kv (boucle position)', value: `${fmtS(Kv, 1)} s⁻¹` },
      { label: 'εv — rampe unité', value: `${fmtS(epsv, 4)} rad` },
      { label: 'K critique (sur Ka)', value: kcrit !== null && isFinite(kcrit) ? fmtS(kcrit, 1) : '∞' },
    ];

    const warns: string[] = [];
    if (kcrit !== null && isFinite(kcrit) && Ka > kcrit)
      warns.push(`Ka = ${fmtS(Ka, 0)} dépasse le gain critique ≈ ${fmtS(kcrit, 1)} : boucle instable (voir Routh).`);

    return { G, Grouth, steps, outputs, warns };
  },
};
