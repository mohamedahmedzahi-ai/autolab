'use client';

/**
 * AutoLab — Onglet « 2D » du workspace système : la version 2D de la
 * simulation animée. Même principe que l'onglet 3D : la scène est PILOTÉE PAR
 * LE CALCUL — on simule la réponse de la FTBF T = G/(1+G) à un échelon de
 * consigne (moteur RK4 du projet, retard de transport compris), puis on la
 * « lit » en temps réel sur le schéma animé 2D du système (Canvas), avec HUD
 * (t, sortie, ε) et courbe synchronisée avec curseur.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { SysModule } from '@/lib/systems/types';
import type { TF } from '@/lib/engine/tf';
import { closedLoopStepAuto } from '@/lib/engine/loopsim';
import type { Point } from '@/lib/engine/time';
import Plot from '@/lib/components/Plot';
import type { Pt, PlotSeries } from '@/lib/components/Plot';
import { SCENES } from '@/lib/three/scenes';
import { SCENES_2D } from '@/lib/twod/scenes';
import type { SimState } from '@/lib/three/types';

const SPEEDS = [0.5, 1, 2, 5];

function fmt(x: number, d = 2): string {
  if (!isFinite(x)) return '∞';
  if (Object.is(x, -0)) x = 0;
  const s = x.toFixed(d).replace('.', ',');
  return s.replace(/0+$/, '').replace(/,$/, '').replace(/^-/, '\u2212');
}

/** Canvas 2D : boucle rAF → draw(ctx, state) — jamais par des valeurs préchargées. */
function Canvas2D({
  draw,
  stateRef,
  height = 430,
}: {
  draw: (ctx: CanvasRenderingContext2D, s: SimState, dt: number, w: number, h: number) => void;
  stateRef: { current: SimState };
  height?: number;
}) {
  const divRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const div = divRef.current;
    if (!div) return;
    const canvas = document.createElement('canvas');
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = `${height}px`;
    div.appendChild(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cssW = div.clientWidth || 640;
    const resize = () => {
      cssW = div.clientWidth || 640;
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    let raf = 0;
    let alive = true;
    let last = performance.now();
    const loop = () => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.06);
      last = now;
      try {
        draw(ctx, stateRef.current, dt, cssW, height);
      } catch {
        /* la scène ne doit jamais casser la boucle de rendu */
      }
    };
    loop();

    const ro = new ResizeObserver(resize);
    ro.observe(div);
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      if (canvas.parentElement === div) div.removeChild(canvas);
    };
  }, [draw, height, stateRef]);

  return <div className="scene3d" style={{ height }} ref={divRef} />;
}

