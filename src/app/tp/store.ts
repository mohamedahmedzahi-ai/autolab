/**
 * AutoLab — Mode TP (ÉTAPE 7) : persistance de la progression en localStorage.
 * Une entrée par item (relevé ou QCM), clé "tp:step:item".
 * Vérifications à faire côté client uniquement (guard typeof window).
 */
import type { TP } from '@/lib/tp';

export interface TPSaved {
  /** Réponse d'un relevé (texte saisi, virgule française acceptée). */
  a?: string;
  /** Index du choix d'un QCM. */
  c?: number;
  /** Item validé. */
  ok?: boolean;
  /** Nombre d'essais. */
  n?: number;
  /** Solution révélée (l'item n'est plus validé mais tout est affiché). */
  rev?: boolean;
}

export type TPStore = Record<string, TPSaved>;

export const TP_KEY = 'autolab-tp-v1';

export function tpKey(tpId: string, stepId: string, itemId: string): string {
  return `${tpId}:${stepId}:${itemId}`;
}

export function loadTPStore(): TPStore {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(TP_KEY);
    return raw ? (JSON.parse(raw) as TPStore) : {};
  } catch {
    return {};
  }
}

export function saveTPStore(s: TPStore): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(TP_KEY, JSON.stringify(s));
  } catch {
    /* quota / mode privé : ignorer */
  }
}

/** Score d'un TP sur un store : items validés / total. */
export function tpScore(tp: TP, store: TPStore): { ok: number; total: number; seen: number } {
  let ok = 0;
  let total = 0;
  let seen = 0;
  for (const st of tp.steps) {
    for (const r of st.rows ?? []) {
      total++;
      const e = store[tpKey(tp.id, st.id, r.id)];
      if (e?.ok) ok++;
      if (e && (e.ok || e.rev || e.n)) seen++;
    }
    if (st.qcm) {
      total++;
      const e = store[tpKey(tp.id, st.id, 'qcm')];
      if (e?.ok) ok++;
      if (e && (e.ok || e.rev || e.c !== undefined)) seen++;
    }
  }
  return { ok, total, seen };
}

/** Parse une réponse numérique française (« 29,6 » ou « 29.6 » ou « 1 2166 »). */
export function parseFr(s: string): number {
  const t = s.replace(/[\s\u00a0]/g, '').replace(',', '.');
  if (!t) return NaN;
  return parseFloat(t);
}

export function fmtFr(x: number, dec = 2): string {
  if (!isFinite(x)) return '∞';
  return x.toFixed(dec).replace('.', ',');
}
