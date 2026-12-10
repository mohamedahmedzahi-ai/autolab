'use client';

/**
 * AutoLab — Espace de travail d'un système (ÉTAPE 3) :
 * paramètres réels des annales + presets, chaîne fonctionnelle, et toutes
 * les analyses du Studio (Bode, Nyquist, Black, Routh, temporel, précision)
 * recalculées en direct sur la FTBO du système.
 */
import { Suspense, useEffect, useMemo, useState, use } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { getSystem, SYSTEMS } from '@/lib/systems';
import { freqResponse, margins } from '@/lib/engine/freq';
import { autoRange } from '@/lib/studio';
import { stepDecimals } from '@/lib/systems/types';
import { buildCorrecteur, correcteurLabel } from '@/lib/engine/correcteur';
import type { CorrecteurState } from '@/lib/engine/correcteur';
import { BodeTab, NyquistTab, BlackTab, RouthTab, TemporelTab, PrecisionTab } from '@/app/studio/tabs';
import { ChaineTab } from '../chaine';
import { Sim3DTab } from '../sim3d';
import { Sim2DTab } from '../sim2d';
import { CorrecteurTab } from '../correcteur';
import { EtudeTab } from '../etude';

const TABS = [
  { id: 'chaine', label: 'Chaîne' },
  { id: 'sim2d', label: '2D ▶' },
  { id: 'sim3d', label: '3D ▶' },
  { id: 'correcteur', label: 'Correcteur' },
  { id: 'bode', label: 'Bode' },
  { id: 'nyquist', label: 'Nyquist' },
  { id: 'black', label: 'Black' },
  { id: 'routh', label: 'Routh' },
  { id: 'temporel', label: 'Temporel' },
  { id: 'precision', label: 'Précision' },
  { id: 'etude', label: 'Étude ★' },
] as const;
type TabId = (typeof TABS)[number]['id'];
const TAB_IDS: ReadonlySet<string> = new Set(TABS.map((t) => t.id));

function fmtParam(v: number, step: number): string {
  const d = stepDecimals(step);
  return v.toFixed(d).replace('.', ',').replace(/0+$/, '').replace(/,$/, '');
}

export default function SystemPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={null}>
      <SystemPageInner params={params} />
    </Suspense>
  );
}

