'use client';

/**
 * AutoLab — Onglet « Chaîne » des pages système :
 * chaîne fonctionnelle générique (SVG) + équations + étapes de calcul + valeurs.
 */
import type { SysModule, SysBuild, SysChain } from '@/lib/systems/types';
import { fmtC } from '@/lib/engine/complex';

/* ============ Chaîne fonctionnelle (SVG générique) ============ */
const BW = 104; // largeur d'un bloc
const BH = 44; // hauteur d'un bloc
const GAP = 34; // entre blocs
const SUM_R = 9;

export function ChainDiagram({ chain, pre }: { chain: SysChain; pre?: { label: string; sub?: string } }) {
  const n = chain.blocks.length + (pre ? 1 : 0);
  const shift = pre ? 1 : 0; // les indices inner/sumIn de la chaîne d'origine
  const x0 = 66; // comparateur
  const width = x0 + 24 + n * (BW + GAP) + 30;
  const midY = 64;
  const fbY = midY + 58;
  const height = 150;
  const topY = midY - BH / 2; // haut des blocs

  const blockX = (i: number) => x0 + 24 + i * (BW + GAP) + GAP / 2;
  const blockCX = (i: number) => blockX(i) + BW / 2;
  const outX = x0 + 24 + n * (BW + GAP) + GAP / 2;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      style={{ width: '100%', maxWidth: 940, display: 'block', color: 'var(--text)' }}
      role="img"
      aria-label="Chaîne fonctionnelle"
    >
      <defs>
        <marker id="ar" markerWidth="7" markerHeight="7" refX="5.5" refY="3" orient="auto">
          <path d="M0,0 L6,3 L0,6 z" fill="currentColor" />
        </marker>
      </defs>

      {/* entrée */}
      <text x={2} y={midY - 13} fontSize={12} fill="currentColor" fontWeight={600}>
        {chain.input}
      </text>
      {chain.inputSub && (
        <text x={2} y={midY + 15} fontSize={9} fill="var(--muted, #94a3b8)">
          {chain.inputSub}
        </text>
      )}
      <line x1={0} y1={midY - 0} x2={x0 - SUM_R - 3} y2={midY} stroke="currentColor" strokeWidth={1.4} markerEnd="url(#ar)" />

      {/* comparateur */}
      <circle cx={x0} cy={midY} r={SUM_R} fill="none" stroke="currentColor" strokeWidth={1.4} />
      <text x={x0 - 4.5} y={midY - 3} fontSize={10} fill="currentColor">
        +
      </text>
      <text x={x0 + 2} y={midY + 9} fontSize={10} fill="currentColor">
        −
      </text>

      {/* boucle interne (retour tachymétrique) au-dessus */}
      {chain.inner && (
        <>
          {/* si la boucle interne entoure un seul bloc, décaler les attaches pour dessiner une boucle visible */}
          {(() => {
            const same = chain.inner!.from === chain.inner!.to;
            const xTo = blockCX(chain.inner!.to + shift) + (same ? 26 : 0);
            const xFrom = blockCX(chain.inner!.from + shift) - (same ? 26 : 0);
            return (
              <>
                <path
                  d={`M ${xTo} ${topY}
                    C ${xTo} ${topY - 24}, ${xFrom} ${topY - 24}, ${xFrom} ${topY - 3}`}
                  fill="none"
                  stroke="var(--violet, #a78bfa)"
                  strokeWidth={1.5}
                  strokeDasharray="6 4"
                  markerEnd="url(#ar)"
                />
                <text
                  x={(xTo + xFrom) / 2}
                  y={topY - 28}
                  fontSize={10.5}
                  fill="var(--violet, #a78bfa)"
                  textAnchor="middle"
                  fontWeight={600}
                >
                  {chain.inner!.label}
                </text>
              </>
            );
          })()}
        </>
      )}

      {/* sommateur de perturbation */}
      {chain.sumIn && (
        <>
          <circle
            cx={blockX(chain.sumIn.at + 1 + shift) - GAP / 2}
            cy={midY}
            r={SUM_R - 1}
            fill="none"
            stroke="var(--amber, #fbbf24)"
            strokeWidth={1.4}
          />
          <text x={blockX(chain.sumIn.at + 1 + shift) - GAP / 2 - 4} y={midY - 3} fontSize={9} fill="var(--amber, #fbbf24)">
            +
          </text>
          <text x={blockX(chain.sumIn.at + 1 + shift) - GAP / 2 + 1.5} y={midY + 8.5} fontSize={9} fill="var(--amber, #fbbf24)">
            {chain.sumIn.sign}
          </text>
          <line
            x1={blockX(chain.sumIn.at + 1 + shift) - GAP / 2}
            y1={midY - SUM_R - 3}
            x2={blockX(chain.sumIn.at + 1 + shift) - GAP / 2}
            y2={midY - 26}
            stroke="var(--amber, #fbbf24)"
            strokeWidth={1.3}
            markerEnd="url(#ar)"
          />
          <text
            x={blockX(chain.sumIn.at + 1 + shift) - GAP / 2}
            y={midY - 30}
            fontSize={10.5}
            fill="var(--amber, #fbbf24)"
            textAnchor="middle"
            fontWeight={600}
          >
            {chain.sumIn.label}
          </text>
        </>
      )}

      {/* bloc correcteur C(p) en tête de chaîne directe (ÉTAPE 5) */}
      {pre && (
        <g>
          <rect
            x={blockX(0)}
            y={midY - BH / 2}
            width={BW}
            height={BH}
            rx={7}
            fill="rgba(167,139,250,0.10)"
            stroke="var(--violet, #a78bfa)"
            strokeWidth={1.4}
          />
          <text x={blockX(0) + BW / 2} y={midY - 2} fontSize={12} fill="currentColor" textAnchor="middle" fontWeight={650}>
            {pre.label}
          </text>
          <text x={blockX(0) + BW / 2} y={midY + 13} fontSize={8.5} fill="var(--muted, #94a3b8)" textAnchor="middle">
            {pre.sub}
          </text>
          <line x1={x0 + SUM_R} y1={midY} x2={blockX(0) - 3} y2={midY} stroke="currentColor" strokeWidth={1.4} markerEnd="url(#ar)" />
        </g>
      )}

      {/* blocs directs */}
      {chain.blocks.map((b, i) => (
        <g key={i}>
          <rect
            x={blockX(i + shift)}
            y={midY - BH / 2}
            width={BW}
            height={BH}
            rx={7}
            fill="rgba(56,189,248,0.07)"
            stroke="var(--accent, #38bdf8)"
            strokeWidth={1.3}
          />
          <text x={blockX(i + shift) + BW / 2} y={b.sub ? midY - 2 : midY + 4} fontSize={12} fill="currentColor" textAnchor="middle" fontWeight={650}>
            {b.label}
          </text>
          {b.sub && (
            <text x={blockX(i + shift) + BW / 2} y={midY + 13} fontSize={9} fill="var(--muted, #94a3b8)" textAnchor="middle">
              {b.sub}
            </text>
          )}
          {i + shift > 0 && (
            <line
              x1={blockX(i + shift - 1) + BW}
              y1={midY}
              x2={blockX(i + shift) - 3}
              y2={midY}
              stroke="currentColor"
              strokeWidth={1.4}
              markerEnd="url(#ar)"
            />
          )}
        </g>
      ))}

      {/* comparateur → premier bloc (ou correcteur) */}
      {!pre && (
        <line x1={x0 + SUM_R} y1={midY} x2={blockX(0) - 3} y2={midY} stroke="currentColor" strokeWidth={1.4} markerEnd="url(#ar)" />
      )}

      {/* sortie */}
      <line x1={outX - GAP / 2 + (n > 0 ? 0 : 0)} y1={midY} x2={outX + 14} y2={midY} stroke="currentColor" strokeWidth={1.4} markerEnd="url(#ar)" />
      <text x={outX + 18} y={midY - 6} fontSize={12} fill="currentColor" fontWeight={650}>
        {chain.output}
      </text>
      <text x={outX + 18} y={midY + 9} fontSize={9} fill="var(--muted, #94a3b8)">
        sortie
      </text>

      {/* retour */}
      <path
        d={`M ${outX + 10} ${midY} L ${outX + 10} ${fbY} L ${x0} ${fbY} L ${x0} ${midY + SUM_R + 2}`}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.4}
        markerEnd="url(#ar)"
        opacity={0.75}
      />
      {chain.feedback ? (
        <>
          <rect
            x={x0 + 26}
            y={fbY - BH / 2 + 4}
            width={BW - 12}
            height={BH - 8}
            rx={7}
            fill="rgba(52,211,153,0.08)"
            stroke="var(--good, #34d399)"
            strokeWidth={1.2}
          />
          <text x={x0 + 26 + (BW - 12) / 2} y={chain.feedback.sub ? fbY - 2 : fbY + 3} fontSize={11} fill="currentColor" textAnchor="middle" fontWeight={650}>
            {chain.feedback.label}
          </text>
          {chain.feedback.sub && (
            <text x={x0 + 26 + (BW - 12) / 2} y={fbY + 11} fontSize={8.5} fill="var(--muted, #94a3b8)" textAnchor="middle">
              {chain.feedback.sub}
            </text>
          )}
        </>
      ) : (
        <text x={(x0 + outX) / 2} y={fbY - 8} fontSize={10} fill="var(--muted, #94a3b8)" textAnchor="middle">
          retour unitaire
        </text>
      )}
    </svg>
  );
}

