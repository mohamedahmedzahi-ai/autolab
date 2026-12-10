/**
 * AutoLab — Scène 2D n°3 : RADAR DE POURSUITE (vue de dessus).
 * Le missile (ambre) est à l'azimut de consigne Θs* ; le radar (cyan) — charge
 * Ja = 15 000 ramenée par le réducteur r = 1000 — le poursuit : rotation lente
 * et bien amortie grâce au retour tachymétrique. Le faisceau balaie et suit.
 */
import type { Scene2D } from '../types';
import { P, bgGrid, label, line, dot, halo, viewTag } from '../common';

export const radarScene2D: Scene2D = {
  caption: 'Vue de dessus : missile (consigne Θs*), radar poursuiteur (sortie Θs), faisceau de poursuite',
  build() {
    let pulse = 0;
    return (ctx, s, dt, w, h) => {
      pulse += dt * 3.2;
      bgGrid(ctx, w, h);
      viewTag(ctx, w, h, 'RADAR DE POURSUITE — vue de dessus');

      const cx = w * 0.42;
      const cy = h * 0.52;
      const R = Math.min(h * 0.36, w * 0.3);

      // cercles de portée
      ctx.save();
      for (const f of [0.45, 0.75, 1]) {
        ctx.strokeStyle = 'rgba(56,189,248,0.16)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(cx, cy, R * f, 0, Math.PI * 2);
        ctx.stroke();
      }
      // graduations azimut tous les 30°
      for (let d = 0; d < 360; d += 30) {
        const a = (d * Math.PI) / 180;
        line(ctx, cx + (R - 5) * Math.cos(a), cy + (R - 5) * Math.sin(a), cx + (R + 5) * Math.cos(a), cy + (R + 5) * Math.sin(a), 'rgba(143,163,189,0.35)', 1);
      }
      ctx.restore();

      const aMiss = s.yd; // azimut missile (rad)
      const aRad = s.y; // azimut radar (rad)
      const locked = Math.abs(s.e) < 0.05 * Math.max(1, Math.abs(s.yd));
      const mx = cx + R * 0.78 * Math.cos(aMiss);
      const my = cy + R * 0.78 * Math.sin(aMiss);

      // faisceau de poursuite (secteur cyan derrière l'azimut radar, avec balayage résiduel)
      const beamW = locked ? 0.05 : 0.11;
      ctx.save();
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      grad.addColorStop(0, 'rgba(56,189,248,0.55)');
      grad.addColorStop(1, 'rgba(56,189,248,0.02)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, R, aRad - beamW + 0.02 * Math.sin(pulse * 3), aRad + beamW + 0.02 * Math.sin(pulse * 3));
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // missile (triangle pointé tangentiellement)
      ctx.save();
      ctx.translate(mx, my);
      ctx.rotate(aMiss + Math.PI / 2);
      ctx.fillStyle = locked ? P.green : P.amber;
      ctx.strokeStyle = locked ? P.green : P.amber;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(7, 9);
      ctx.lineTo(-7, 9);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      halo(ctx, mx, my, 16, locked ? P.green : P.amber, 0.3);
      label(ctx, `missile Θs* = ${((s.yd * 180) / Math.PI).toFixed(0)}°`, mx + 16, my - 14, locked ? P.green : P.amber, 11, 'left', true);

      // radar : socle + dôme + drapeau de pointage
      dot(ctx, cx, cy, 9, P.dark, 0);
      ctx.save();
      ctx.strokeStyle = locked ? P.green : P.cyan;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 9, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      line(ctx, cx, cy, cx + R * 0.28 * Math.cos(aRad), cy + R * 0.28 * Math.sin(aRad), locked ? P.green : P.cyan, 3);

      label(ctx, `Θs = ${((s.y * 180) / Math.PI).toFixed(1)}°`, cx + 16, cy + 30, locked ? P.green : P.cyan, 11.5, 'left', true);
      label(ctx, locked ? '✓ missile verrouillé' : `ε = ${(((s.yd - s.y) * 180) / Math.PI).toFixed(1)}° — poursuite…`, w - 12, h - 14, locked ? P.green : P.purple, 11, 'right', true);
      label(ctx, `t = ${s.t.toFixed(2)} s`, 12, h - 14, P.steel, 11);
    };
  },
};
