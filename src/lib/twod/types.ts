/**
 * AutoLab — Types de la couche 2D (miroir de lib/three, en Canvas 2D).
 * La scène 2D est PILOTÉE PAR LE CALCUL, exactement comme la 3D : le composant
 * de lecture simule la FTBF et pousse un SimState à chaque image ; chaque
 * scène 2D traduit physiquement cet état (angle, vitesse, température…).
 * SimState est partagé avec la couche 3D (import de type seul, sans three).
 */
import type { SimState } from '../three/types';

/** Fonction de rendu d'une image, créée par une fabrique (état dans la fermeture). */
export type Draw2D = (
  ctx: CanvasRenderingContext2D,
  /** État de la simulation (unités SI). */
  s: SimState,
  /** Temps réel écoulé depuis l'image précédente (s, borné). */
  dt: number,
  /** Largeur du canvas (px CSS). */
  w: number,
  /** Hauteur du canvas (px CSS). */
  h: number,
) => void;

/** Scène 2D d'un système : fabrique la fonction de rendu (état frais par montage). */
export type Scene2D = {
  /** Fabrique le painter (état d'animation dans la fermeture). */
  build(): Draw2D;
  /** Sous-titre du schéma (ce que l'on regarde). */
  caption: string;
};
