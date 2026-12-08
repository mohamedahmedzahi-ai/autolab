/**
 * AutoLab — layout du segment dynamique /tp/[id].
 *
 * generateStaticParams pré-rend les 4 fascicules TP pour l'export statique
 * (ÉTAPE 8) ; le fascicule (page.tsx, composant client) reste inchangé.
 */
import type { ReactNode } from 'react';
import { TPS } from '@/lib/tp';

export function generateStaticParams() {
  return TPS.map((t) => ({ id: t.id }));
}

export default function TpLayout({ children }: { children: ReactNode }) {
  return children;
}
