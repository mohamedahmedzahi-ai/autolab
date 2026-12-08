/**
 * AutoLab — Systèmes du cours (ÉTAPE 3)
 * Chaque système est un module : métadonnées, paramètres physiques RÉELS
 * (source TD/DS/annales tracée), équations, chaîne → FTBO, presets.
 * Règle : aucune donnée inventée sans badge « scénario ».
 */
import type { TF } from '../engine/tf';

/** Un paramètre réglable (panneau de gauche des pages système). */
export interface SysParam {
  key: string;
  label: string; // « Amplificateur A »
  unit: string; // « V/V », « s »…
  min: number;
  max: number;
  step: number;
  /** Le paramètre est le gain de boucle (pilote l'onglet Routh). */
  isGain?: boolean;
}

/** Un preset = un jeu de valeurs + sa source (question du DS/TD). */
export interface SysPreset {
  label: string;
  note: string; // source + ce que le preset réalise
  values: Record<string, number>;
}

/** Bloc dessiné dans la chaîne fonctionnelle. */
export interface ChainBlock {
  label: string; // « T₁(p) »
  sub?: string; // « moteur »
}

/** Chaîne fonctionnelle générique (rendu SVG commun). */
export interface SysChain {
  input: string; // grandeur de consigne, ex. « α_d »
  inputSub?: string; // « k·α_d » après le potentiomètre de consigne
  output: string; // grandeur de sortie, ex. « α »
  blocks: ChainBlock[]; // chaîne directe (après le comparateur)
  feedback?: ChainBlock; // retour (unitaire si absent)
  /** Perturbation entrant sur un sommateur placé après blocks[at]. */
  sumIn?: { label: string; sign: '−' | '+'; at: number };
  /** Boucle interne (retour tachymétrique…) au-dessus de blocks[from..to]. */
  inner?: { label: string; from: number; to: number };
}

/** Résultat du calcul d'un système pour un jeu de paramètres. */
export interface SysBuild {
  /** FTBO complète (retour unitaire : FTBF = G/(1+G)). */
  G: TF;
  /** FTBO à gain de boucle = 1 (pour l'onglet Routh : D(p) = 1 + K·G₀(p)). */
  Grouth: TF;
  /** Étapes de calcul littérales + numériques (affichées). */
  steps: string[];
  /** Valeurs calculées en direct (tableau de lecture). */
  outputs: { label: string; value: string }[];
  /** Avertissements pédagogiques éventuels. */
  warns?: string[];
}

export interface SysModule {
  id: string;
  name: string;
  emoji: string;
  famille: string; // « Asservissement de position »
  tagline: string;
  /** Source des paramètres (tracée). */
  source: string;
  /** true = paramètres attestés TD/DS/annales ; 'scénario' = hors annales. */
  real: true | 'scénario';
  description: string[];
  equations: { label: string; eq: string }[];
  chain: SysChain;
  params: SysParam[];
  defaults: Record<string, number>;
  presets: SysPreset[];
  build(v: Record<string, number>): SysBuild;
}

/** Formatage nombre → chaîne française (virgule). */
export function fmtS(x: number, d = 3): string {
  if (!isFinite(x)) return '∞';
  if (Math.abs(x) >= 1e5 || (Math.abs(x) < 1e-3 && x !== 0)) {
    return x.toExponential(2).replace('.', ',').replace('e+', '·10^').replace('e-', '·10^−');
  }
  return x.toFixed(d).replace('.', ',').replace(/0+$/, '').replace(/,$/, '');
}

/** Nombre de décimales adapté au pas d'un slider. */
export function stepDecimals(step: number): number {
  const s = Math.max(1e-6, step);
  return Math.max(0, Math.ceil(-Math.log10(s)) + 1);
}
