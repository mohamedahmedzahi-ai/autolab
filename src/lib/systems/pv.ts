/**
 * AutoLab — Système n°1 : SUIVEUR SOLAIRE (PANNEAUX PHOTOVOLTAÏQUES)
 * Source : DS avril 2016 P2 ≡ DS mars 2019 P2 ≡ DS 2021-22 P1
 * + corrigé officiel tapuscrit (« Correction Probleme photovoltaique EX2.pdf »)
 * + TD n°1 Ex2 (« TD 1 Panneaux », paramétrisation différente).
 * Chaîne de référence (corrigé officiel, vérifiée) :
 *   n = 10 ; Js = 100 kg·m² ; fs = 1 Nm/s → J = Js/n² = 1 ; f = fs/n² = 0,01 ;
 *   Tm = J/f = 100 s ; capteur potentiomètre E = 10 V, course π → VR = 10·θ/π ;
 *   FTBO = 1/[π·p·(1+Tm·p)] ; FTBF = 1/(100π·p² + π·p + 1) → ζ = 0,089, D = 76 % ;
 *   tachymétrique k : FTBF = 1/(100π·p² + π(1+k)·p + 1), D = 20 % → k = 4,64.
 */
import { TF } from '../engine/tf';
import type { SysModule, SysBuild } from './types';
import { fmtS } from './types';

