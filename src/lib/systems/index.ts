/**
 * AutoLab — Registre des 8 systèmes du cours (ÉTAPE 3).
 * Les systèmes fil rouge du Plan d'Études (Annexe B) + la capsuleuse (sujet
 * complet réel) — soufflerie et capsuleuse sont deux systèmes DISTINCTS.
 * Chaque module trace sa source ; badge « scénario » si les valeurs ne sont pas attestées.
 */
import type { SysModule } from './types';
import { antenne } from './antenne';
import { pv } from './pv';
import { radar } from './radar';
import { mcc } from './mcc';
import { soufflerie } from './soufflerie';
import { capsuleuse } from './capsuleuse';
import { navire } from './navire';
import { airbus } from './airbus';

export const SYSTEMS: SysModule[] = [antenne, pv, radar, mcc, soufflerie, capsuleuse, navire, airbus];

export function getSystem(id: string): SysModule | undefined {
  return SYSTEMS.find((s) => s.id === id);
}

export type { SysModule, SysParam, SysPreset, SysBuild, SysChain } from './types';