/* ============ Onglet « Chaîne » complet ============ */
export function ChaineTab({ sys, b, correcteur }: { sys: SysModule; b: SysBuild; correcteur?: string }) {
  const poles = b.G.poles;
  return (
    <div style={{ display: 'grid', gap: 14 }}>
      <div className="card">
        <h3>Chaîne fonctionnelle</h3>
        <div style={{ marginTop: 10, overflowX: 'auto' }}>
          <ChainDiagram chain={sys.chain} pre={correcteur ? { label: 'C(p)', sub: correcteur } : undefined} />
        </div>
        {correcteur && (
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 12.5 }}>
            Correcteur <b>{correcteur}</b> inséré après le comparateur (bloc violet) : la FTBO devient
            C(p)·G(p) — voir l&rsquo;onglet <b>Correcteur</b>.
          </p>
        )}
      </div>

      <div className="card">
        <h3>Équations du système</h3>
        <table className="data" style={{ marginTop: 8 }}>
          <tbody>
            {sys.equations.map((e, i) => (
              <tr key={i}>
                <th style={{ whiteSpace: 'nowrap' }}>{e.label}</th>
                <td style={{ fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>{e.eq}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="card">
        <h3>Étude de la chaîne — calcul en direct</h3>
        <div className="formula" style={{ marginTop: 8 }}>
          FTBO G(p) = {b.G.toString()}
        </div>
        <ol style={{ margin: '12px 0 0', paddingLeft: 20, display: 'grid', gap: 7 }}>
          {b.steps.map((s, i) => (
            <li key={i} style={{ fontSize: 13.5, lineHeight: 1.55 }}>
              {s}
            </li>
          ))}
        </ol>
      </div>

      <div className="card">
        <h3>Valeurs</h3>
        <table className="data" style={{ marginTop: 8 }}>
          <tbody>
            {b.outputs.map((o, i) => (
              <tr key={i}>
                <th>{o.label}</th>
                <td className="num">{o.value}</td>
              </tr>
            ))}
            <tr>
              <th>Pôles FTBO</th>
              <td className="num">{poles.map((p) => fmtC(p, 3)).join('  ;  ')}</td>
            </tr>
            <tr>
              <th>Classe</th>
              <td className="num">{b.G.classe}</td>
            </tr>
          </tbody>
        </table>
      </div>

      {b.warns && b.warns.length > 0 && (
        <div className="card" style={{ borderColor: 'rgba(251,191,36,0.4)' }}>
          {b.warns.map((w, i) => (
            <p key={i} className="muted" style={{ margin: i ? '8px 0 0' : 0 }}>
              ⚠ {w}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}
