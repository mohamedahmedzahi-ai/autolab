/**
 * AutoLab — Précision : erreurs statiques
 * Tableau du cours (classe α de la FTBO canonique G = K/p^α · F(p), F(0)=1) :
 *   classe 0 : εp = 1/(1+K), εv = ∞, εa = ∞
 *   classe 1 : εp = 0,      εv = 1/K, εa = ∞
 *   classe 2 : εp = 0,      εv = 0,   εa = 1/K
 * (perturbation en échelon → 0 ; erreur sur Dirac → 0)
 * Automatique Continue — cours de Pr. Chatti (INSAT)
 */

export type Classe = 0 | 1 | 2;

export interface ErreursStatiques {
  classe: Classe;
  /** Erreur de position εp (échelon). null = ∞. */
  ep: number | null;
  /** Erreur de vitesse εv (rampe). null = ∞. */
  ev: number | null;
  /** Erreur d'accélération εa (parabole). null = ∞. */
  ea: number | null;
}

export function erreurTable(classe: Classe, K: number): ErreursStatiques {
  switch (classe) {
    case 0:
      return { classe, ep: 1 / (1 + K), ev: null, ea: null };
    case 1:
      return { classe, ep: 0, ev: 1 / K, ea: null };
    case 2:
      return { classe, ep: 0, ev: 0, ea: 1 / K };
  }
}

/** Affiche un nombre ou ∞. */
export function epsStr(v: number | null): string {
  if (v === null) return '∞';
  if (v === 0) return '0';
  const r = Math.round(v * 10000) / 10000;
  return String(r);
}
