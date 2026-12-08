/**
 * AutoLab — Système n°3 : RADAR DE POURSUITE
 * Source : DS 2021-22 P2 ≡ 2022-23 P2 (+ radar de poursuite du 18 mai 2018).
 * Chaîne de référence vérifiée numériquement — annales LOT 2, §5.6 :
 *   J = Jm + Ja/r² = 0,005 + 15000/10⁶ = 0,02 kg·m²
 *   Moteur (La, f négligés, ke=km=0,5) : Ωm/U = 50/(p+25) — gain 2, τ = 0,04 s
 *   Chaîne : Θe→[α]→U1→[A=10]→U2→[moteur]→Ωm→[1/r]→Ωs→[1/p]→Θs
 *   FTBO = 0,5α/(p(p+25+50β)) ; E2-2 : tr5% minimal ⟹ α ≈ 656
 *   E3-2 : εT = 0,02 rad ET Zf = 0,69 ⟹ α = 5000·Zf² ≈ 2380, β ≈ 0,45.
 * NB : Ra = 0,5 Ω est retrouvé de la donnée attestée Ωm/U = 50/(p+25)
 *      (τ = Ra·J/(ke·km) = 0,04 s, gain = 1/ke = 2).
 */
import { TF } from '../engine/tf';
import type { SysModule, SysBuild } from './types';
import { fmtS } from './types';

