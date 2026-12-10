/**
 * AutoLab — Scène 2D n°1 : SUIVEUR SOLAIRE (vue de côté).
 * Le soleil (ambre) est sur le demi-cercle 0 → 180° ; le panneau PV pivote à
 * l'angle θ calculé par la FTBF. L'écart entre la normale cyan du panneau et
 * le rayon ambré du soleil, c'est L'ERREUR ε : quand elle s'annule, le rayon
 * passe au vert et le panneau « regarde » le soleil.
 */
import type { Scene2D } from '../types';
import { P, bgGrid, label, line, arrow, dot, halo, viewTag } from '../common';

export const pvScene2D: Scene2D = {
  caption: 'Vue de côté : soleil (consigne), panneau pivotant (sortie θ), rayon = erreur ε',
  build() {
    return (ctx, s, dt, w, h) => {
      bgGrid(ctx, w, h);
      viewTag(ctx, w, h, 'SUIVEUR SOLAIRE — vue de côté');

      const cx = w / 2;
      const base = h - 64;
      const R = Math.min(h - 130, w * 0.34); // rayon du demi-cercle solaire
      // Conversion des angles : azimut du cours a = 0 (Est, droite) → 180° (Ouest, gauche),
      // mesuré depuis l'horizon vers le zénith. Écran : angle math CCW, y vers le bas.
      const scr = (deg: number) => ((180 - deg) * Math.PI) / 180;
      const thS = (s.yd * 180) / Math.PI; // consigne soleil (deg)
      const thP = (s.y * 180) / Math.PI; // panneau (deg)
      const eDeg = Math.abs(thS - thP);

      // horizon + marques 0/90/180
      line(ctx, 24, base, w - 24, base, P.steelDark, 2);
      label(ctx, 'Est 0°', 26, base + 16, P.steel, 10.5);
      label(ctx, '180° Ouest', w - 26, base + 16, P.steel, 10.5, 'right');

      // soleil sur le demi-cercle
      const sx = cx + R * Math.cos(scr(thS));
      const sy = base - R * Math.sin(scr(thS));
      halo(ctx, sx, sy, 34, P.amber, 0.5);
      dot(ctx, sx, sy, 13, P.amber, 12);
      // rayons du soleil
      ctx.save();
      ctx.strokeStyle = P.amber;
      ctx.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(sx + 17 * Math.cos(a), sy + 17 * Math.sin(a));
        ctx.lineTo(sx + 24 * Math.cos(a), sy + 24 * Math.sin(a));
        ctx.stroke();
      }
      ctx.restore();
      label(ctx, `soleil θC = ${thS.toFixed(1)}°`, sx + 20, sy - 18, P.amber, 11, 'left', true);

      // socle + moteur
      ctx.fillStyle = P.dark;
      ctx.fillRect(cx - 26, base - 14, 52, 14);
      ctx.fillStyle = P.steelDark;
      ctx.fillRect(cx - 8, base - 46, 16, 32);
      dot(ctx, cx, base - 46, 9, P.steelDark, 0);

      // panneau : rectangle pivotant autour du pivot (cx, base-46)
      const pivY = base - 46;
      const pl = Math.max(64, R * 0.62); // demi-longueur du panneau
      const a = scr(thP); // même conversion
      ctx.save();
      ctx.translate(cx, pivY);
      ctx.rotate(-a); // y écran vers le bas → rotation inverse
      const grad = ctx.createLinearGradient(-pl, -8, pl, 8);
      grad.addColorStop(0, '#0e2f45');
      grad.addColorStop(1, '#12507a');
      ctx.fillStyle = grad;
      ctx.strokeStyle = eDeg < 3 ? P.green : P.cyan;
      ctx.lineWidth = 2.5;
      ctx.fillRect(-pl, -9, 2 * pl, 18);
      ctx.strokeRect(-pl, -9, 2 * pl, 18);
      // cellules
      ctx.strokeStyle = 'rgba(56,189,248,0.35)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 6; i++) {
        const x = -pl + (i * 2 * pl) / 6;
        ctx.beginPath();
        ctx.moveTo(x, -9);
        ctx.lineTo(x, 9);
        ctx.stroke();
      }
      ctx.restore();

      // normale du panneau (cyan) — le panneau « regarde » à thP
      const nx = cx + 42 * Math.cos(a);
      const ny = pivY - 42 * Math.sin(a);
      arrow(ctx, cx, pivY, nx, ny, P.cyan, 2.5, 9);
      label(ctx, `panneau θ = ${thP.toFixed(1)}°`, cx + 48, pivY - 44, P.cyan, 11, 'left', true);

      // rayon soleil → panneau : vert si aligné
      const rayCol = eDeg < 3 ? P.green : P.amber;
      line(ctx, sx, sy, cx, pivY, rayCol, eDeg < 3 ? 3 : 1.8, eDeg < 3 ? [] : [7, 6]);
      dot(ctx, cx, pivY, 4, rayCol, 8);

      // arc de l'erreur ε
      if (eDeg > 2.5) {
        ctx.save();
        ctx.strokeStyle = P.purple;
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(cx, pivY, 60, -scr(thP), -scr(thS), thS > thP);
        ctx.stroke();
        ctx.restore();
        const am = (scr(thP) + scr(thS)) / 2;
        label(ctx, `ε = ${eDeg.toFixed(1)}°`, cx + 76 * Math.cos(am), pivY - 76 * Math.sin(am), P.purple, 11.5, 'center', true);
      } else {
        label(ctx, `ε = ${eDeg.toFixed(1)}° → aligné`, cx + 96, pivY - 60, P.green, 11.5, 'left', true);
      }

      // t = ... (temps simulé)
      label(ctx, `t = ${s.t.toFixed(2)} s`, w - 12, h - 14, P.steel, 11, 'right', true);
    };
  },
};
