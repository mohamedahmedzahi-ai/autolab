'use client';

/**
 * AutoLab — Studio FTBO (analyse fréquentielle, stabilité, réponses)
 * On compose la FTBO G(p) avec les briques du cours (gain, 1/p, 1/(1+τp), 1+τp,
 * 2ᵉ ordre, retard), puis : Bode exact + asymptotique, Nyquist, Black (abaque),
 * Routh interactif, réponses temporelles, précision.
 */
import { useEffect, useMemo, useState } from 'react';
import { freqResponse, margins } from '@/lib/engine/freq';
import { fmtC } from '@/lib/engine/complex';
import {
  BRIQUE_LABEL,
  Brique,
  BriqueType,
  PRESETS,
  autoRange,
  briquesStr,
  compose,
  fmt,
  newBrique,
  presetBriques,
} from '@/lib/studio';
import { buildCorrecteur, correcteurLabel } from '@/lib/engine/correcteur';
import type { CorrecteurState } from '@/lib/engine/correcteur';
import { BodeTab, NyquistTab, BlackTab, RouthTab, TemporelTab, PrecisionTab } from './tabs';
import { CorrecteurTab } from '../systemes/correcteur';
import { EtudeTab } from '../systemes/etude';

const TABS = [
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

const PRESET_IDX_BRIQUE4 = 3;

export default function StudioPage() {
  const [briques, setBriques] = useState<Brique[]>(() => presetBriques(PRESETS[PRESET_IDX_BRIQUE4]));
  /** Preset actuellement chargé (null = composition modifiée à la main). */
  const [presetIdx, setPresetIdx] = useState<number | null>(PRESET_IDX_BRIQUE4);
  const [tab, setTab] = useState<TabId>('bode');
  const [addType, setAddType] = useState<BriqueType>('pole1');
  const [corr, setCorr] = useState<CorrecteurState>({ structure: 'aucun', pidForm: 'mixte', gr: 1, ti: 1, td: 0.1, aPh: 4, tPh: 0.5 });

  /* Liens profonds (page Annales) : /studio?preset=<id>&tab=<onglet> —
     lu côté client uniquement (export statique, pas de useSearchParams). */
  useEffect(() => {
    try {
      const sp = new URLSearchParams(window.location.search);
      const pid = sp.get('preset');
      if (pid) {
        const i = PRESETS.findIndex((p) => p.id === pid);
        if (i >= 0) {
          setBriques(presetBriques(PRESETS[i]));
          setPresetIdx(i);
        }
      }
      const tb = sp.get('tab');
      if (tb && TABS.some((t) => t.id === tb)) setTab(tb as TabId);
    } catch {
      /* aucun paramètre */
    }
  }, []);

  const G0 = useMemo(() => compose(briques), [briques]);
  // Correcteur (ÉTAPE 5) : les onglets travaillent sur C·G
  const Cc = useMemo(() => buildCorrecteur(corr), [corr]);
  const G = useMemo(() => (Cc ? Cc.series(G0) : G0), [Cc, G0]);
  const [wMin, wMax] = useMemo(() => autoRange(G), [G]);
  const freq = useMemo(() => freqResponse(G, wMin, wMax, 600), [G, wMin, wMax]);
  const marg = useMemo(() => margins(G, wMin / 1.5, wMax * 1.5, 8000), [G, wMin, wMax]);

  const poles = useMemo(() => G.poles, [G]);
  const zeros = useMemo(() => G.zeros.filter((z) => Math.abs(z.im) > 1e-9 || Math.abs(z.re) > 1e-9), [G]);
  // Fiche du preset chargé (null = composition modifiée à la main)
  const note =
    presetIdx !== null
      ? PRESETS[presetIdx]?.note ?? null
      : 'Composition modifiée à la main — cliquez un preset pour retrouver sa fiche source.';

  const update = (id: number, patch: Partial<Brique>) => {
    setBriques((bs) => bs.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    setPresetIdx(null);
  };
  const remove = (id: number) => {
    setBriques((bs) => (bs.length > 1 ? bs.filter((b) => b.id !== id) : bs));
    setPresetIdx(null);
  };
  const add = () => {
    setBriques((bs) => [...bs, newBrique(addType)]);
    setPresetIdx(null);
  };
  const loadPreset = (idx: number) => {
    setBriques(presetBriques(PRESETS[idx]));
    setPresetIdx(idx);
  };

  /* Recette n°3 — appliquer un multiplicateur de gain (K résolu à rebours) :
     la brique gain devient K_brique × k — la FTBO devient k·G(p) ;
     correcteur réinitialisé SAUF pendant la recette de l'avance (gain PUIS C(p)). */
  const applyGainMult = (k: number, keepStructure = false) => {
    setBriques((bs) => {
      const i = bs.findIndex((b) => b.type === 'gain');
      if (i >= 0) return bs.map((b, j) => (j === i ? { ...b, K: Math.max(0.01, (b.K ?? 1) * k) } : b));
      return [{ ...newBrique('gain'), K: Math.max(0.01, k) }, ...bs];
    });
    setPresetIdx(null); // le gain du preset a été multiplié : la fiche ne correspond plus
    if (!keepStructure) setCorr((c) => ({ ...c, structure: 'aucun' }));
  };

  /* Recette n°7 — charger l'exercice d'avance de phase du DS (2010/2016/2019). */
  const loadDsAvance = () => {
    const i = PRESETS.findIndex((p) => p.id === 'avance'); // id stable (Phase 4a)
    if (i >= 0) loadPreset(i);
    setCorr((c) => ({ ...c, structure: 'avance', aPh: 10, tPh: 0.05 }));
  };

  const tabProps = { G, freq, marg, wMin, wMax };

  return (
    <main className="container">
      <div style={{ paddingTop: 28 }}>
        <h1 style={{ fontSize: 26, margin: 0 }}>Studio FTBO — analyse complète d&rsquo;une boucle ouverte</h1>
        <p className="muted" style={{ margin: '6px 0 16px' }}>
          Composez G(p) avec les briques du cours, puis lisez Bode (exact + asymptotique), Nyquist, Black, Routh, les
          réponses temporelles et la précision — tout est recalculé en direct.
        </p>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(300px, 370px) 1fr', alignItems: 'start' }}>
        {/* ---------------- Éditeur de FTBO ---------------- */}
        <div>
          <div className="card">
            <h3>FTBO G(p) — briques du cours</h3>
            <div className="formula" style={{ marginTop: 8 }}>
              G(p) = {G.toString()}
            </div>
            <div className="muted" style={{ marginTop: 6, fontFamily: 'var(--font-mono)', fontSize: 12.5 }}>
              = {briquesStr(briques)}
            </div>

            <div className="brique-list">
              {briques.map((b) => (
                <div key={b.id} className="brique-row">
                  <div className="brique-head">
                    <select
                      value={b.type}
                      onChange={(e) => update(b.id, { type: e.target.value as BriqueType })}
                    >
                      {(Object.keys(BRIQUE_LABEL) as BriqueType[]).map((t) => (
                        <option key={t} value={t}>
                          {BRIQUE_LABEL[t]}
                        </option>
                      ))}
                    </select>
                    <button className="brique-x" title="Retirer" onClick={() => remove(b.id)} disabled={briques.length <= 1}>
                      ×
                    </button>
                  </div>
                  {b.type === 'gain' && (
                    <Param label="K" value={b.K ?? 1} min={0.1} max={20} step={0.1} onChange={(v) => update(b.id, { K: v })} />
                  )}
                  {b.type === 'pole1' && (
                    <Param label="τ (s)" value={b.tau ?? 0.5} min={0.05} max={5} step={0.05} onChange={(v) => update(b.id, { tau: v })} />
                  )}
                  {b.type === 'zero1' && (
                    <Param label="τ (s)" value={b.tau ?? 0.5} min={0.05} max={5} step={0.05} onChange={(v) => update(b.id, { tau: v })} />
                  )}
                  {b.type === 'pole2' && (
                    <>
                      <Param label="m" value={b.m ?? 0.2} min={0.05} max={2} step={0.01} onChange={(v) => update(b.id, { m: v })} />
                      <Param label="ω₀ (rad/s)" value={b.w0 ?? 1} min={0.2} max={20} step={0.1} onChange={(v) => update(b.id, { w0: v })} />
                    </>
                  )}
                  {b.type === 'delay' && (
                    <Param label="Tr (s)" value={b.tr ?? 0.3} min={0} max={2} step={0.05} onChange={(v) => update(b.id, { tr: v })} />
                  )}
                  {b.type === 'int' && (
                    <div className="muted" style={{ fontSize: 12.5 }}>
                      Aucun paramètre — pente −20 dB/déc, phase −90°.
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="preset-row">
              <select value={addType} onChange={(e) => setAddType(e.target.value as BriqueType)}>
                {(Object.keys(BRIQUE_LABEL) as BriqueType[])
                  .filter((t) => t !== 'int')
                  .map((t) => (
                    <option key={t} value={t}>
                      {BRIQUE_LABEL[t]}
                    </option>
                  ))}
              </select>
              <button className="btn small" onClick={add}>
                + Ajouter
              </button>
            </div>
          </div>

          <div className="card">
            <h3>Presets du cours</h3>
            <div className="preset-row">
              {PRESETS.map((p, i) => (
                <button
                  key={p.label}
                  className="btn small ghost"
                  onClick={() => loadPreset(i)}
                  title={p.note ?? ''}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <h3>Structure de G</h3>
            <table className="data">
              <tbody>
                <tr>
                  <th>Classe</th>
                  <td className="num">{G.classe} ({G.classe === 0 ? 'aucune intégration' : G.classe === 1 ? 'une intégration' : 'deux intégrations'})</td>
                </tr>
                <tr>
                  <th>Pôles</th>
                  <td className="num">{poles.map((p) => fmtC(p, 3)).join('  ;  ')}</td>
                </tr>
                {zeros.length > 0 && (
                  <tr>
                    <th>Zéros</th>
                    <td className="num">{zeros.map((z) => fmtC(z, 3)).join('  ;  ')}</td>
                  </tr>
                )}
                <tr>
                  <th>Retard</th>
                  <td className="num">{G.delay > 0 ? `Tr = ${fmt(G.delay, 2)} s` : 'aucun'}</td>
                </tr>
                <tr>
                  <th>Gain statique</th>
                  <td className="num">{isFinite(G.dcGain) ? fmt(G.dcGain, 4) : '∞ (pôle en 0)'}</td>
                </tr>
              </tbody>
            </table>
            {note && <p className="muted" style={{ margin: '10px 0 0' }}>{note}</p>}
          </div>
        </div>

        {/* ---------------- Analyse ---------------- */}
        <div>
          <div className="preset-row" style={{ marginTop: 0, marginBottom: 2 }}>
            {corr.structure !== 'aucun' && (
              <button
                className="btn small"
                style={{ borderColor: 'rgba(56,189,248,0.55)' }}
                onClick={() => setTab('correcteur')}
                title="Un correcteur est actif — cliquer pour le régler"
              >
                🛠 C(p) : {correcteurLabel(corr)} — actif
              </button>
            )}
            {TABS.map((t) => (
              <button
                key={t.id}
                className={`btn small ${tab === t.id ? '' : 'ghost'}`}
                onClick={() => setTab(t.id)}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'correcteur' && (
            <CorrecteurTab G={G0} corr={corr} setCorr={setCorr} onApplyGain={applyGainMult} onLoadDsAvance={loadDsAvance} />
          )}
          {tab === 'bode' && <BodeTab {...tabProps} />}
          {tab === 'nyquist' && <NyquistTab {...tabProps} />}
          {tab === 'black' && <BlackTab {...tabProps} />}
          {tab === 'routh' && <RouthTab G={G} />}
          {tab === 'temporel' && <TemporelTab G={G} />}
          {tab === 'precision' && <PrecisionTab G={G} />}
          {tab === 'etude' && <EtudeTab G={G} G0={G0} corr={corr} />}

          <AideMemoire tab={tab} />
        </div>
      </div>
    </main>
  );
}

function Param({
  label,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="slider-group" style={{ margin: '6px 0 0' }}>
      <div className="slider-head">
        <span className="slider-label" style={{ fontSize: 13 }}>
          {label}
        </span>
        {/* Saisie directe : les presets « annales » utilisent des valeurs hors glissière
            (τ = 20 s, ω₀ = 60 rad/s, τ = −1 pour un pôle instable, gain négatif…). */}
        <input
          type="number"
          step={step}
          value={Number.isFinite(value) ? Math.round(value * 1e6) / 1e6 : 0}
          onChange={(e) => {
            const v = parseFloat(e.target.value);
            if (Number.isFinite(v)) onChange(v);
          }}
          style={{
            fontSize: 12.5,
            width: 86,
            padding: '2px 6px',
            borderRadius: 6,
            border: '1px solid var(--border, #3b4252)',
            background: 'var(--bg-inset, rgba(255,255,255,0.04))',
            color: 'inherit',
            textAlign: 'right',
          }}
        />
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Math.min(Math.max(value, min), max)}
        onChange={(e) => onChange(+e.target.value)}
      />
    </div>
  );
}

/* ---------------- Aide-mémoire M. Chatti (par onglet) ---------------- */

function AideMemoire({ tab }: { tab: TabId }) {
  const items: Record<TabId, string[]> = {
    bode: [
      'Briques : K → 0 dB / 0° ; K/p → −20 dB/déc, −90° ; K/(1+τp) → 0 dB puis −20 dB/déc après 1/τ (phase 0 → −90°) ; K/[p(1+τp)] → −20 puis −40 dB/déc ; 2ᵉ ordre → résonance si m < 0,707 : ω_r = ω₀√(1−2m²), |H(jω_r)| = K/(2m√(1−m²)).',
      'Marge de phase : mφ = 180° + φ(ω_0dB), mesurée au croisement du 0 dB.',
      'Marge de gain : mG = −20·log|G(jω_−180°)|, mesurée au passage de −180°.',
      'Critère du revers : BF stable si, quand |G| = 1, la phase est supérieure à −180° (mφ > 0 et mG > 0).',
    ],
    nyquist: [
      'Lieu de Nyquist : G(jω) pour ω de 0⁺ à +∞ (le miroir ω < 0 est symétrique par rapport à l\u2019axe réel).',
      'Critère du revers : le point critique (−1 ; 0) doit rester à gauche du lieu parcouru dans le sens des ω croissants.',
      'mG = distance (en dB) du point −1 à la courbe, lue sur l\u2019axe réel.',
      'Retard e^(−Tr·p) : module inchangé, phase −Tr·ω : le lieu spiralise vers l\u2019origine.',
    ],
    black: [
      'Plan de Black : abscisse φ(G) (°), ordonnée |G| (dB).',
      'L\u2019abaque donne directement la FTBF T = G/(1+G) : iso-modules |T| = cte (dB) et iso-phases arg T = cte (°).',
      'Point critique : (−180° ; 0 dB). mφ se lit horizontalement (vers −180°), mG verticalement (vers 0 dB).',
      'Résonance en BF : le lieu tangent l\u2019iso-module le plus élevé.',
    ],
    routh: [
      'D(p) = 1 + K·G(p) = 0. Condition 1 : coefficients de D(p) tous du même signe. Condition 2 : 1ʳᵉ colonne du tableau sans changement de signe.',
      'Cas 1 : zéro en 1ʳᵉ colonne → remplacer par ε et continuer.',
      'Cas 2 : ligne nulle → polynôme auxiliaire D_R(p) (racines symétriques, ±jω → oscillateur) → dériver D_R′ et continuer.',
      'K critique : plus grand K stable ; il annule un terme de la 1ʳᵉ colonne.',
    ],
    temporel: [
      'D% = 100·e^(−πm/√(1−m²)) ; t₁ = π/(ω₀√(1−m²)) ; Tp = 2·t₁ ; t_r(5 %) ≈ 3/(m·ω₀).',
      'Impulsion : h(t) est la dérivée de l\u2019indicielle ; son aire = gain statique.',
      'Rampe : l\u2019écart e(t) = t − s(t) tend vers εv (nul seulement si classe ≥ 1 en boucle ouverte).',
    ],
    correcteur: [
      'Action P : εₚ diminue si Gr↑, mais mφ se dégrade — le gain ne change pas la phase.',
      'Action I : εₚ = 0 (la classe monte) mais retard de phase −90° → déstabilise.',
      'Action D : stabilise et amortit (elle anticipe) ; amplifie le bruit.',
      'Compensation : Ti = τ du pôle dominant — le zéro du PI annule le pôle le plus lent (TD n°4 Ex2 : Ti = 1, K₂ = 11,31).',
      'Placement de pôles : identifier D(p) corrigé à p² + 2mω₀·p + ω₀² (cahier : pôles doubles à −5 → kp = 8,8, Ti = 0,35).',
      'mφ imposée : arg G(jω₀) = −180° + mφ ⟹ ω₀, puis |k·G(jω₀)| = 1 ⟹ k (TD n°4 Ex1 : k = 0,75).',
      'Recette n°3 (annales 2018/2020/2023) : K à rebours — le solveur « Synthèse du gain » donne directement K(mφ = 45°) = 6,7 et K(MG = 10 dB) = 9,5 sur le preset Marges.',
      'Recette n°7 (annales 2010/2016/2019) : avance guidée — εv ⟹ K = 20 ; compenser le pôle à 1/2 (aT = τ) ; T = 1/(4m²·Kv) = 0,05 ; a = aT/T = 10 (structure « Avance φ »).',
    ],
    precision: [
      'Classe α = nombre d\u2019intégrations de la FTBO (pôles en 0).',
      'classe 0 : εp = 1/(1+Kp), εv = ∞, εa = ∞ ; classe 1 : εp = 0, εv = 1/Kv, εa = ∞ ; classe 2 : εp = εv = 0, εa = 1/Ka.',
      'Correcteur I (PI, PID) : ajoute une intégration → annule εp (et εv si classe 2).',
    ],
    etude: [
      'L\u2019étude complète résume tout le cours sur le système courant : modélisation, temporel, précision, Routh, Bode/Nyquist/Black, correcteur, synthèse.',
      'Elle suit en direct les paramètres, les presets et le correcteur — et s\u2019imprime en PDF (bouton Imprimer).',
      'Chaque valeur est recalculée par le moteur (aucune valeur figée) : c\u2019est la même « copie corrigée » qui se réécrit quand on règle le système.',
    ],
  };
  return (
    <div className="card">
      <h3>Aide-mémoire — méthode de M. Chatti</h3>
      <ul className="muted" style={{ margin: '8px 0 0', paddingLeft: 18 }}>
        {items[tab].map((t, i) => (
          <li key={i} style={{ marginBottom: 6 }}>
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}