export const radar: SysModule = {
  id: 'radar',
  name: 'Radar de poursuite',
  emoji: '🎯',
  famille: 'Asservissement de position (poursuite)',
  tagline: 'La grosse charge Ja ramenée par r = 1000 et le retour tachymétrique qui découple rapidité et précision.',
  source: 'DS 2021-22 P2 · 2022-23 P2 · 18 mai 2018 P2 (annales INSAT)',
  real: true,
  description: [
    "Le radar poursuit une cible : l'angle Θe (consigne, site/gisement) est comparé à l'angle d'antenne Θs. " +
      "L'écart attaque un préamplificateur de gain α, puis un amplificateur de puissance A = 10, " +
      "le moteur (La et f négligés) et un grand réducteur de rapport r = 1000 vers la charge.",
    "L'antenne porte une inertie Ja = 15 000 kg·m² : ramenée à l'arbre moteur elle pèse Ja/r² = 0,015, " +
      "soit 75 % de l'inertie totale J = 0,02 kg·m² — elle n'est PAS négligeable. " +
      "Un retour tachymétrique (gain β) boucle la vitesse moteur pour régler l'amortissement sans toucher à la précision.",
  ],
  equations: [
    { label: 'Inertie ramenée', eq: 'J = Jm + Ja/r²' },
    { label: 'Moteur (La, f ≈ 0)', eq: 'Ωm/U = km/(Ra·J·p + ke·km)' },
    { label: 'Chaîne', eq: 'FTBO = 0,5·α / [p·(p + 25 + 50·β)]' },
    { label: 'FTBF', eq: 'T(p) = 0,5α / (p² + (25+50β)·p + 0,5α)' },
    { label: 'Erreur de traînage', eq: 'εT = Ω₀/Keq, Keq = 0,5α/(25+50β) — poursuite à Ω₀ = 0,5 rad/s' },
  ],
  chain: {
    input: 'Θe',
    output: 'Θs',
    blocks: [
      { label: 'α', sub: 'préampli' },
      { label: 'A = 10', sub: 'ampli' },
      { label: '50/(p+25)', sub: 'moteur' },
      { label: '1/r', sub: 'réducteur' },
      { label: '1/p', sub: 'position' },
    ],
    inner: { label: 'β (tachy)', from: 2, to: 2 },
  },
  params: [
    { key: 'alpha', label: 'Préamplificateur α', unit: 'V/V', min: 10, max: 3000, step: 1, isGain: true },
    { key: 'beta', label: 'Retour tachymétrique β', unit: 'V·s/rad', min: 0, max: 0.8, step: 0.005 },
    { key: 'A', label: 'Amplificateur A', unit: 'V/V', min: 1, max: 40, step: 0.5 },
    { key: 'Ja', label: 'Inertie antenne Ja', unit: 'kg·m²', min: 0, max: 30000, step: 500 },
  ],
  defaults: { alpha: 656, beta: 0, A: 10, Ja: 15000 },
  presets: [
    {
      label: 'α = 656 — tr5% minimal',
      note: 'E2-2 : Zf ≈ 0,69 ⟹ α = 2·(25/(2·Zf))² ≈ 656 (ωf = 18,1 rad/s, tr5% ≈ 0,16 s). Mais εT = 25/α = 0,038 > 0,02 : impossible sans correction.',
      values: { alpha: 656, beta: 0, Ja: 15000 },
    },
    {
      label: 'α = 2 380 · β = 0,45 — εT = 0,02',
      note: 'E3-2 : εT = 0,02 rad ET Zf = 0,69 ⟹ α = 5000·Zf² ≈ 2 380 ; β ≈ 0,45 (ωf = 34,5 rad/s, tr5% ≈ 0,083 s) — le retour tachymétrique découple rapidité et précision.',
      values: { alpha: 2380, beta: 0.45, Ja: 15000 },
    },
    {
      label: 'α = 100 — mou',
      note: 'Gain faible : amorti mais lent, erreur de traînage εT = 25/100 = 0,25 rad — inacceptable en poursuite.',
      values: { alpha: 100, beta: 0, Ja: 15000 },
    },
    {
      label: 'Ja = 0 — sans la charge',
      note: "Sans l'inertie de l'antenne : J = Jm = 0,005, le moteur devient 3× plus rapide (τ = 0,01 s) — montre le poids de Ja/r².",
      values: { alpha: 656, beta: 0, Ja: 0 },
    },
  ],
  build(v: Record<string, number>): SysBuild {
    const alpha = v.alpha ?? 656;
    const beta = v.beta ?? 0;
    const Aamp = v.A ?? 10;
    const Ja = v.Ja ?? 15000;
    const Jm = 0.005,
      r = 1000,
      Ra = 0.5,
      ke = 0.5,
      km = 0.5;

    const J = Jm + Ja / (r * r);
    // Moteur : km/(Ra·J·p + ke·km) — gain 1/ke, τ = Ra·J/(ke·km)
    const tau = (Ra * J) / (ke * km);
    const M = new TF([km], [ke * km, Ra * J]);
    const Mgain = 1 / ke;

    // Boucle tachymétrique autour du moteur : M/(1+β·M)
    const inner = M.feedback(TF.K(beta));
    // FTBO = α·A·inner·(1/r)·(1/p)   (retour unitaire)
    const G = TF.K(alpha * Aamp * (1 / r))
      .series(inner)
      .series(TF.integrator());
    const Grouth = TF.K(Aamp / r)
      .series(inner)
      .series(TF.integrator());

    // FTBF 2ᵉ ordre : ωf, Zf (littéraux du DS)
    const num0 = alpha * Aamp * (1 / r) * Mgain; // 0,5·α (aux valeurs nominales)
    // dénominateur FTBF : p² + (1/τ' )·p + num0·... — reprenons via feedback :
    const T = G.feedback();
    const [c0, c1, c2] = T.den;
    const wf = Math.sqrt(c0 / c2);
    const Zf = c1 / (2 * Math.sqrt(c0 * c2));

    // Erreur de traînage (poursuite Ω₀ = 0,5 rad/s) : εT = Ω₀/Kv
    const Kv = (alpha * Aamp * (1 / r) * Mgain) / (1 + beta * Mgain);
    const epsT = 0.5 / Kv;

    const steps: string[] = [
      `J = Jm + Ja/r² = ${fmtS(Jm)} + ${fmtS(Ja, 0)}/10⁶ = ${fmtS(J)} kg·m² (Ja/r² = ${fmtS(Ja / (r * r))} → ${fmtS((Ja / r / r / J) * 100, 0)} % de J)`,
      `Moteur : Ωm/U = km/(Ra·J·p + ke·km) = ${fmtS(Mgain, 0)}/(1 + ${fmtS(tau)}·p)${Ja === 15000 ? ' — soit 50/(p+25) (donnée du sujet)' : ''}`,
      `Boucle tachymétrique : M/(1+β·M) → le pôle glisse de −${fmtS(1 / tau, 1)} à −${fmtS((1 + beta * Mgain) / tau, 1)} rad/s`,
      `FTBO = 0,5·α/[p·(p+25+50·β)] (aux valeurs nominales) — classe 1`,
      `FTBF : ωf = √(0,5α) = ${fmtS(wf, 1)} rad/s ; Zf = (25+50β)/(2ωf) = ${fmtS(Zf)} `,
      `εT (poursuite 0,5 rad/s) = 25·(1+2β)/α = ${fmtS(epsT)} rad`,
    ];

    const outputs = [
      { label: 'J = Jm + Ja/r²', value: `${fmtS(J)} kg·m²` },
      { label: 'Moteur — gain', value: `${fmtS(Mgain, 1)}` },
      { label: 'Moteur — τ', value: `${fmtS(tau)} s` },
      { label: 'FTBF — ωf', value: `${fmtS(wf, 1)} rad/s` },
      { label: 'FTBF — Zf (m)', value: fmtS(Zf) },
      { label: 'Keq', value: `${fmtS(Kv)} s⁻¹` },
      { label: 'εT — poursuite 0,5 rad/s', value: `${fmtS(epsT)} rad${epsT > 0.02 ? ' (> 0,02 : non conforme)' : ' ✓ (≤ 0,02)'}` },
    ];

    const warns: string[] = [];
    if (beta === 0 && epsT > 0.02)
      warns.push(
        "Sans correction (β = 0), l'exigence εT ≤ 0,02 rad est incompatible avec tr5% minimal — c'est la question E3 du DS : il faut le retour tachymétrique.",
      );
    if (Zf < 0.35) warns.push(`Zf = ${fmtS(Zf)} : boucle très peu amortie — dépassements importants (voir onglet Temporel).`);

    return { G, Grouth, steps, outputs, warns };
  },
};