export const pv: SysModule = {
  id: 'pv',
  name: 'Suiveur solaire (panneaux PV)',
  emoji: '☀️',
  famille: 'Asservissement de position',
  tagline: 'Le panneau suit le soleil : consigne par 6 positions, moteur CC + réducteur, potentiomètre de retour.',
  source: 'DS avril 2016 P2 · mars 2019 P2 · 2021-22 P1 + corrigé officiel (annales INSAT)',
  real: true,
  description: [
    "Une carte à microprocesseur donne la consigne de position θC : le soleil décrit un demi-cercle gradué de 0 à 180°, " +
      "les six positions équidistantes sont θC ∈ {0 ; 36 ; 72 ; 108 ; 144 ; 180°} = {0 ; π/5 ; 2π/5 ; 3π/5 ; 4π/5 ; π}, " +
      "soit les tensions de consigne VC ∈ {0 ; −2 ; −4 ; −6 ; −8 ; −10 V}.",
    "Le moteur CC (excitation séparée) a pour fonction de transfert Ω/U = 1/(1+Tm·p) avec Tm = J/f, " +
      "J et f ramenés à l'arbre moteur. Le panneau d'inertie Js = 100 kg·m² est entraîné par le réducteur n = 10 : " +
      "J = Js/n² = 1 kg·m², f = fs/n² = 0,01 Nm/s → Tm = 100 s.",
    "Le capteur est un potentiomètre rotatif (E = 10 V sur la course π) : VR = 10·θ/π ; l'AOP sommateur inverseur " +
      "délivre U = −(VC + VR) : le gain de chaîne 10/π compense exactement le réducteur 1/10 → FTBO = Kc/[π·p·(1+Tm·p+k·…)].",
  ],
  equations: [
    { label: 'Ramenés à l\u2019arbre moteur', eq: 'J = Js/n² ; f = fs/n² (égalité des puissances du réducteur idéal)' },
    { label: 'Moteur', eq: 'Ω/U = 1/(1 + Tm·p), Tm = J/f = 100 s' },
    { label: 'Capteur', eq: 'VR = (E/π)·θ = 10·θ/π' },
    { label: 'FTBO', eq: 'G(p) = Kc/[π·p·(1 + (Tm+k)·p + k)] — forme du corrigé : 1/(100π·p² + π(1+k)·p + 1) à Kc = 1' },
    { label: 'FTBF (corrigé)', eq: 'T(p) = 1/(100π·p² + π(1+k)·p + 1) → ω₀ = 1/√(100π) ≈ 0,0564 rad/s' },
  ],
  chain: {
    input: 'θ_C',
    output: 'θ',
    blocks: [
      { label: 'Kc·(10/π)', sub: 'ampli + AO' },
      { label: '1/(1+Tm·p)', sub: 'moteur' },
      { label: '1/p', sub: 'position' },
      { label: '1/10', sub: 'réducteur' },
    ],
    feedback: { label: '10/π', sub: 'potentiomètre' },
    inner: { label: 'k (tachy)', from: 1, to: 1 },
  },
  params: [
    { key: 'Kc', label: 'Amplificateur Kc', unit: 'V/V', min: 0.2, max: 5, step: 0.05, isGain: true },
    { key: 'kt', label: 'Retour tachymétrique k', unit: 'V·s/rad', min: 0, max: 8, step: 0.02 },
    { key: 'Tm', label: 'Constante moteur Tm', unit: 's', min: 10, max: 200, step: 1 },
  ],
  defaults: { Kc: 1, kt: 0, Tm: 100 },
  presets: [
    {
      label: 'Corrigé officiel — k = 0 (D = 76 %)',
      note: 'Kc = 1, sans tachymétrie : ω₀ = 0,0564 rad/s, ζ = 0,089 → D = 76 % (corrigé officiel) : beaucoup trop peu amorti.',
      values: { Kc: 1, kt: 0, Tm: 100 },
    },
    {
      label: 'Tachy k = 4,64 — D = 20 %',
      note: 'Corrigé officiel : D = 20 % ⟹ ζ ≈ 0,5 ⟹ k = 4,64 (D exact ≈ 16 %). Leçon : la tachymétrie règle ζ sans toucher au gain statique ni à ω₀.',
      values: { Kc: 1, kt: 4.64, Tm: 100 },
    },
    {
      label: 'Kc = 2 — chaîne plus vive',
      note: 'Doubler Kc monte ω₀ de √2 sans changer ζ : réponse plus rapide, même dépassement relatif.',
      values: { Kc: 2, kt: 4.64, Tm: 100 },
    },
  ],
  build(v: Record<string, number>): SysBuild {
    const Kc = v.Kc ?? 1;
    const kt = v.kt ?? 0;
    const Tm = v.Tm ?? 100;

    // Chaîne : ε → Kc·(10/π) → U → moteur+tachy → Ω → 1/p → θm → 1/10 → θ ; retour 10/π.
    // Boucle tachy autour du moteur : 1/(1+Tm·p+kt)
    const motor = new TF([1], [1 + kt, Tm]);
    const G = TF.K(Kc / Math.PI) // Kc·(10/π)·(1/10)
      .series(motor)
      .series(TF.integrator());
    const Grouth = TF.K(1 / Math.PI)
      .series(motor)
      .series(TF.integrator());

    // FTBF : T = (Kc/π)/[Tm·p² + (1+kt)·p + Kc/π]
    const T = G.feedback();
    const [c0, c1, c2] = T.den;
    const w0 = Math.sqrt(c0 / c2);
    const zeta = c1 / (2 * Math.sqrt(c0 * c2));
    const D =
      zeta < 1 ? 100 * Math.exp((-Math.PI * zeta) / Math.sqrt(1 - zeta * zeta)) : 0;

    const steps: string[] = [
      `Ramenés : J = Js/n² = 100/100 = 1 kg·m² ; f = fs/n² = 1/100 = 0,01 Nm/s → Tm = J/f = ${fmtS(Tm, 0)} s`,
      `Chaîne : Kc·(10/π) × moteur × 1/p × 1/10, retour 10/π → FTBO = (Kc/π)/[p·(1+${fmtS(kt)}+${fmtS(Tm, 0)}·p)]`,
      `FTBF : T(p) = 1/[1 + π·p·(1+${fmtS(kt)}+${fmtS(Tm, 0)}·p)/Kc] — classe 1 : εp = 0`,
      `ω₀ = √(Kc/(π·Tm)) = ${fmtS(w0, 4)} rad/s ; ζ = (1+k)/(2·√(Tm·Kc/π)) = ${fmtS(zeta, 3)}`,
      `Dépassement : D = ${fmtS(D, 1)} %${kt === 0 ? ' (corrigé officiel : 76 % à k = 0)' : ''}`,
    ];

    const outputs = [
      { label: 'Consignes θC (6 positions)', value: '0 · 36 · 72 · 108 · 144 · 180°' },
      { label: 'Tensions VC', value: '0 · −2 · −4 · −6 · −8 · −10 V' },
      { label: 'Gain de boucle Kc/π', value: fmtS(Kc / Math.PI) },
      { label: 'FTBF — ω₀', value: `${fmtS(w0, 4)} rad/s` },
      { label: 'FTBF — ζ', value: fmtS(zeta, 3) },
      { label: 'Dépassement D', value: `${fmtS(D, 1)} %` },
      { label: 'Temps de réponse ≈ 3/(ζ·ω₀)', value: `${fmtS(3 / (zeta * w0), 1)} s` },
    ];

    const warns: string[] = [];
    if (zeta < 0.2)
      warns.push('ζ < 0,2 : dépassement énorme et oscillations — c’est tout l’intérêt du retour tachymétrique (k) du corrigé.');
    if (kt > 0 && Kc === 1)
      warns.push('Avec k > 0 : ω₀ ne change pas, seul ζ augmente — la tachymétrie règle l’amortissement sans toucher à la rapidité (leçon du corrigé officiel).');

    return { G, Grouth, steps, outputs, warns };
  },
};
