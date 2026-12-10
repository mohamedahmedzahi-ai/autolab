/**
 * AutoLab — Registre des scènes 2D (miroir de lib/three/scenes).
 * Chaque système du cours a sa vue 2D animée ; l'onglet « 2D » du workspace
 * construit celle-ci et la pilote avec la FTBF du système — même SimState,
 * même lecture, rendu Canvas 2D (images animées façon schéma de cours).
 */
import type { Scene2D } from '../types';
import { pvScene2D } from './pv';
import { antenneScene2D } from './antenne';
import { radarScene2D } from './radar';
import { mccScene2D } from './mcc';
import { soufflerieScene2D } from './soufflerie';
import { capsuleuseScene2D } from './capsuleuse';
import { navireScene2D } from './navire';
import { airbusScene2D } from './airbus';

export const SCENES_2D: Record<string, Scene2D> = {
  pv: pvScene2D,
  antenne: antenneScene2D,
  radar: radarScene2D,
  mcc: mccScene2D,
  soufflerie: soufflerieScene2D,
  capsuleuse: capsuleuseScene2D,
  navire: navireScene2D,
  airbus: airbusScene2D,
};
