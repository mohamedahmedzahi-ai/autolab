'use client';

/**
 * AutoLab — Onglet « Étude complète » (ÉTAPE 6)
 * 1 clic → l'étude structurée du système, façon DS corrigé, rendue sur un
 * « papier » clair (contraste avec le labo sombre) : modélisation,
 * temporel, précision, Routh, Bode/Nyquist/Black, correcteur, synthèse.
 * Bouton Imprimer / PDF (feuille de style @media print).
 */
import { useMemo, useState } from 'react';
import type { TF } from '@/lib/engine/tf';
import type { CorrecteurState } from '@/lib/engine/correcteur';
import { genererEtude } from '@/lib/etude';
import type { EtudeBlock, EtudePlotSpec, EtudeRouthData } from '@/lib/etude';
import Plot from '@/lib/components/Plot';
import type { SysModule } from '@/lib/systems/types';

export interface EtudeTabProps {
  sys?: SysModule;
  values?: Record<string, number>;
  /** FTBO courante (correcteur appliqué). */
  G: TF;
  /** FTBO sans correcteur (avant/après). */
  G0?: TF;
  /** Boucle pour Routh : D = 1 + K·Grouth. */
  Grouth?: TF;
  /** Gain de boucle courant. */
  K?: number;
  corr?: CorrecteurState;
}

/** Ce que le générateur produit (écran d'accueil de l'onglet). */
const ETAPES: { n: string; t: string; d: string }[] = [
  { n: '1', t: 'Modélisation', d: 'FTBO, FTBF, forme canonique, pôles/zéros, carte des pôles' },
  { n: '2', t: 'Temporel', d: 'réponse indicielle, régime, D%, t₁, Tp, t_r 5 %' },
  { n: '3', t: 'Précision', d: 'classe, Kp/Kv/Ka, tableau εp/εv/εa' },
  { n: '4', t: 'Stabilité', d: 'tableau de Routh complet, K critique, cas piégés' },
  { n: '5', t: 'Bode', d: 'courbe exacte + asymptotes, mφ, mG, résonance' },
  { n: '6', t: 'Nyquist', d: 'lieu + miroir, point critique, critère du revers' },
  { n: '7', t: 'Black', d: 'abaque iso-modules / iso-phases, lecture directe de T' },
  { n: '8', t: 'Correcteur', d: 'avant / après, εp, D%, marges comparées' },
  { n: '9', t: 'Synthèse', d: 'tableau de verdicts, à retenir, impression PDF' },
];

