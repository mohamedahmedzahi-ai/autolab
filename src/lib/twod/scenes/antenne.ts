/**
 * AutoLab — Scène 2D n°2 : ANTENNE PARABOLIQUE (vue de dessus).
 * Le satellite (ambre) est à l'azimut de la consigne αd ; la parabole (cyan)
 * pointe à l'azimut α calculé par la FTBF. Le faisceau bleu = axe de
 * l'antenne : quand il touche le satellite (ε ≈ 0), le lien passe au vert.
 */
import type { Scene2D } from '../types';
import { P, bgGrid, label, line, arrow, dot, halo, viewTag } from '../common';

export const antenneScene2D: Scene2D = {
  caption: 'Vue de dessus : satellite (consigne αd), parabole pivotante (sortie α), faisceau = axe de pointage',
  build() {
    let beamPulse = 0;
    return (ctx, s, dt, w, h) => {
      beamPulse += dt * 4;
      bgGrid(ctx, w, h);
      viewTag(ctx, w, h, 'ANTENNE PARABOLIQUE — vue de dessus');

      const cx = w * 0.42;
      const cy = h * 0.54;
      const R = Math.min(h * 0.38, w * 0.3);

      // anneau d'azimut + graduations tous les 30°
      ctx.save();
      ctx.strokeStyle = P.steelDark;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.stroke();
      for (let d = 0; d < 360; d += 30) {
        const a = (d * Math.PI) / 180;
        ctx.strokeStyle = 'rgba(143,163,189,0.4)';
        ctx.beginPath();
        ctx.moveTo(cx + (R - 6) * Math.cos(a), cy + (R - 6) * Math.sin(a));
        ctx.lineTo(cx + (R + 6) * Math.cos(a), cy + (R + 6) * Math.sin(a));
        ctx.stroke();
      }
      ctx.restore();

      const aSat = s.yd; // azimut consigne (rad)
      const aAnt = s.y; // azimut antenne (rad)
      const satX = cx + R * Math.cos(aSat);
      const satY = cy + R * Math.sin(aSat);
      const aligned = Math.abs(s.e) < 0.05 * Math.max(1, Math.abs(s.yd));

      // satellite
      halo(ctx, satX, satY, 20, P.amber, 0.45);
      dot(ctx, satX, satY, 8, P.amber, 10);
      label(ctx, `satellite αd = ${((s.yd * 180) / Math.PI).toFixed(0)}°`, satX + 14, satY - 14, P.amber, 11, 'left', true);

      // faisceau de l'antenne (cyan, pulsé) — axe de pointage
      const bx = cx + (R + 26) * Math.cos(aAnt);
      const by = cy + (R + 26) * Math.sin(aAnt);
      ctx.save();
      ctx.strokeStyle = P.cyan;
      ctx.globalAlpha = 0.5 + 0.5 * Math.abs(Math.sin(beamPulse));
      ctx.lineWidth = 1.6 + 1.4 * Math.abs(Math.sin(beamPulse));
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();

      // liaison parabole → satellite
      line(ctx, cx, cy, satX, satY, aligned ? P.green : 'rgba(248,113,113,0.55)', aligned ? 2.6 : 1.6, aligned ? [] : [6, 6]);

      // parabole : disque + rim + focal (orientation aAnt)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(aAnt + Math.PI / 2);
      ctx.fillStyle = P.dark;
      ctx.strokeStyle = aligned ? P.green : P.cyan;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 17, Math.PI * 0.62, Math.PI * 1.38, true); // cuvette
      ctx.arc(0, 4, 21, Math.PI * 1.38, Math.PI * 0.62);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // bras focal + source
      line(ctx, 0, 0, 0, -26, P.steel, 2.2);
      dot(ctx, 0, -28, 3.5, P.cyan, 6);
      ctx.restore();
      // mât
      dot(ctx, cx, cy, 5, P.steelDark, 0);

      label(ctx, `α = ${((s.y * 180) / Math.PI).toFixed(1)}°`, cx - 30, cy + 34, P.cyan, 11.5, 'right', true);
      label(ctx, `ε = ${(((s.yd - s.y) * 180) / Math.PI).toFixed(1)}°`, cx + 16, cy + 34, aligned ? P.green : P.purple, 11.5, 'left', true);
      label(ctx, aligned ? '✓ liaison établie' : 'recherche du satellite…', w - 12, h - 14, aligned ? P.green : P.steel, 11, 'right', true);
      label(ctx, `t = ${s.t.toFixed(2)} s`, 12, h - 14, P.steel, 11);
    };
  },
};
