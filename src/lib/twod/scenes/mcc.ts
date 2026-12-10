/**
 * AutoLab — Scène 2D n°4 : MOTEUR CC (asservissement de vitesse, vue de face).
 * Le volant d'inertie tourne à la vitesse Ω calculée par la double boucle
 * (correcteur R + retour tachymétrique ke) ; le tachymètre à aiguille lit Ω
 * (aiguille cyan) contre le repère de consigne Ωc (ambre).
 */
import type { Scene2D } from '../types';
import { P, bgGrid, label, line, arrow, dot, gauge, viewTag } from '../common';

const OMEGA_GAUGE = 320; // rad/s fond d'échelle (identique à la 3D)

export const mccScene2D: Scene2D = {
  caption: 'Vue de face : volant d\u2019inertie à Ω (cyan), tachymètre avec repère de consigne Ωc (ambre)',
  build() {
    let phi = 0; // angle de rotation du volant (visuel)
    return (ctx, s, dt, w, h) => {
      bgGrid(ctx, w, h);
      viewTag(ctx, w, h, 'MOTEUR CC — vue de face');

      // vitesse visuelle bornée (Ω peut atteindre 260 rad/s : ralentir pour l'écran)
      const omegaVis = Math.sign(s.y) * Math.min(Math.abs(s.y) * 0.06, 9);
      phi += dt * omegaVis;

      // --- bâti moteur (gauche) ---
      const mx = w * 0.3;
      const my = h * 0.5;
      ctx.fillStyle = P.dark;
      ctx.strokeStyle = P.steelDark;
      ctx.lineWidth = 2;
      ctx.fillRect(mx - 66, my - 44, 132, 88);
      ctx.strokeRect(mx - 66, my - 44, 132, 88);
      // ailettes de refroidissement
      ctx.strokeStyle = 'rgba(143,163,189,0.5)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 5; i++) {
        const x = mx - 56 + i * 12;
        ctx.beginPath();
        ctx.moveTo(x, my - 44);
        ctx.lineTo(x, my - 56);
        ctx.stroke();
      }
      label(ctx, 'moteur CC', mx, my + 58, P.steel, 11, 'center', true);
      label(ctx, 'R · ke · km', mx, my - 70, P.steel, 10.5, 'center');

      // --- volant d'inertie (droite du bâti) ---
      const fx = mx + 116;
      const fy = my;
      line(ctx, mx + 66, my, fx, fy, P.steel, 5); // arbre
      dot(ctx, fx, fy, 46, '#132036', 0);
      ctx.save();
      ctx.strokeStyle = P.steelDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(fx, fy, 46, 0, Math.PI * 2);
      ctx.stroke();
      // rayons (tournent à la vitesse visuelle)
      ctx.translate(fx, fy);
      ctx.rotate(phi);
      ctx.strokeStyle = P.cyan;
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(40 * Math.cos(a), 40 * Math.sin(a));
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(56,189,248,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      dot(ctx, fx, fy, 7, P.steel, 0);
      label(ctx, 'volant d\u2019inertie J', fx, fy + 66, P.steel, 11, 'center', true);
      // flèche de sens de rotation
      const cw = s.y >= 0 ? 1 : -1;
      ctx.save();
      ctx.strokeStyle = P.cyanSoft;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(fx, fy, 56, -0.9 * cw, 0.5 * cw, cw < 0);
      ctx.stroke();
      ctx.restore();
      const ha = 0.5 * cw;
      arrow(ctx, fx + 56 * Math.cos(ha), fy + 56 * Math.sin(ha), fx + 56 * Math.cos(ha) - 8 * Math.sin(ha) * cw, fy + 56 * Math.sin(ha) + 8 * Math.cos(ha) * cw, P.cyanSoft, 1.6, 6);

      // --- tachymètre à aiguille (droite) ---
      const gx = w * 0.78;
      const gy = h * 0.52;
      const gr = Math.min(78, h * 0.3);
      gauge(
        ctx,
        gx,
        gy,
        gr,
        Math.abs(s.y) / OMEGA_GAUGE,
        P.cyan,
        Math.abs(s.yd) / OMEGA_GAUGE,
        `Ωc = ${s.yd.toFixed(0)} rad/s`,
        `Ω = ${s.y.toFixed(1)} rad/s`,
        'consigne',
      );
      label(ctx, 'tachymètre (retour ke)', gx, gy - gr - 20, P.steel, 11, 'center', true);

      label(ctx, `ε = ${(s.yd - s.y).toFixed(1)} rad/s`, w - 12, h - 14, Math.abs(s.e) < 0.05 * Math.max(1, Math.abs(s.yd)) ? P.green : P.purple, 11, 'right', true);
      label(ctx, `t = ${s.t.toFixed(2)} s`, 12, h - 14, P.steel, 11);
    };
  },
};
