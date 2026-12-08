/**
 * AutoLab — Types de la couche 3D (ÉTAPE 4).
 * La scène est PILOTÉE PAR LE CALCUL : le composant de lecture (sim3d.tsx)
 * simule la FTBF (moteur d'Automatique) et pousse un SimState à chaque image ;
 * chaque scène 3D traduit physiquement ce SimState (angle, vitesse, altitude…).
 */
import type * as THREE from 'three';

/** État poussé vers la scène 3D à chaque frame (valeurs PHYSIQUES, unités SI). */
export interface SimState {
  /** temps simulé (s). */
  t: number;
  /** sortie du système (rad, rad/s, °C, m…). */
  y: number;
  /** consigne (même unité que y). */
  yd: number;
  /** erreur ε = yd − y. */
  e: number;
  /** lecture en cours (faux : figé). */
  playing: boolean;
}

/** Scène 3D d'un système : groupe racine + update par frame. */
export interface SceneHandle {
  root: THREE.Object3D;
  /** Appelé à chaque frame avec l'état de la simulation. */
  update(s: SimState, dt: number): void;
  /** Position caméra initiale (par défaut [6, 4, 8]). */
  cameraPos?: [number, number, number];
  /** Cible caméra initiale (par défaut [0, 1, 0]). */
  cameraTarget?: [number, number, number];
  dispose?(): void;
}

/** Réglage de la consigne dans l'onglet 3D (unité d'affichage). */
export interface ConsigneSpec {
  label: string;
  unit: string;
  min: number;
  max: number;
  step: number;
  def: number;
}

/** Spéc 3D complète d'un système (enregistrée dans scenes/index.ts). */
export interface SceneSpec {
  /** Fabrique la scène. */
  build(): SceneHandle;
  consigne: ConsigneSpec;
  /** true : consigne et sortie affichées en degrés (sim interne en rad). */
  deg?: boolean;
  /** Étiquette de la sortie (θ, α, Ω, θe, ψ, h). */
  outLabel: string;
  /** Unité de la sortie pour l'affichage. */
  outUnit: string;
  /** Légende : ce qu'il faut regarder dans la scène. */
  legend: string[];
  /** Durée de lecture par défaut (s) pour tMax simulé. */
  playDuration?: number;
}
