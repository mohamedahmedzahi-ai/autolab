'use client';

/**
 * AutoLab — Fascicule TP (ÉTAPE 7) : manipulations guidées façon D_Syn.
 * Une manipulation = un but, des consignes, un lien direct vers l'onglet du
 * système, et des relevés / QCM à VÉRIFICATION AUTOMATIQUE (le moteur
 * recalcule la valeur attendue). Compte-rendu « papier » imprimable en PDF.
 */
import { Suspense, useEffect, useMemo, useState, use } from 'react';
import Link from 'next/link';
import { getTP, TPS, tpItems, verifieRow } from '@/lib/tp';
import type { TP, TPRow, TPStep } from '@/lib/tp';
import { loadTPStore, saveTPStore, tpKey, tpScore, parseFr, fmtFr } from '../store';
import type { TPStore, TPSaved } from '../store';

export default function TpPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <TpPageInner params={params} />
    </Suspense>
  );
}

function TpPageInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const tp = getTP(id ?? '');

  const [store, setStore] = useState<TPStore>({});
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    setStore(loadTPStore());
    setLoaded(true);
  }, []);

  const patch = (key: string, e: TPSaved) => {
    setStore((s) => {
      const n = { ...s, [key]: { ...s[key], ...e } };
      saveTPStore(n);
      return n;
    });
  };

  if (!tp) {
    return (
      <main className="container">
        <div className="card" style={{ marginTop: 28 }}>
          <h3>TP introuvable</h3>
          <p className="muted">
            L&rsquo;identifiant « {id} » ne correspond à aucun fascicule.{' '}
            <Link href="/tp">Retour au portail des TP</Link>.
          </p>
        </div>
      </main>
    );
  }

  const score = tpScore(tp, store);
  const total = tpItems(tp);
  const pct = total ? Math.round((score.ok / total) * 100) : 0;

  return (
    <main className="container">
      <div style={{ paddingTop: 28 }} className="no-print">
        <Link href="/tp" className="muted" style={{ fontSize: 13 }}>
          ← Portail des TP
        </Link>
        <h1 style={{ fontSize: 26, margin: '10px 0 4px' }}>
          TP {tp.numero} — {tp.titre}
        </h1>
        <p className="muted" style={{ margin: 0 }}>{tp.sous}</p>
        <div className="preset-row" style={{ marginTop: 10 }}>
          <span className="pill">{tp.duree}</span>
          <span className="pill">{tp.notions}</span>
          {tp.scenario ? (
            <span className="pill warn" title={tp.source}>Système « scénario » — {tp.source}</span>
          ) : (
            <span className="pill good" title={tp.source}>{tp.source}</span>
          )}
        </div>

        <div className="card" style={{ marginTop: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <b>Progression</b>
            <span className="muted" style={{ fontSize: 13 }}>
              {loaded ? `${score.ok} / ${total} items validés` : '…'}
            </span>
            <button
              className="btn small ghost"
              onClick={() => {
                const n = { ...store };
                for (const st of tp.steps) {
                  for (const r of st.rows ?? []) delete n[tpKey(tp.id, st.id, r.id)];
                  if (st.qcm) delete n[tpKey(tp.id, st.id, 'qcm')];
                }
                setStore(n);
                saveTPStore(n);
              }}
            >
              ↺ Réinitialiser ce TP
            </button>
          </div>
          <div className="tp-progress">
            <div className="tp-progress-bar" style={{ width: `${pct}%` }} />
          </div>
          <p className="muted" style={{ margin: '10px 0 0', fontSize: 12.5 }}>
            Les valeurs attendues sont recalculées par le moteur AutoLab (mêmes formules que les onglets) :
            ce que vous relevez doit tomber juste. Tolérances larges — arrondis normaux acceptés.
          </p>
        </div>

        <div className="card">
          <h3>Objectifs de la séance</h3>
          <ol style={{ margin: '8px 0 0', paddingLeft: 20, lineHeight: 1.7, fontSize: 14 }}>
            {tp.objectifs.map((o, i) => (
              <li key={i}>{o}</li>
            ))}
          </ol>
        </div>
      </div>

      <div className="no-print">
        {tp.steps.map((st, i) => (
          <TpStepCard key={st.id} tp={tp} step={st} index={i + 1} store={store} patch={patch} />
        ))}
      </div>

      {/* ---------- Compte-rendu imprimable ---------- */}
      <div style={{ marginTop: 24 }}>
        <div className="no-print" style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 12 }}>
          <h2 style={{ fontSize: 20, margin: 0 }}>Compte-rendu</h2>
          <span className="muted" style={{ fontSize: 13 }}>
            rempli au fil des manipulations — imprimable en PDF
          </span>
          <button className="btn small" onClick={() => window.print()}>
            🖨 Imprimer / PDF
          </button>
        </div>
        <div className="etude-paper etude-print">
          <div className="etude-title-row">
            <h2 className="etude-title">TP {tp.numero} — {tp.titre}</h2>
            <span className="etude-date">{tp.sous}</span>
          </div>
          <p className="etude-p">
            {tp.duree} · {tp.notions} — AutoLab, cours d’Automatique Continue (Pr. Chatti, INSAT).
            Source : {tp.source}.
          </p>
          <p className="etude-p">
            <b>Score : {score.ok} / {total} items validés.</b>
          </p>
          <table className="data">
            <thead>
              <tr>
                <th style={{ width: '34%' }}>Manipulation / relevé</th>
                <th style={{ width: '18%' }}>Réponse</th>
                <th style={{ width: '22%' }}>Attendu</th>
                <th>Verdict</th>
              </tr>
            </thead>
            <tbody>
              {tp.steps.flatMap((st, idx) => {
                const lignes: React.ReactNode[] = [];
                for (const r of st.rows ?? []) {
                  const e = store[tpKey(tp.id, st.id, r.id)];
                  lignes.push(
                    <tr key={r.id}>
                      <td>{r.label}</td>
                      <td className="num">{e?.a ? e.a.replace('.', ',') : '—'}</td>
                      <td className="num">
                        {fmtFr(r.expected(), r.dec ?? 2)}
                        {r.unit ? ` ${r.unit}` : ''}
                      </td>
                      <td className="num">
                        {e?.ok ? '✓ juste' : e?.rev ? '↺ révélé' : e?.a ? '✗ faux' : '— à faire'}
                      </td>
                    </tr>,
                  );
                }
                if (st.qcm) {
                  const e = store[tpKey(tp.id, st.id, 'qcm')];
                  const bonne = st.qcm.choices.findIndex((c) => c.ok);
                  lignes.push(
                    <tr key={`${st.id}-qcm`}>
                      <td>{st.qcm.enonce}</td>
                      <td>{e?.c !== undefined ? st.qcm.choices[e.c].label : '—'}</td>
                      <td>{st.qcm.choices[bonne].label}</td>
                      <td className="num">
                        {e?.ok ? '✓ juste' : e?.rev ? '↺ révélé' : e?.c !== undefined ? '✗ faux' : '— à faire'}
                      </td>
                    </tr>,
                  );
                }
                if (!lignes.length) return [];
                return [
                  <tr key={`${st.id}-head`} className="hi">
                    <td colSpan={4}>
                      <b>
                        M{idx + 1} — {st.titre}
                      </b>
                      <span className="muted"> · {st.but}</span>
                    </td>
                  </tr>,
                  ...lignes,
                ];
              })}
            </tbody>
          </table>
          <p className="etude-p muted" style={{ marginTop: 14 }}>
            Valeurs attendues recalculées par le moteur AutoLab sur les paramètres de manipulation indiqués.
          </p>

          <h3 className="etude-sec-title" style={{ marginTop: 20 }}>Annexe — corrigés détaillés</h3>
          {tp.steps.map((st, idx) => (
            <div key={st.id} className="etude-p" style={{ marginTop: 10, breakInside: 'avoid' }}>
              <b>M{idx + 1} — {st.titre}.</b>{' '}
              {st.rows?.map((r) => (
                <span key={r.id} style={{ display: 'block', margin: '4px 0 0 8px' }}>
                  <b>{r.label}</b> — {r.corrige}
                </span>
              ))}
              {st.qcm && (
                <span style={{ display: 'block', margin: '4px 0 0 8px' }}>
                  <b>{st.qcm.enonce}</b> — {st.qcm.corrige}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

/* ============================ Une manipulation ============================ */

function TpStepCard({
  tp,
  step,
  index,
  store,
  patch,
}: {
  tp: TP;
  step: TPStep;
  index: number;
  store: TPStore;
  patch: (key: string, e: TPSaved) => void;
}) {
  return (
    <div className="card tp-step">
      <div className="tp-step-head">
        <span className="tp-num">{index}</span>
        <div>
          <h3 style={{ margin: 0, fontSize: 17 }}>{step.titre}</h3>
          <p className="muted" style={{ margin: '2px 0 0', fontSize: 13 }}>{step.but}</p>
        </div>
        {step.source && (
          <span className="pill" style={{ marginLeft: 'auto' }} title={step.source}>
            {step.source}
          </span>
        )}
      </div>

      <ul style={{ margin: '12px 0 0', paddingLeft: 18, lineHeight: 1.7, fontSize: 14 }}>
        {step.consignes.map((c, i) => (
          <li key={i}>{c}</li>
        ))}
      </ul>

      {step.reglage && (
        <div className="formula" style={{ marginTop: 10, fontSize: 12.5 }}>
          Réglage : {step.reglage}
        </div>
      )}

      <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {step.lien && (
          <Link href={step.lien.href} className="btn small" style={{ textDecoration: 'none' }}>
            ▶ {step.lien.label}
          </Link>
        )}
      </div>

      {step.rows?.map((r) => (
        <RowBlock key={r.id} tp={tp} step={step} row={r} store={store} patch={patch} />
      ))}
      {step.qcm && <QcmBlock tp={tp} step={step} store={store} patch={patch} />}
    </div>
  );
}

/* ============================ Un relevé numérique ============================ */

function RowBlock({
  tp,
  step,
  row,
  store,
  patch,
}: {
  tp: TP;
  step: TPStep;
  row: TPRow;
  store: TPStore;
  patch: (key: string, e: TPSaved) => void;
}) {
  const key = tpKey(tp.id, step.id, row.id);
  const e = store[key];
  const [val, setVal] = useState(e?.a ?? '');
  useEffect(() => setVal(e?.a ?? ''), [e?.a]);

  const ok = !!e?.ok;
  const revealed = !!e?.rev;
  const tried = e?.n ?? 0;
  const expected = row.expected();
  const canReveal = !ok && !revealed && tried >= 2;

  const verifier = () => {
    const v = parseFr(val);
    const good = verifieRow(row, v);
    patch(key, { a: val, n: (tried || 0) + 1, ok: good, rev: false });
  };

  return (
    <div className={`tp-row ${ok ? 'tp-ok' : tried > 0 && !revealed ? 'tp-ko' : ''}`}>
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <span style={{ flex: '1 1 240px', fontSize: 14 }}>
          <b>Relevé —</b> {row.label}
          {row.unit && <span className="muted"> ({row.unit})</span>}
        </span>
        <input
          className="tp-input"
          type="text"
          inputMode="decimal"
          placeholder="valeur"
          value={val}
          onChange={(ev) => setVal(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === 'Enter') verifier();
          }}
          disabled={ok || revealed}
        />
        {!ok && !revealed && (
          <button className="btn small" onClick={verifier}>
            Vérifier
          </button>
        )}
        {(ok || revealed) && (
          <span className={`pill ${ok ? 'good' : 'warn'}`}>
            {ok ? '✓ validé' : '↺ révélé'} — attendu : {fmtFr(expected, row.dec ?? 2)}
            {row.unit ? ` ${row.unit}` : ''}
          </span>
        )}
      </div>
      {row.hint && !ok && !revealed && (
        <p className="muted" style={{ margin: '6px 0 0', fontSize: 12 }}>
          Piste : {row.hint}
        </p>
      )}
      {tried > 0 && !ok && !revealed && (
        <p className="tp-ko-msg" style={{ margin: '6px 0 0', fontSize: 13 }}>
          ✗ Écart trop grand — revérifiez le réglage ({tried} essai{tried > 1 ? 's' : ''}).
          {canReveal && (
            <button className="btn small ghost" style={{ marginLeft: 10 }} onClick={() => patch(key, { rev: true })}>
              Révéler la solution
            </button>
          )}
        </p>
      )}
      {(ok || revealed) && <p className="tp-corrige">{row.corrige}</p>}
    </div>
  );
}

/* ============================ Un QCM ============================ */

function QcmBlock({
  tp,
  step,
  store,
  patch,
}: {
  tp: TP;
  step: TPStep;
  store: TPStore;
  patch: (key: string, e: TPSaved) => void;
}) {
  if (!step.qcm) return null;
  const key = tpKey(tp.id, step.id, 'qcm');
  const e = store[key];
  const ok = !!e?.ok;
  const revealed = !!e?.rev;
  const tried = e?.n ?? 0;
  const chosen = e?.c;
  const canReveal = !ok && !revealed && tried >= 2;

  const choisir = (i: number) => {
    const good = step.qcm!.choices[i].ok;
    patch(key, { c: i, n: (tried || 0) + 1, ok: good, rev: false });
  };

  return (
    <div className={`tp-row ${ok ? 'tp-ok' : tried > 0 && !revealed ? 'tp-ko' : ''}`} style={{ display: 'block' }}>
      <p style={{ margin: '0 0 8px', fontSize: 14 }}>
        <b>Question —</b> {step.qcm.enonce}
      </p>
      <div style={{ display: 'grid', gap: 6 }}>
        {step.qcm.choices.map((c, i) => {
          const isChosen = chosen === i;
          const showGood = (ok || revealed) && c.ok;
          const showBad = isChosen && !c.ok && (tried > 0);
          return (
            <button
              key={i}
              className={`tp-choice ${showGood ? 'tp-choice-good' : ''} ${showBad ? 'tp-choice-bad' : ''} ${isChosen && !showGood && !showBad && !ok && !revealed ? 'tp-choice-sel' : ''}`}
              onClick={() => choisir(i)}
              disabled={ok || revealed}
            >
              {c.label}
            </button>
          );
        })}
      </div>
      {tried > 0 && !ok && !revealed && (
        <p className="tp-ko-msg" style={{ margin: '8px 0 0', fontSize: 13 }}>
          ✗ Ce n’est pas la bonne réponse ({tried} essai{tried > 1 ? 's' : ''}).
          {canReveal && (
            <button className="btn small ghost" style={{ marginLeft: 10 }} onClick={() => patch(key, { rev: true })}>
              Révéler la solution
            </button>
          )}
        </p>
      )}
      {(ok || revealed) && (
        <p className="tp-corrige" style={{ marginTop: 8 }}>
          {revealed && !ok ? 'Réponse : ' : ''}
          {step.qcm.corrige}
        </p>
      )}
    </div>
  );
}