export function Sim2DTab({ sys, G }: { sys: SysModule; G: TF }) {
  const spec = SCENES[sys.id]; // consigne / sorties / légende partagées avec la 3D
  const scene2d = SCENES_2D[sys.id];
  const [ydDisp, setYdDisp] = useState(spec?.consigne.def ?? 1); // consigne (unité d'affichage)
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [hud, setHud] = useState({ t: 0, y: 0, e: (spec?.consigne.def ?? 1) });

  const ydSI = spec?.deg ? (ydDisp * Math.PI) / 180 : ydDisp;

  // FTBF + stabilité + horizon de simulation — EXACT retard compris (F5) :
  // pour la soufflerie, le retard est DANS la boucle (DDE) : les oscillations
  // et l'instabilité à fort k sont réelles, et détectées sur les données.
  const sim = useMemo(() => closedLoopStepAuto(G, ydSI, 1600), [G, ydSI]);

  // Références mutables lues par la boucle de lecture
  const stateRef = useRef<SimState>({ t: 0, y: 0, yd: ydSI, e: ydSI, playing: false });
  const run = useRef({ t: 0, playing: false, pts: sim.pts, tMax: sim.tMax, yd: ydSI, lastHud: 0 });

  const draw = useMemo(() => scene2d?.build(), [scene2d]);

  // Nouvelle réponse (paramètres ou consigne) → on repart de t = 0, on lance
  useEffect(() => {
    run.current = { t: 0, playing: true, pts: sim.pts, tMax: sim.tMax, yd: ydSI, lastHud: 0 };
    stateRef.current = { t: 0, y: 0, yd: ydSI, e: ydSI, playing: true };
    setPlaying(true);
    setHud({ t: 0, y: 0, e: ydSI });
  }, [sim, ydSI]);

  // Boucle de lecture unique (rAF) : avance t, interpole y, pousse SimState
  useEffect(() => {
    let raf = 0;
    let alive = true;
    let last = performance.now();
    const loop = () => {
      if (!alive) return;
      raf = requestAnimationFrame(loop);
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.06);
      last = now;
      const r = run.current;
      if (r.playing) {
        const rate = (r.tMax / (SCENES[sys.id]?.playDuration ?? 7)) * speed;
        r.t = Math.min(r.t + dt * rate, r.tMax);
        if (r.t >= r.tMax) {
          r.playing = false;
          setPlaying(false);
        }
      }
      // interpolation linéaire de la réponse précalculée
      const pts = r.pts;
      const x = Math.max(0, Math.min(r.t / r.tMax, 1)) * (pts.length - 1);
      const i = Math.floor(x);
      const f = x - i;
      const y = pts[Math.min(i + 1, pts.length - 1)].y * f + pts[i].y * (1 - f);
      const st = { t: r.t, y, yd: r.yd, e: r.yd - y, playing: r.playing };
      stateRef.current = st;
      // HUD ~15 Hz
      if (now - r.lastHud > 66 || !r.playing) {
        r.lastHud = now;
        setHud({ t: r.t, y, e: r.yd - y });
      }
    };
    loop();
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [speed, sys.id]);

  if (!spec || !scene2d || !draw) {
    return (
      <div className="card">
        <h3>Simulation 2D</h3>
        <p className="muted">Pas encore de schéma 2D pour ce système.</p>
      </div>
    );
  }

  const toggle = () => {
    const r = run.current;
    if (r.t >= r.tMax - 1e-9) {
      r.t = 0; // rejouer
    }
    r.playing = !r.playing;
    setPlaying(r.playing);
  };

  // ----- affichage mini-courbe -----
  const span = Math.max(Math.abs(ydSI), 1e-6);
  const clampV = (v: number) =>
    sim.stable ? v : Math.max(-2.6 * span, Math.min(2.6 * span, v));
  const series: PlotSeries[] = [
    {
      pts: sim.pts.map((p: Point): Pt => ({ x: p.t, y: clampV(p.y) })),
      color: '#38bdf8',
      width: 2.2,
    },
    {
      pts: [
        { x: 0, y: ydSI },
        { x: sim.tMax, y: ydSI },
      ],
      color: '#fbbf24',
      width: 1.5,
      dash: '6 4',
    },
  ];
  const ys = sim.pts.map((p) => clampV(p.y)).concat([ydSI, 0]);
  let yMin = Math.min(...ys);
  let yMax = Math.max(...ys);
  const pad = 0.12 * (yMax - yMin || Math.abs(ydSI) || 1);
  yMin -= pad;
  yMax += pad;

  const toDisp = (v: number) => (spec.deg ? (v * 180) / Math.PI : v);
  const outU = spec.deg ? '°' : spec.outUnit;

  return (
    <div className="card">
      <h3>Simulation 2D — le système réel en schéma animé, piloté par la FTBF</h3>
      <p className="muted" style={{ margin: '4px 0 10px', fontSize: 12.5 }}>
        {sys.emoji} {sys.name} — {scene2d.caption}. La commande vient de T(p) = G/(1+G) recalculée à
        chaque réglage (même moteur que la vue 3D).
      </p>

      {!sim.stable && (
        <div className="banner warn" style={{ marginBottom: 10 }}>
          FTBF instable (pôle à partie réelle ≥ 0) : la sortie diverge — le schéma sature.
          Voir l&rsquo;onglet Routh (K ≈ Kcrit).
        </div>
      )}

      <div className="sim3d-wrap">
        <Canvas2D draw={draw} stateRef={stateRef} height={430} />
        <div className="hud3d">
          <span className="hud3d-row">
            t = <b>{fmt(hud.t, 2)} s</b>
          </span>
          <span className="hud3d-row">
            {spec.outLabel} = <b>{fmt(toDisp(hud.y), 2)} {spec.deg ? '°' : spec.outUnit}</b>
          </span>
          <span className="hud3d-row">
            consigne = <b>{fmt(ydDisp, 1)} {spec.consigne.unit}</b>
          </span>
          <span className="hud3d-row">
            ε = <b>{fmt(toDisp(hud.e), 2)} {outU}</b>
          </span>
          <span className={`hud3d-state ${Math.abs(hud.e) < 0.06 * Math.max(1, Math.abs(ydSI)) && hud.t > 0.4 ? 'ok' : ''}`}>
            {playing ? '● lecture' : Math.abs(hud.e) < 0.06 * Math.max(1, Math.abs(ydSI)) && hud.t > 0.4 ? '✓ ε ≈ 0' : '‖ figé'}
          </span>
        </div>
      </div>

      <div className="preset-row" style={{ marginTop: 10 }}>
        <button className="btn small" onClick={toggle}>
          {playing ? '⏸ Pause' : run.current.t > 0 ? '▶ Reprendre' : '▶ Lancer'}
        </button>
        <button
          className="btn small ghost"
          onClick={() => {
            run.current.t = 0;
            run.current.playing = true;
            setPlaying(true);
          }}
        >
          ↺ Rejouer
        </button>
        {SPEEDS.map((s) => (
          <button key={s} className={`btn small ${speed === s ? '' : 'ghost'}`} onClick={() => setSpeed(s)}>
            ×{String(s).replace('.', ',')}
          </button>
        ))}
        <span className="muted" style={{ fontSize: 12, alignSelf: 'center' }}>
          vitesse de lecture
        </span>
      </div>

      <div className="slider-group" style={{ marginTop: 12 }}>
        <div className="slider-head">
          <span className="slider-label">{spec.consigne.label}</span>
          <span className="slider-value">
            {fmt(ydDisp, 1)} {spec.consigne.unit}
          </span>
        </div>
        <input
          type="range"
          min={spec.consigne.min}
          max={spec.consigne.max}
          step={spec.consigne.step}
          value={ydDisp}
          onChange={(e) => setYdDisp(+e.target.value)}
        />
      </div>

      <div style={{ marginTop: 12 }}>
        <Plot
          xMin={0}
          xMax={sim.tMax}
          yMin={yMin}
          yMax={yMax}
          height={170}
          xLabel="t (s)"
          yLabel={spec.outLabel}
          series={series}
          refLines={[{ axis: 'x', at: hud.t, color: '#f87171', dash: '3 3', label: 't' }]}
          markers={[{ x: hud.t, y: clampV(hud.y), color: '#38bdf8', r: 4 }]}
        />
      </div>

      <div style={{ display: 'grid', gap: 6, marginTop: 10 }}>
        {spec.legend.map((l, i) => (
          <p key={i} className="muted" style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55 }}>
            • {l}
          </p>
        ))}
      </div>
    </div>
  );
}
