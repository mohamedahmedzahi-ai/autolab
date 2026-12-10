/**
 * AutoLab — Portail « Étude complète » (ÉTAPE 6)
 * Le générateur vit dans le workspace de chaque système (onglet « Étude ★ »,
 * lien profond ?tab=etude) et dans le Studio FTBO. Cette page présente
 * le principe et mène aux 8 systèmes.
 */
import Link from 'next/link';
import { SYSTEMS } from '@/lib/systems';

const ETAPES = [
  { n: 'I', t: 'Modélisation', d: 'FTBO, FTBF, forme canonique, pôles/zéros, carte des pôles' },
  { n: 'II', t: 'Temporel', d: 'réponse indicielle, régime, D%, t₁, Tp, t_r 5 %' },
  { n: 'III', t: 'Précision', d: 'classe, Kp/Kv/Ka, tableau εp/εv/εa du cours' },
  { n: 'IV', t: 'Stabilité', d: 'tableau de Routh complet, K critique, cas piégés' },
  { n: 'V', t: 'Harmonique', d: 'Bode exact + asymptotes, marges, Nyquist, Black' },
  { n: 'VI', t: 'Correcteur', d: 'avant/après C(p), εp, D%, marges comparées' },
  { n: 'VII', t: 'Synthèse', d: 'tableau de verdicts, points à retenir' },
];

export default function EtudePage() {
  return (
    <main className="container">
      <div style={{ paddingTop: 28 }}>
        <h1 style={{ fontSize: 26, margin: '0 0 6px' }}>Étude complète — le générateur</h1>
        <p className="muted" style={{ margin: '0 0 8px', maxWidth: 780 }}>
          Un clic, et l&apos;étude structurée du système s&apos;écrit toute seule, façon DS corrigé :
          les 7 sections ci-dessous, recalculées par le moteur (mêmes formules que le cours),
          sur un « papier » imprimable en PDF. L&apos;étude suit ensuite en direct les paramètres,
          les presets et le correcteur.
        </p>
        <div className="preset-row" style={{ marginBottom: 4 }}>
          <span className="pill accent">1 clic → 7 sections · 8 tracés</span>
          <span className="pill good">Valeurs des TD/DS/annales</span>
          <span className="pill warn">Suit correcteur et paramètres en direct</span>
          <span className="pill">🖨 Impression PDF</span>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>Ce que contient l&apos;étude générée</h3>
        <div className="grid cols-3" style={{ marginTop: 10 }}>
          {ETAPES.map((e) => (
            <div key={e.n} className="etude-step">
              <span className="etude-step-n">{e.n}</span>
              <span>
                <b>{e.t}</b>
                <span className="etude-step-d">{e.d}</span>
              </span>
            </div>
          ))}
        </div>
        <p className="muted" style={{ margin: '12px 0 0' }}>
          Chaque section reprend la méthode du cours : formules littérales avant les valeurs
          (D% = 100·e^(−πm/√(1−m²)), mφ = 180° + φ(ω₀dB), tableau de Routh avec cas piégés…),
          courbes exactes + asymptotes, et verdicts ✓ / ⚠ / ✗.
        </p>
      </div>

      <div className="card">
        <h3>Choisir un système</h3>
        <p className="muted" style={{ margin: '4px 0 10px' }}>
          L&apos;étude s&apos;ouvre directement sur l&apos;onglet « Étude ★ » du système choisi
          (ou sur <Link href="/studio">le Studio FTBO</Link> pour une FTBO composée à la main).
        </p>
        <div className="preset-row">
          {SYSTEMS.map((s) => (
            <Link
              key={s.id}
              href={`/systemes/${s.id}?tab=etude`}
              className="btn small ghost"
              style={{ textDecoration: 'none' }}
            >
              {s.emoji} {s.name}
            </Link>
          ))}
        </div>
      </div>

      <div className="card">
        <h3>Comment ça marche ?</h3>
        <p className="muted" style={{ margin: '4px 0 0' }}>
          Le générateur n&apos;écrit rien d&apos;avance : il appelle le moteur mathématique
          AutoLab (polynômes, Durand-Kerner, RK4 à pas borné, Routh, abaques) sur la FTBO
          courante du système, puis assemble les résultats — les mêmes calculs que les onglets
          Bode, Nyquist, Black, Routh, Temporel et Précision, mis en page comme une copie
          corrigée. Le bouton « 🖨 Imprimer / PDF » ne fait qu&apos;appeler l&apos;impression du
          navigateur : la feuille de style d&apos;impression isole le papier.
        </p>
      </div>
    </main>
  );
}