function SystemPageInner({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const sys = getSystem(id ?? '');
  const sp = useSearchParams();

  const [values, setValues] = useState<Record<string, number>>({ ...(sys?.defaults ?? {}) });
  const [tab, setTab] = useState<TabId>('chaine');
  const [corr, setCorr] = useState<CorrecteurState>({ structure: 'aucun', pidForm: 'mixte', gr: 1, ti: 1, td: 0.1, aPh: 4, tPh: 0.5 });

  useEffect(() => {
    setValues({ ...(sys?.defaults ?? {}) });
    setCorr({ structure: 'aucun', pidForm: 'mixte', gr: 1, ti: 1, td: 0.1, aPh: 4, tPh: 0.5 });
    const t = sp.get('tab');
    setTab(TAB_IDS.has(t ?? '') ? (t as TabId) : 'chaine');
  }, [sys?.id, sp]);

  // Les rendus 2D et 3D sont lourds : on ne monte chaque onglet que lorsqu'il est actif.
  const show2D = tab === 'sim2d';
  const show3D = tab === 'sim3d';

  if (!sys) {
    return (
      <main className="container">
        <div className="card" style={{ marginTop: 28 }}>
          <h3>Système introuvable</h3>
          <p className="muted">
            L&rsquo;identifiant « {id} » ne correspond à aucun système.{' '}
            <Link href="/systemes">Retour à la galerie des systèmes</Link>.
          </p>
        </div>
      </main>
    );
  }

  const setParam = (key: string, v: number) => {
    // Saisie LIBRE (comme dans le Studio FTBO) : la valeur peut sortir de la
    // plage du curseur (ex. K = 10 000) — seule borne : |v| ≤ 10⁹ pour
    // protéger le moteur numérique, et le système build() reprend les
    // valeurs telles quelles (chaque module gère ses cas limites).
    if (!Number.isFinite(v)) return;
    setValues((s) => ({ ...s, [key]: Math.max(-1e9, Math.min(1e9, v)) }));
  };

  const b = useMemo(() => sys.build(values), [sys, values]);
  const G = b.G;
  // Correcteur (ÉTAPE 5) : C(p) en cascade — TOUS les onglets travaillent sur C·G
  const Cc = useMemo(() => buildCorrecteur(corr), [corr]);
  const Gc = useMemo(() => (Cc ? Cc.series(G) : G), [Cc, G]);
  const [wMin, wMax] = useMemo(() => autoRange(Gc), [Gc]);
  const freq = useMemo(() => freqResponse(Gc, wMin, wMax, 600), [Gc, wMin, wMax]);
  const marg = useMemo(() => margins(Gc, wMin / 1.5, wMax * 1.5, 8000), [Gc, wMin, wMax]);
  const Grouth = useMemo(() => (Cc ? Cc.series(b.Grouth) : b.Grouth), [Cc, b.Grouth]);

  const gainParam = sys.params.find((p) => p.isGain);
  const tabProps = { G: Gc, freq, marg, wMin, wMax };

  return (
    <main className="container">
      <div style={{ paddingTop: 28 }}>
        <Link href="/systemes" className="muted" style={{ fontSize: 13 }}>
          ← Tous les systèmes
        </Link>
        <h1 style={{ fontSize: 26, margin: '10px 0 4px', display: 'flex', alignItems: 'center', gap: 10 }}>
          <span>{sys.emoji}</span> {sys.name}
        </h1>
        <p className="muted" style={{ margin: 0 }}>
          {sys.tagline}
        </p>
        <div className="preset-row" style={{ margin: '10px 0 0' }}>
          <span className="pill">{sys.famille}</span>
          {sys.real === true ? (
            <span className="pill good" title={sys.source}>
              Paramètres attestés — {sys.source}
            </span>
          ) : (
            <span className="pill warn" title={sys.source}>
              Scénario pédagogique — {sys.source}
            </span>
          )}
        </div>
        <div style={{ margin: '14px 0 4px', display: 'grid', gap: 8 }}>
          {sys.description.map((p, i) => (
            <p key={i} style={{ margin: 0, lineHeight: 1.65, fontSize: 14 }}>
              {p}
            </p>
          ))}
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(290px, 350px) 1fr', alignItems: 'start' }}>
        {/* ---------- Paramètres ---------- */}
        <div>
          <div className="card">
            <h3>Paramètres</h3>
            {sys.params.map((p) => {
              const val = values[p.key] ?? sys.defaults[p.key];
              const outOfRange = val < p.min - 1e-12 || val > p.max + 1e-12;
              return (
                <div key={p.key} className="slider-group" style={{ marginTop: 10 }}>
                  <div className="slider-head">
                    <span className="slider-label">
                      {p.label}
                      {p.isGain ? ' ★' : ''}
                    </span>
                    {/* Saisie directe (comme le Studio FTBO) : la valeur peut
                        dépasser la plage du curseur — ex. K = 10 000. */}
                    <input
                      type="number"
                      step={p.step}
                      value={Number.isFinite(val) ? Math.round(val * 1e6) / 1e6 : 0}
                      onChange={(e) => {
                        const v = parseFloat(e.target.value);
                        if (Number.isFinite(v)) setParam(p.key, v);
                      }}
                      style={{
                        fontSize: 12.5,
                        width: 92,
                        padding: '2px 6px',
                        borderRadius: 6,
                        border: '1px solid var(--border, #3b4252)',
                        background: 'var(--bg-inset, rgba(255,255,255,0.04))',
                        color: 'inherit',
                        textAlign: 'right',
                        fontFamily: 'var(--font-mono, monospace)',
                      }}
                    />
                  </div>
                  <input
                    type="range"
                    min={p.min}
                    max={p.max}
                    step={p.step}
                    value={Math.min(Math.max(val, p.min), p.max)}
                    onChange={(e) => setParam(p.key, +e.target.value)}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                    <span className="slider-value">
                      {fmtParam(val, p.step)} {p.unit}
                    </span>
                    {outOfRange && (
                      <span className="pill warn" style={{ fontSize: 10.5, padding: '1px 8px' }}>
                        hors plage du curseur — saisie directe
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
            <p className="muted" style={{ margin: '10px 0 0', fontSize: 12 }}>
              ★ = gain de boucle : il pilote aussi l&rsquo;onglet Routh. Saisie directe : la valeur peut sortir de la
              plage du curseur (ex. K = 10 000) — tout est recalculé en direct.
            </p>
          </div>

          <div className="card">
            <h3>Presets — questions des sujets</h3>
            <div style={{ display: 'grid', gap: 8 }}>
              {sys.presets.map((pr) => (
                <button
                  key={pr.label}
                  className="btn small ghost"
                  style={{ textAlign: 'left' }}
                  title={pr.note}
                  onClick={() => setValues({ ...sys.defaults, ...pr.values })}
                >
                  {pr.label}
                </button>
              ))}
              <button className="btn small" style={{ textAlign: 'left' }} onClick={() => setValues({ ...sys.defaults })}>
                ↺ Paramètres par défaut
              </button>
            </div>
          </div>

          <div className="card">
            <h3>FTBO du système</h3>
            <div className="formula" style={{ marginTop: 8, fontSize: 12.5 }}>
              G(p) = {G.toString()}
            </div>
            {Cc ? (
              <div className="formula" style={{ marginTop: 8, fontSize: 12.5, borderColor: 'rgba(56,189,248,0.45)' }}>
                Correcteur {correcteurLabel(corr)} : FTBO corrigée C(p)·G(p) = {Gc.toString()}
              </div>
            ) : (
              <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>
                Classe {G.classe} · {G.delay > 0 ? `retard Tr = ${G.delay.toFixed(2)} s` : 'sans retard'} — cette FTBO
                alimente tous les onglets d&rsquo;analyse.
              </p>
            )}
            {Cc && (
              <p className="muted" style={{ margin: '8px 0 0', fontSize: 12 }}>
                Classe {G.classe} → {Gc.classe} · tous les onglets (Bode… 3D) utilisent la FTBO corrigée.
              </p>
            )}
            <button className="btn small" style={{ marginTop: 12, width: '100%', justifyContent: 'center' }} onClick={() => setTab('etude')}>
              ⚡ Étude complète
            </button>
          </div>
        </div>

        {/* ---------- Analyses ---------- */}
        <div>
          <div className="preset-row" style={{ marginTop: 0, marginBottom: 2 }}>
            {corr.structure !== 'aucun' && (
              <button
                className="btn small"
                style={{ borderColor: 'rgba(56,189,248,0.55)' }}
                title="Un correcteur est actif — cliquer pour le régler"
                onClick={() => setTab('correcteur')}
              >
                🛠 C(p) : {correcteurLabel(corr)} — actif
              </button>
            )}
            {TABS.map((t) => (
              <button key={t.id} className={`btn small ${tab === t.id ? '' : 'ghost'}`} onClick={() => setTab(t.id)}>
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'chaine' && <ChaineTab sys={sys} b={b} correcteur={corr.structure !== 'aucun' ? correcteurLabel(corr) : undefined} />}
          {show2D && <Sim2DTab sys={sys} G={Gc} />}
          {show3D && <Sim3DTab sys={sys} G={Gc} />}
          {tab === 'correcteur' && <CorrecteurTab G={G} corr={corr} setCorr={setCorr} />}
          {tab === 'bode' && <BodeTab {...tabProps} />}
          {tab === 'nyquist' && <NyquistTab {...tabProps} />}
          {tab === 'black' && <BlackTab {...tabProps} />}
          {tab === 'routh' &&
            (gainParam ? (
              <RouthTab
                G={Grouth}
                kValue={values[gainParam.key] ?? sys.defaults[gainParam.key]}
                onK={(k) => setParam(gainParam.key, k)}
                kLabel={gainParam.label}
              />
            ) : (
              <RouthTab G={Grouth} />
            ))}
          {tab === 'temporel' && <TemporelTab G={Gc} />}
          {tab === 'precision' && <PrecisionTab G={Gc} />}
          {tab === 'etude' && (
            <EtudeTab
              sys={sys}
              values={values}
              G={Gc}
              G0={G}
              Grouth={Grouth}
              K={gainParam ? values[gainParam.key] ?? sys.defaults[gainParam.key] : undefined}
              corr={corr}
            />
          )}
        </div>
      </div>

      {/* ---------- Autres systèmes ---------- */}
      <div className="card" style={{ marginTop: 18 }}>
        <h3>Autres systèmes du cours</h3>
        <div className="preset-row">
          {SYSTEMS.filter((s) => s.id !== sys.id).map((s) => (
            <Link key={s.id} href={`/systemes/${s.id}`} className="btn small ghost" style={{ textDecoration: 'none' }}>
              {s.emoji} {s.name}
            </Link>
          ))}
        </div>
      </div>
    </main>
  );
}
