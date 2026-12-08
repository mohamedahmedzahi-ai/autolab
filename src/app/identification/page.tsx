'use client';

/**
 * AutoLab — Atelier « Identification Bode » (Phase 3, recette n°5 des annales —
 * le « 4 points » du DS 2026) : lire le diagramme asymptotique d'une FTBO
 * cachée — pentes → facteurs, cassures → constantes de temps, ancrage BF → K,
 * paliers de phase → multiplicités. Exercices aléatoires (graine
 * reproductible) ou cible exacte du DS 2026, tolérances d'examen (±0,05 décade,
 * ±1 dB), chrono « objectif 3 minutes » et série de scores.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Plot from '@/lib/components/Plot';
import type { Pt, PlotSeries, PlotRefLine } from '@/lib/components/Plot';
import {
  DS2026_CIBLE,
  mulberry32,
  randomIdExercise,
  idAsymSegments,
  idExactGainDB,
  idPhaseDeg,
  idPaliers,
  idSpecToString,
  idWindow,
  compareIdAnswers,
} from '@/lib/engine/identification';
import type { IdSpec, IdVerdict } from '@/lib/engine/identification';

const ACCENT = '#38bdf8';
const AMBER = '#fbbf24';
const VIOLET = '#a78bfa';
const GREEN = '#34d399';

const STATS_KEY = 'autolab-id-v1';

interface Stats {
  streak: number;
  best: number;
  perfect: number;
  tries: number;
}

interface Row {
  w: string;
  kind: 'pole' | 'zero';
  mult: 1 | 2;
}

function parseNum(s: string): number {
  const x = parseFloat(s.replace(/\s/g, '').replace(',', '.'));
  return isFinite(x) ? x : NaN;
}

function fmtI(x: number): string {
  return String(Math.round(x * 100) / 100);
}

function mmss(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export default function IdentificationPage() {
  const [spec, setSpec] = useState<IdSpec | null>(null);
  const [mode, setMode] = useState<'alea' | 'ds2026'>('alea');
  const [seed, setSeed] = useState<number | null>(null);
  const [seedInput, setSeedInput] = useState('');
  const [kStr, setKStr] = useState('');
  const [alphaSel, setAlphaSel] = useState<0 | 1 | 2>(1);
  const [rows, setRows] = useState<Row[]>([{ w: '', kind: 'pole', mult: 1 }]);
  const [verdict, setVerdict] = useState<IdVerdict | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [overlay, setOverlay] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const [t0, setT0] = useState<number | null>(null);
  const [now, setNow] = useState<number>(0);
  const [running, setRunning] = useState(false);
  const [stats, setStats] = useState<Stats>({ streak: 0, best: 0, perfect: 0, tries: 0 });
  const [loaded, setLoaded] = useState(false);

  // stats persistées (SSG-safe : localStorage uniquement côté client)
  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STATS_KEY);
      if (raw) setStats(JSON.parse(raw) as Stats);
    } catch {
      /* quota / privé */
    }
    setLoaded(true);
  }, []);
  useEffect(() => {
    if (!loaded) return;
    try {
      window.localStorage.setItem(STATS_KEY, JSON.stringify(stats));
    } catch {
      /* quota / privé */
    }
  }, [stats, loaded]);

  // chrono
  useEffect(() => {
    if (!running) return;
    setNow(Date.now());
    const id = window.setInterval(() => setNow(Date.now()), 500);
    return () => window.clearInterval(id);
  }, [running]);

  const startExercise = useCallback((m: 'alea' | 'ds2026', fixedSeed?: number) => {
    if (m === 'ds2026') {
      setSpec(DS2026_CIBLE);
      setSeed(null);
    } else {
      const sd = fixedSeed ?? Math.floor(Math.random() * 1e9);
      setSeed(sd);
      setSpec(randomIdExercise(mulberry32(sd)));
    }
    setMode(m);
    setKStr('');
    setAlphaSel(1);
    setRows([{ w: '', kind: 'pole', mult: 1 }]);
    setVerdict(null);
    setRevealed(false);
    setErr(null);
    setT0(Date.now());
    setRunning(true);
  }, []);

  useEffect(() => {
    startExercise('alea');
  }, [startExercise]);

  // ------------------------------- courbes -------------------------------

  const win = useMemo(() => (spec ? idWindow(spec) : { wMin: 0.01, wMax: 100 }), [spec]);

  const asymPts = useMemo<Pt[]>(() => {
    if (!spec) return [];
    const out: Pt[] = [];
    for (const seg of idAsymSegments(spec, win.wMin, win.wMax)) {
      if (seg.wEnd <= seg.wStart) continue;
      const n = Math.max(1, Math.ceil(Math.log10(seg.wEnd / seg.wStart) * 8));
      for (let i = 0; i < n; i++) {
        const w = seg.wStart * Math.pow(seg.wEnd / seg.wStart, i / n);
        out.push({ x: w, y: seg.dBStart + seg.slope * Math.log10(w / seg.wStart) });
      }
      out.push({ x: seg.wEnd, y: seg.dBStart + seg.slope * Math.log10(seg.wEnd / seg.wStart) });
    }
    return out;
  }, [spec, win]);

  const phasePts = useMemo<Pt[]>(() => {
    if (!spec) return [];
    const out: Pt[] = [];
    const n = 220;
    for (let i = 0; i <= n; i++) {
      const w = Math.pow(10, Math.log10(win.wMin) + ((Math.log10(win.wMax) - Math.log10(win.wMin)) * i) / n);
      out.push({ x: w, y: idPhaseDeg(spec, w) });
    }
    return out;
  }, [spec, win]);

  const paliers = useMemo(() => (spec ? idPaliers(spec) : []), [spec]);

  const exactPts = useMemo<Pt[]>(() => {
    if (!spec || !revealed) return [];
    const out: Pt[] = [];
    const n = 260;
    for (let i = 0; i <= n; i++) {
      const w = Math.pow(10, Math.log10(win.wMin) + ((Math.log10(win.wMax) - Math.log10(win.wMin)) * i) / n);
      out.push({ x: w, y: idExactGainDB(spec, w) });
    }
    return out;
  }, [spec, win, revealed]);

  // réponse de l'étudiant → sa propre asymptote (auto-contrôle visuel)
  const studentSpec = useMemo<IdSpec | null>(() => {
    const K = parseNum(kStr);
    if (!(K > 0)) return null;
    const br = rows
      .map((r) => ({ w: parseNum(r.w), kind: r.kind, mult: r.mult as number }))
      .filter((b) => b.w > 0);
    return { K, alpha: alphaSel, breaks: br };
  }, [kStr, rows, alphaSel]);

  const studentPts = useMemo<Pt[]>(() => {
    if (!studentSpec || !overlay) return [];
    const out: Pt[] = [];
    for (const seg of idAsymSegments(studentSpec, win.wMin, win.wMax)) {
      if (seg.wEnd <= seg.wStart) continue;
      const n = Math.max(1, Math.ceil(Math.log10(seg.wEnd / seg.wStart) * 8));
      for (let i = 0; i < n; i++) {
        const w = seg.wStart * Math.pow(seg.wEnd / seg.wStart, i / n);
        out.push({ x: w, y: seg.dBStart + seg.slope * Math.log10(w / seg.wStart) });
      }
      out.push({ x: seg.wEnd, y: seg.dBStart + seg.slope * Math.log10(seg.wEnd / seg.wStart) });
    }
    return out;
  }, [studentSpec, overlay, win]);

  // cadrage Y (le diagramme mystère reste toujours lisible)
  const gRange = useMemo(() => {
    if (!asymPts.length) return { yMin: -40, yMax: 40 };
    let lo = Infinity;
    let hi = -Infinity;
    for (const p of asymPts) {
      lo = Math.min(lo, p.y);
      hi = Math.max(hi, p.y);
    }
    let yMin = Math.floor((lo - 12) / 20) * 20;
    let yMax = Math.ceil((hi + 12) / 20) * 20;
    if (yMax - yMin < 40) yMax = yMin + 40;
    return { yMin, yMax };
  }, [asymPts]);

  const pRange = useMemo(() => {
    if (!paliers.length) return { yMin: -180, yMax: 0 };
    const lo = Math.min(...paliers);
    const hi = Math.max(...paliers, 0);
    return {
      yMin: Math.floor((lo - 25) / 45) * 45,
      yMax: Math.ceil((hi + 25) / 45) * 45,
    };
  }, [paliers]);

  const gainRefLines = useMemo<PlotRefLine[]>(() => {
    const out: PlotRefLine[] = [{ axis: 'y', at: 0, color: 'rgba(148,163,184,0.5)', dash: '3 4', label: '0 dB' }];
    if (spec && revealed)
      for (const b of spec.breaks)
        out.push({ axis: 'x', at: b.w, color: 'rgba(251,191,36,0.5)', dash: '4 4', label: `ω = ${fmtI(b.w)}` });
    return out;
  }, [spec, revealed]);

  const phaseRefLines = useMemo<PlotRefLine[]>(() => {
    const out: PlotRefLine[] = [];
    const seen = new Set<number>();
    for (const p of paliers) {
      const key = Math.round(p);
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ axis: 'y', at: p, color: 'rgba(148,163,184,0.4)', dash: '3 4', label: `${p}°` });
    }
    if (spec && revealed)
      for (const b of spec.breaks)
        out.push({ axis: 'x', at: b.w, color: 'rgba(251,191,36,0.5)', dash: '4 4' });
    return out;
  }, [paliers, spec, revealed]);

  const gainSeries = useMemo<PlotSeries[]>(() => {
    const s: PlotSeries[] = [
      { pts: asymPts, color: ACCENT, width: 2.6 },
      { pts: studentPts, color: VIOLET, width: 1.9, dash: '7 5', opacity: 0.9 },
      { pts: exactPts, color: GREEN, width: 1.8, dash: '2 4', opacity: 0.95 },
    ];
    return s.filter((x) => x.pts.length > 0);
  }, [asymPts, studentPts, exactPts]);

  const phaseSeries = useMemo<PlotSeries[]>(
    () => (phasePts.length ? [{ pts: phasePts, color: ACCENT, width: 2.4 }] : []),
    [phasePts],
  );

  // ------------------------------- actions -------------------------------

  function setRow(i: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  }

  function validate() {
    if (!spec) return;
    const K = parseNum(kStr);
    if (!(K > 0)) {
      setErr('Saisir le gain K (lecture du palier BF, ou |G| = K/ω^α à ω = 1).');
      return;
    }
    setErr(null);
    const breaks = rows
      .map((r) => ({ w: parseNum(r.w), kind: r.kind, mult: r.mult as number }))
      .filter((b) => b.w > 0);
    const v = compareIdAnswers(spec, { K, alpha: alphaSel, breaks });
    const t = t0 !== null ? Date.now() - t0 : 0;
    setVerdict(v);
    setRevealed(true);
    setRunning(false);
    setNow(t0 !== null ? t0 + t : Date.now());
    setStats((s) => {
      const streak = v.perfect ? s.streak + 1 : 0;
      return {
        streak,
        best: Math.max(s.best, streak),
        perfect: s.perfect + (v.perfect ? 1 : 0),
        tries: s.tries + 1,
      };
    });
  }

  function replay() {
    if (!spec) return;
    setKStr('');
    setAlphaSel(1);
    setRows([{ w: '', kind: 'pole', mult: 1 }]);
    setVerdict(null);
    setRevealed(false);
    setErr(null);
    setT0(Date.now());
    setRunning(true);
  }

  function loadSeed() {
    const sd = parseInt(seedInput.replace(/\s/g, ''), 10);
    if (isFinite(sd)) startExercise('alea', sd);
  }

  const elapsed = t0 !== null ? now - t0 : 0;
  const chrono = mmss(elapsed);

  // ------------------------------- rendu -------------------------------

  return (
    <main className="container">
      <div style={{ paddingTop: 28 }}>
        <h1 style={{ fontSize: 26, margin: '0 0 6px' }}>Atelier — Identification Bode</h1>
        <p className="muted" style={{ margin: '0 0 8px', maxWidth: 820 }}>
          La recette n°5 des annales (2016 → 2026) : une FTBO se cache derrière son diagramme
          asymptotique. Lire les <b>pentes</b> (facteurs), les <b>cassures</b> (ω = 1/τ),
          l&apos;<b>ancrage BF</b> (gain K) et les <b>paliers de phase</b> (multiplicités) —
          puis vérifier aux tolérances de l&apos;examen : ±0,05 décade et ±1 dB.
        </p>
        <div className="preset-row" style={{ marginBottom: 4 }}>
          <span className="pill accent">Recette n°5 — le 4 pts du DS 2026</span>
          <span className="pill">annales 2016/2017/2018/2019/2026</span>
          <span className="pill warn">objectif : cible 2026 en moins de 3 min</span>
          <span className="pill good">série : {stats.streak} · record : {stats.best}</span>
        </div>
      </div>

      {/* barre d'exercices */}
      <div className="card" style={{ marginTop: 16 }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
          <button
            className={`btn small ${mode === 'alea' ? 'active' : 'ghost'}`}
            onClick={() => startExercise('alea')}
          >
            Exercice aléatoire
          </button>
          <button
            className={`btn small ${mode === 'ds2026' ? 'active' : 'ghost'}`}
            onClick={() => startExercise('ds2026')}
          >
            Cible DS 2026
          </button>
          <button className="btn small ghost" onClick={replay} disabled={!revealed}>
            Rejouer cette cible
          </button>
          <span style={{ opacity: 0.35 }}>|</span>
          <span className="muted" style={{ fontSize: 13 }}>
            chrono <b style={{ color: '#38bdf8', fontFamily: 'var(--font-mono)' }}>{chrono}</b>
          </span>
          <span style={{ opacity: 0.35 }}>|</span>
          <span className="muted" style={{ fontSize: 13 }}>
            parfaits : <b>{stats.perfect}/{stats.tries}</b>
          </span>
          <span style={{ flexGrow: 1 }} />
          {seed !== null && (
            <span className="muted" style={{ fontSize: 12.5, fontFamily: 'var(--font-mono)' }}>
              graine #{seed}
            </span>
          )}
          <input
            className="tp-input"
            style={{ width: 110 }}
            placeholder="graine #…"
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadSeed()}
          />
          <button className="btn small ghost" onClick={loadSeed}>
            Charger
          </button>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: 'minmax(0, 1fr) 330px', alignItems: 'start', marginTop: 16 }}>
        {/* ---------------- diagramme mystère ---------------- */}
        <div className="card">
          <h3>Diagramme à identifier {mode === 'ds2026' ? '— cible exacte du DS 2026 (partie B)' : '— FTBO cachée'}</h3>
          <Plot
            width={720}
            height={235}
            xLog
            xMin={win.wMin}
            xMax={win.wMax}
            yMin={gRange.yMin}
            yMax={gRange.yMax}
            xLabel="ω (rad/s)"
            yLabel="|G| (dB)"
            series={gainSeries}
            refLines={gainRefLines}
          />
          <div className="plot-caption" style={{ marginTop: -2 }}>
            Gain asymptotique (les « mesures ») —
            {overlay ? ' votre lecture en violet, la courbe exacte en vert après validation' : ' pente = −20·α + 20·(zéros) − 20·(pôles) dB/déc'}
            {revealed ? ' · cassures révélées en pointillé ambre' : ''}
          </div>
          <div className="etude-legend" style={{ marginTop: 6 }}>
            <span><i className="legend-dot" style={{ background: ACCENT }} /> asymptotes (caché)</span>
            {studentPts.length > 0 && (
              <span><i className="legend-dot" style={{ background: VIOLET }} /> votre réponse</span>
            )}
            {revealed && <span><i className="legend-dot" style={{ background: GREEN }} /> |G| exacte</span>}
          </div>
          <Plot
            width={720}
            height={215}
            xLog
            xMin={win.wMin}
            xMax={win.wMax}
            yMin={pRange.yMin}
            yMax={pRange.yMax}
            xLabel="ω (rad/s)"
            yLabel="φ (°)"
            series={phaseSeries}
            refLines={phaseRefLines}
          />
          <div className="plot-caption" style={{ marginTop: -2 }}>
            Phase exacte — les paliers (pointillés) comptent les intégrations et les multiplicités :
            −90°·α en BF, ±90° par cassure (×2 si double).
          </div>
        </div>

        {/* ---------------- réponse ---------------- */}
        <div className="card">
          <h3>Votre lecture</h3>
          <div className="slider-group" style={{ margin: '10px 0 0' }}>
            <div className="slider-head">
              <span className="slider-label">Gain K</span>
            </div>
            <input
              className="tp-input"
              style={{ width: '100%' }}
              inputMode="decimal"
              placeholder="ex. 10"
              value={kStr}
              onChange={(e) => setKStr(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && validate()}
            />
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              classe 0 : niveau du palier BF · classe α ≥ 1 : |G| = K/ω^α (à ω = 1, |G| = K)
            </div>
          </div>

          <div className="slider-group" style={{ margin: '14px 0 0' }}>
            <div className="slider-head">
              <span className="slider-label">Classe α (intégrateurs 1/p)</span>
            </div>
            <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
              {([0, 1, 2] as const).map((a) => (
                <button
                  key={a}
                  className={`btn small ${alphaSel === a ? 'active' : 'ghost'}`}
                  style={{ flex: 1 }}
                  onClick={() => setAlphaSel(a)}
                >
                  α = {a}
                </button>
              ))}
            </div>
            <div className="muted" style={{ fontSize: 12, marginTop: 4 }}>
              pente BF = −20·α dB/déc (palier si α = 0)
            </div>
          </div>

          <div className="slider-group" style={{ margin: '14px 0 0' }}>
            <div className="slider-head">
              <span className="slider-label">Cassures (ω = 1/τ)</span>
            </div>
            {rows.map((r, i) => (
              <div key={i} style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 6 }}>
                <input
                  className="tp-input"
                  style={{ width: 84 }}
                  inputMode="decimal"
                  placeholder="ω"
                  value={r.w}
                  onChange={(e) => setRow(i, { w: e.target.value })}
                  onKeyDown={(e) => e.key === 'Enter' && validate()}
                />
                <button
                  className={`btn small ${r.kind === 'pole' ? 'active' : 'ghost'}`}
                  style={{ padding: '6px 9px' }}
                  title={r.kind === 'pole' ? 'pente −20 dB/déc : facteur 1/(1+τp)' : 'pente +20 dB/déc : facteur (1+τp)'}
                  onClick={() => setRow(i, { kind: r.kind === 'pole' ? 'zero' : 'pole' })}
                >
                  {r.kind === 'pole' ? 'pôle −20' : 'zéro +20'}
                </button>
                <button
                  className={`btn small ${r.mult === 2 ? 'active' : 'ghost'}`}
                  style={{ padding: '6px 9px' }}
                  title={r.mult === 2 ? 'Δpente = ±40 dB/déc : facteur au carré' : 'Δpente = ±20 dB/déc'}
                  onClick={() => setRow(i, { mult: r.mult === 2 ? 1 : 2 })}
                >
                  ×{r.mult}
                </button>
                <button
                  className="brique-x"
                  title="Retirer"
                  onClick={() => setRows((rs) => rs.filter((_, j) => j !== i))}
                  disabled={rows.length <= 1}
                >
                  ×
                </button>
              </div>
            ))}
            <button
              className="btn small ghost"
              style={{ marginTop: 8 }}
              onClick={() => setRows((rs) => [...rs, { w: '', kind: 'pole', mult: 1 }])}
            >
              + Ajouter une cassure
            </button>
          </div>

          <label style={{ display: 'flex', gap: 8, alignItems: 'center', marginTop: 14, fontSize: 13, cursor: 'pointer' }}>
            <input type="checkbox" checked={overlay} onChange={(e) => setOverlay(e.target.checked)} />
            superposer ma lecture sur le diagramme
          </label>

          {err && <p style={{ color: '#f87171', margin: '10px 0 0', fontSize: 13 }}>{err}</p>}

          <button className="btn" style={{ width: '100%', marginTop: 12 }} onClick={validate} disabled={revealed}>
            {revealed ? 'Réponse envoyée' : 'Valider ma lecture'}
          </button>
          <p className="muted" style={{ fontSize: 12, margin: '8px 0 0' }}>
            tolérances : K à ±1 dB, cassures à ±0,05 décade (±12 %), genre et multiplicité exacts.
          </p>
        </div>
      </div>

      {/* ---------------- verdict & révélation ---------------- */}
      {verdict && spec && (
        <div className="card" style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Résultat</h3>
            <span className={`pill ${verdict.perfect ? 'good' : verdict.score >= 70 ? 'warn' : 'bad'}`}>
              score {verdict.score}/100{verdict.perfect ? ' — parfait' : ''}
            </span>
            <span className="pill">temps : {chrono}{elapsed < 180000 ? '' : ' (au-delà des 3 min)'}</span>
            {mode === 'ds2026' && verdict.perfect && elapsed < 180000 && (
              <span className="pill good">cible 2026 reproduite en aveugle, dans le temps imparti</span>
            )}
            <span className="pill">série : {stats.streak}</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '6px 22px', marginTop: 12 }}>
            <div>
              <div className="muted" style={{ fontSize: 12.5, marginBottom: 4 }}>Gain et classe</div>
              <div className={`pill ${verdict.kOk ? 'good' : 'bad'}`}>{verdict.kMsg}</div>{' '}
              <div className={`pill ${verdict.alphaOk ? 'good' : 'bad'}`} style={{ marginTop: 6 }}>{verdict.alphaMsg}</div>
            </div>
            <div>
              <div className="muted" style={{ fontSize: 12.5, marginBottom: 4 }}>Cassures ({verdict.matched}/{verdict.truthCount} retrouvées)</div>
              {verdict.breakMsgs.map((m, i) => (
                <div key={i} className={`pill ${verdict.breakOks[i] ? 'good' : 'bad'}`} style={{ marginTop: i ? 6 : 0 }}>
                  {m}
                </div>
              ))}
              {verdict.missing.map((b, i) => (
                <div key={`m${i}`} className="pill warn" style={{ marginTop: 6 }}>
                  manquante : ω = {fmtI(b.w)} rad/s ({b.kind === 'pole' ? 'pôle' : 'zéro'}{b.mult === 2 ? ' ×2' : ''})
                </div>
              ))}
              {verdict.truthCount === 0 && <div className="pill good">aucune cassure — système d&apos;ordre 0 en BF</div>}
            </div>
          </div>

          <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(148,163,184,0.18)' }}>
            <div className="muted" style={{ fontSize: 12.5, marginBottom: 6 }}>
              Révélation — la FTBO cachée {spec.origine ? `(${spec.origine})` : ''}
            </div>
            <div className="formula" style={{ fontSize: 17 }}>
              G(p) = {idSpecToString(spec)}
            </div>
            <table className="data" style={{ marginTop: 10 }}>
              <thead>
                <tr>
                  <th>cassure ω (rad/s)</th>
                  <th>facteur</th>
                  <th>τ = 1/ω (s)</th>
                  <th>multiplicité</th>
                  <th>Δpente (dB/déc)</th>
                </tr>
              </thead>
              <tbody>
                {spec.breaks.length === 0 && (
                  <tr><td colSpan={5}>aucune — G(p) = K/p^α</td></tr>
                )}
                {[...spec.breaks]
                  .sort((a, b) => a.w - b.w)
                  .map((b, i) => (
                    <tr key={i} className={verdict.missing.some((m) => Math.abs(m.w - b.w) < 1e-9) ? '' : 'hi'}>
                      <td className="num">{fmtI(b.w)}</td>
                      <td>{b.kind === 'pole' ? 'pôle 1/(1+τp)' : 'zéro (1+τp)'}</td>
                      <td className="num">{fmtI(1 / b.w)}</td>
                      <td className="num">{b.mult}</td>
                      <td className="num">{b.kind === 'pole' ? '−' : '+'}{20 * b.mult}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <p className="muted" style={{ margin: '10px 0 0', fontSize: 13 }}>
              paliers de phase : {paliers.map((p) => `${p}°`).join(' → ')} — classe α = {spec.alpha},
              pente BF {spec.alpha === 0 ? '0 (palier)' : `−${20 * spec.alpha} dB/déc`}.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
            <button className="btn" onClick={() => startExercise(mode)}>
              Nouvel exercice
            </button>
            <button className="btn ghost" onClick={replay}>
              Refaire cette cible
            </button>
          </div>
        </div>
      )}

      {/* ---------------- méthode ---------------- */}
      <div className="grid cols-2" style={{ marginTop: 16, marginBottom: 40 }}>
        <div className="card">
          <h3>La recette de lecture (5 réflexes)</h3>
          <ol style={{ margin: '10px 0 0', paddingLeft: 20, lineHeight: 1.75, fontSize: 13.5 }}>
            <li><b>Pente BF</b> : −20·α dB/déc ⟹ classe α (0, 1 ou 2). Contrôle : palier de phase BF = −90°·α.</li>
            <li><b>Chaque cassure</b> : la pente plonge ⟹ pôle 1/(1+τp) ; remonte ⟹ zéro (1+τp).</li>
            <li><b>Δpente ±40 dB/déc</b> ⟹ multiplicité 2 (facteur au carré) — palier de phase ±180° pour confirmer.</li>
            <li><b>ω de cassure = 1/τ</b> (lire la graduation, τ en secondes).</li>
            <li><b>Gain K</b> : palier BF (classe 0) ou droite |G| = K/ω^α prolongée (classe ≥ 1 : à ω = 1, |G| = K).</li>
          </ol>
        </div>
        <div className="card">
          <h3>La cible du DS 2026</h3>
          <p className="muted" style={{ margin: '8px 0 0', fontSize: 13.5, lineHeight: 1.7 }}>
            La partie B (4 pts) donne le diagramme asymptotique de
            10(1+4p)/[p(1+5p)(1+p)²] : cassures <b>1/5, 1/4 et 1 rad/s</b>, pentes
            <b> −1, −2, −1 puis −3 dB/déc</b>, paliers de phase <b>−π/2, −π, −3π/2</b>.
            Mode « Cible DS 2026 » : reproduction en aveugle, objectif 3 minutes —
            la même structure revient depuis 2016.
          </p>
        </div>
      </div>
    </main>
  );
}
