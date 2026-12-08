'use client';

/**
 * AutoLab — Portail des TP (ÉTAPE 7) : les 4 fascicules guidés.
 * Progression conservée en localStorage (naviguer entre le TP et les
 * systèmes ne perd rien).
 */
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { TPS } from '@/lib/tp';
import { loadTPStore, tpScore } from './store';
import type { TPStore } from './store';

const EMOJI: Record<string, string> = { tp1: '⚙️', tp2: '📡', tp3: '⚓', tp4: '🛠️' };

export default function TpPortalPage() {
  const [store, setStore] = useState<TPStore>({});

  useEffect(() => {
    setStore(loadTPStore());
  }, []);

  return (
    <main className="container">
      <div style={{ paddingTop: 28 }}>
        <h1 style={{ fontSize: 26, margin: '0 0 6px' }}>Mode TP — fascicules guidés</h1>
        <p className="muted" style={{ margin: '0 0 8px', maxWidth: 820 }}>
          Quatre manipulations guidées, comme en TP avec D_Syn — mais ici vous
          manipulez les vrais systèmes du cours : chaque consigne pointe vers
          l’onglet exact du simulateur, chaque relevé est <b>vérifié
          automatiquement</b> par le moteur (mêmes formules que les onglets), et
          le compte-rendu se remplit tout seul, prêt à imprimer.
        </p>
        <div className="preset-row" style={{ marginBottom: 4 }}>
          <span className="pill accent">Vérification automatique</span>
          <span className="pill good">Valeurs des TD/DS/annales</span>
          <span className="pill">Progression sauvegardée</span>
          <span className="pill">🖨 Compte-rendu PDF</span>
        </div>
      </div>

      <div className="grid cols-2" style={{ marginTop: 18 }}>
        {TPS.map((tp) => {
          const s = tpScore(tp, store);
          const pct = s.total ? Math.round((s.ok / s.total) * 100) : 0;
          return (
            <Link
              key={tp.id}
              href={`/tp/${tp.id}`}
              className="card tp-card"
              style={{ textDecoration: 'none', color: 'inherit' }}
            >
              <div className="tp-step-head">
                <span className="tp-num tp-num-big">{tp.numero}</span>
                <div>
                  <h3 style={{ margin: 0 }}>
                    {EMOJI[tp.id] ?? '🔬'} {tp.titre}
                  </h3>
                  <p className="muted" style={{ margin: '2px 0 0', fontSize: 13 }}>{tp.sous}</p>
                </div>
              </div>
              <div className="preset-row" style={{ marginTop: 10 }}>
                <span className="pill">{tp.duree}</span>
                <span className="pill">{tp.steps.length} manipulations</span>
                {tp.scenario ? (
                  <span className="pill warn" title={tp.source}>système « scénario »</span>
                ) : (
                  <span className="pill good" title={tp.source}>paramètres attestés</span>
                )}
              </div>
              <p className="muted" style={{ margin: '10px 0 8px', fontSize: 13, minHeight: 60 }}>
                {tp.objectifs[0]}
              </p>
              <div className="tp-progress">
                <div className="tp-progress-bar" style={{ width: `${pct}%` }} />
              </div>
              <p className="muted" style={{ margin: '6px 0 0', fontSize: 12.5 }}>
                {s.ok} / {s.total} items validés{pct === 100 ? ' — TP terminé ★' : ''}
              </p>
            </Link>
          );
        })}
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h3>Comment travailler un TP</h3>
        <ol style={{ margin: '8px 0 0', paddingLeft: 20, lineHeight: 1.8, fontSize: 14 }}>
          <li>
            Chaque manipulation a son bouton <b>▶ Ouvrir la manipulation</b> : il
            ouvre l’onglet exact du système (Chaîne, Temporel, Bode, Routh,
            Correcteur, 3D…) avec le réglage indiqué à appliquer.
          </li>
          <li>
            Relevez la valeur demandée (ou calculez-la à la main, façon DS) puis
            saisissez-la — la virgule française est acceptée. Le moteur
            recalcule la valeur attendue avec les mêmes formules que l’onglet :
            elle doit tomber juste.
          </li>
          <li>
            Après deux essais vous pouvez révéler la solution : le corrigé
            détaillé (formule + source TD/DS) s’affiche.
          </li>
          <li>
            Le <b>compte-rendu</b> en bas de chaque TP se remplit au fil de
            l’eau : réponses, valeurs attendues, verdicts — <b>🖨 Imprimer /
            PDF</b> donne une copie propre sur papier clair.
          </li>
        </ol>
        <p className="muted" style={{ margin: '10px 0 0', fontSize: 13 }}>
          Ordre conseillé : TP1 (moteur CC) → TP2 (correcteur P) → TP3 (I et PI)
          → TP4 (PID). Progression conservée dans le navigateur.
        </p>
      </div>
    </main>
  );
}
