/**
 * AutoLab — layout du segment dynamique /systemes/[id].
 *
 * generateStaticParams pré-rend les 8 systèmes pour l'export statique
 * (ÉTAPE 8) ; le workspace (page.tsx, composant client) reste inchangé :
 * chaque page est rendue une fois par id, puis `use(params)` résout côté
 * client au chargement.
 */
import type { ReactNode } from 'react';
import { SYSTEMS } from '@/lib/systems';

export function generateStaticParams() {
  return SYSTEMS.map((s) => ({ id: s.id }));
}

export default function SystemesLayout({ children }: { children: ReactNode }) {
  return children;
}
