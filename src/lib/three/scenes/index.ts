/**
 * AutoLab — Registre des scènes 3D (ÉTAPE 4).
 * Chaque système du cours a sa scène ; l'onglet « 3D » du workspace
 * construit celle-ci et la pilote avec la FTBF du système.
 */
import type { SceneSpec } from '../types';
import { pvScene } from './pv';
import { antenneScene } from './antenne';
import { radarScene } from './radar';
import { mccScene } from './mcc';
import { soufflerieScene } from './soufflerie';
import { capsuleuseScene } from './capsuleuse';
import { navireScene } from './navire';
import { airbusScene } from './airbus';

export const SCENES: Record<string, SceneSpec> = {
  pv: pvScene,
  antenne: antenneScene,
  radar: radarScene,
  mcc: mccScene,
  soufflerie: soufflerieScene,
  capsuleuse: capsuleuseScene,
  navire: navireScene,
  airbus: airbusScene,
};
