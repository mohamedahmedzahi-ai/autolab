/**
 * AutoLab — Galerie des systèmes du cours (ÉTAPE 3).
 * Les 8 systèmes du cours (fil rouge + capsuleuse), avec paramètres réels des
 * TD/DS/annales de Pr. Chatti (badge « scénario » sinon).
 */
import Link from 'next/link';
import { SYSTEMS } from '@/lib/systems';

export const metadata = {
  title: 'Systèmes — AutoLab',
  description: 'Les 8 systèmes du cours d’Automatique Continue de Pr. Chatti : antenne, suiveur solaire, radar, moteur CC, soufflerie, capsuleuse, navire, pilote automatique.',
};

export default function SystemesPage() {
  return (
    <main className="container">
      <div style={{ paddingTop: 28 }}>
        <h1 style={{ fontSize: 26, margin: 0 }}>Systèmes du cours</h1>
        <p className="muted" style={{ margin: '6px 0 4px', maxWidth: 760, lineHeight: 1.6 }}>
          Les 8 systèmes du cours de Pr. Chatti — antenne, suiveur solaire, radar, moteur CC, navire,
          airbus/drone, soufflerie et capsuleuse (deux systèmes bien distincts). Chaque système est préchargé avec les
          <strong> vrais paramètres des TD, DS et annales</strong> (source affichée), des presets de questions
          d&rsquo;examen, et toutes les analyses du Studio FTBO : chaîne, Bode, Nyquist, Black, Routh, temporel, précision.
        </p>
      </div>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))',
          gap: 14,
          marginTop: 18,
        }}
      >
        {SYSTEMS.map((s) => (
          <Link
            key={s.id}
            href={`/systemes/${s.id}`}
            className="card"
            style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: 26 }}>{s.emoji}</span>
              <div>
                <h3 style={{ margin: 0, fontSize: 16.5 }}>{s.name}</h3>
                <span className="muted" style={{ fontSize: 12 }}>
                  {s.famille}
                </span>
              </div>
            </div>
            <p style={{ margin: '10px 0 10px', fontSize: 13, lineHeight: 1.55 }}>{s.tagline}</p>
            <div className="preset-row" style={{ marginTop: 'auto' }}>
              {s.real === true ? (
                <span className="pill good" style={{ fontSize: 11 }}>
                  ✔ Paramètres attestés
                </span>
              ) : (
                <span className="pill warn" style={{ fontSize: 11 }}>
                  scénario
                </span>
              )}
              <span className="pill" style={{ fontSize: 11 }}>
                {s.presets.length} presets
              </span>
              <span className="pill" style={{ fontSize: 11, marginLeft: 'auto' }}>
                ouvrir →
              </span>
            </div>
          </Link>
        ))}
      </div>

      <div className="card" style={{ marginTop: 18 }}>
        <h3>D&rsquo;où viennent ces paramètres ?</h3>
        <table className="data" style={{ marginTop: 8 }}>
          <tbody>
            {SYSTEMS.map((s) => (
              <tr key={s.id}>
                <th style={{ whiteSpace: 'nowrap' }}>
                  {s.emoji} {s.name}
                </th>
                <td className="muted" style={{ fontSize: 12.5 }}>
                  {s.source}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted" style={{ margin: '10px 0 0', fontSize: 12.5 }}>
          Règle du projet : chaque paramètre « réel » trace sa source (DS, TD, corrigé officiel) ; les systèmes sans
          annale chiffrée (navire, airbus/drone) sont explicitement badgés « scénario » — structure attestée, valeurs
          plausibles non attestées.
        </p>
      </div>
    </main>
  );
}