export function EtudeTab(props: EtudeTabProps) {
  const [phase, setPhase] = useState<'idle' | 'run'>('idle');
  const [revealKey, setRevealKey] = useState(0);

  // L'étude suit en direct les paramètres / le correcteur (recalcul pur, < 100 ms).
  const etude = useMemo(
    () =>
      genererEtude({
        sys: props.sys,
        values: props.values,
        G: props.G,
        G0: props.G0,
        Grouth: props.Grouth,
        K: props.K,
        corr: props.corr,
        date: props.sys ? undefined : new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }),
      }),
    [props.sys, props.values, props.G, props.G0, props.Grouth, props.K, props.corr],
  );

  if (phase === 'idle') {
    return (
      <div className="card">
        <h3>⚡ Étude complète — un seul clic</h3>
        <p className="muted" style={{ margin: '6px 0 14px' }}>
          Génère l&apos;étude structurée du système, façon DS corrigé : modélisation, réponses,
          précision, stabilité, analyse harmonique, correcteur et synthèse. L&apos;étude suit
          ensuite en direct les paramètres et le correcteur — et s&apos;imprime en PDF.
        </p>
        <div className="grid cols-3">
          {ETAPES.map((e) => (
            <div key={e.n} className="etude-step" title={e.d}>
              <span className="etude-step-n">{e.n}</span>
              <span>
                <b>{e.t}</b>
                <span className="etude-step-d">{e.d}</span>
              </span>
            </div>
          ))}
        </div>
        <div style={{ marginTop: 16, display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button
            className="btn"
            onClick={() => {
              setPhase('run');
              setRevealKey((k) => k + 1);
            }}
          >
            ⚙ Générer l&apos;étude complète
          </button>
          <span className="pill muted">9 sections · 8 tracés · 1 page imprimable</span>
        </div>
      </div>
    );
  }

  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <div className="preset-row no-print" style={{ margin: 0 }}>
        <button className="btn small" onClick={() => window.print()}>
          🖨 Imprimer / PDF
        </button>
        <button className="btn small ghost" onClick={() => setRevealKey((k) => k + 1)}>
          ↻ Rejouer l&apos;apparition
        </button>
        <span className="pill muted">L&apos;étude suit en direct les paramètres et le correcteur</span>
      </div>

      <article className="etude-paper etude-print" key={revealKey}>
        <header className="etude-head">
          <div className="etude-title-row">
            <h2 className="etude-title">{etude.title}</h2>
            <span className="etude-date">{etude.date}</span>
          </div>
          <p className="etude-subtitle">{etude.subtitle}</p>
          <div className="etude-badges">
            {etude.badges.map((b, i) => (
              <span key={i} className={`pill ${b.tone}`}>
                {b.text}
              </span>
            ))}
          </div>
          <div className="etude-donnees">
            <table className="data">
              <tbody>
                <tr>
                  <th>Données</th>
                  {etude.donnees.map((d) => (
                    <td key={d.k} className="num" title={d.k}>
                      <span className="etude-dk">{d.k}</span> = {d.v}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <nav className="etude-sommaire no-print">
            {etude.sections.map((s, i) => (
              <a key={s.num} href={`#etude-sec-${i}`}>
                {s.num}. {s.title.split('—')[0].trim()}
              </a>
            ))}
          </nav>
        </header>

        {etude.sections.map((s, i) => (
          <section key={s.num} id={`etude-sec-${i}`} className="etude-sec etude-reveal" style={{ animationDelay: `${i * 90}ms` }}>
            <h3 className="etude-sec-title">
              <span className="etude-secnum">{s.num}</span>
              {s.title}
            </h3>
            {s.blocks.map((b, j) => (
              <EtudeBlockView key={j} b={b} />
            ))}
          </section>
        ))}
      </article>
    </div>
  );
}

/* ===================== Rendu des blocs ===================== */

function EtudeBlockView({ b }: { b: EtudeBlock }) {
  switch (b.kind) {
    case 'p':
      return <p className="etude-p">{b.text}</p>;
    case 'list':
      return (
        <ul className="etude-list">
          {b.items.map((t, i) => (
            <li key={i}>{t}</li>
          ))}
        </ul>
      );
    case 'formula':
      return <div className="formula etude-formula">{b.text}</div>;
    case 'kv':
      return (
        <table className="data etude-kv">
          <tbody>
            {b.caption && (
              <tr className="etude-kv-caption">
                <th colSpan={2}>{b.caption}</th>
              </tr>
            )}
            {b.rows.map((r) => (
              <tr key={r.k}>
                <th>{r.k}</th>
                <td className="num">{r.v}</td>
              </tr>
            ))}
          </tbody>
        </table>
      );
    case 'table':
      return (
        <table className="data etude-table">
          <thead>
            <tr>
              {b.head.map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {b.rows.map((r, i) => (
              <tr key={i} className={i === b.hiRow ? 'hi' : undefined}>
                {r.map((c, j) => (
                  <td key={j} className={j === 0 ? undefined : 'num'}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      );
    case 'pill':
      return (
        <div className="etude-pills">
          <span className={`pill ${b.tone}`}>{b.text}</span>
        </div>
      );
    case 'pills':
      return (
        <div className="etude-pills">
          {b.pills.map((p, i) => (
            <span key={i} className={`pill ${p.tone}`}>
              {p.text}
            </span>
          ))}
        </div>
      );
    case 'routh':
      return <RouthTable data={b.data} />;
    case 'plot':
      return <EtudePlotView p={b.plot} />;
  }
}

/** Tableau de Routh — 1ʳᵉ colonne colorée (vert/rouge/ε), cas piégés surlignés. */
function RouthTable({ data }: { data: EtudeRouthData }) {
  const maxCols = Math.max(...data.rows.map((r) => r.coeffs.length), 1);
  return (
    <div>
      <table className="data etude-routh">
        <tbody>
          {data.rows.map((row, i) => (
            <tr key={i}>
              <th style={{ whiteSpace: 'nowrap' }}>{row.label}</th>
              {Array.from({ length: maxCols }).map((_, j) => {
                const v = row.coeffs[j];
                if (v === undefined) return <td key={j} />;
                const abs = Math.abs(v);
                const txt = abs < 1e-5 ? 'ε' : abs >= 1e4 ? v.toExponential(1) : fmtR(v);
                const color = j !== 0 ? 'inherit' : abs < 1e-5 ? '#9a6700' : v > 0 ? '#047857' : '#dc2626';
                return (
                  <td key={j} className="num" style={{ color, fontWeight: j === 0 ? 700 : 400 }}>
                    {txt}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="etude-p muted-paper">{data.message}</p>
    </div>
  );
}

function fmtR(v: number): string {
  return v.toFixed(3).replace(/\.?0+$/, '').replace('.', ',');
}

/** Tracé du rapport : caption + <Plot> + légende. */
function EtudePlotView({ p }: { p: EtudePlotSpec }) {
  return (
    <figure className="etude-fig">
      <div className="plot-caption">
        <span>{p.caption}</span>
      </div>
      <Plot
        width={p.width ?? 720}
        height={p.height ?? 280}
        xLog={p.xLog}
        keepAspect={p.keepAspect}
        xMin={p.xMin}
        xMax={p.xMax}
        yMin={p.yMin}
        yMax={p.yMax}
        xLabel={p.xLabel}
        yLabel={p.yLabel}
        series={p.series}
        refLines={p.refLines ?? []}
        markers={p.markers ?? []}
        xTicksValues={p.xTicksValues}
      />
      {p.legend && (
        <div className="plot-caption etude-legend">
          {p.legend.map((l) => (
            <span key={l.text}>
              <span className="legend-dot" style={{ background: l.color }} /> {l.text}
            </span>
          ))}
        </div>
      )}
    </figure>
  );
}
