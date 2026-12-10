/**
 * AutoLab — Scène 2D n°6 : CAPSULEUSE DE BOCAUX (position, classe 1).
 * Vue de côté : le motoréducteur (modèle MCC complet T₁/T₂ du 9 juillet 2020)
 * entraîne le tapis ; la marque cyan du tapis est à la position (θ·R) mod L,
 * la marque ambrée est l'objectif (θc·R) mod L — la tête de fermeture (portique
 * mobile) se place au-dessus de la marque cyan ; quand les deux coïncident
 * (ε ≈ 0), la tête tamponne le bocal.
 */
import type { Scene2D } from '../types';
import { P, bgGrid, label, line, dot, halo, viewTag } from '../common';

export const capsuleuseScene2D: Scene2D = {
  caption: 'Vue de côté : tapis motoréducteur, marque cyan (position θ) vs marque ambrée (objectif θc), tête de fermeture',
  build() {
    let pulleyA = 0;
    let piston = 0; // extension de la tête (0 = haute, 1 = basse)
    return (ctx, s, dt, w, h) => {
      bgGrid(ctx, w, h);
      viewTag(ctx, w, h, 'CAPSULEUSE DE BOCAUX — vue de côté');

      // vitesse visuelle du tapis ∝ θ (rad), ralentie pour l'écran
      const wVis = Math.max(-9, Math.min(9, s.y * 0.05));
      pulleyA += dt * wVis;

      const beltY = h * 0.62;
      const bx0 = w * 0.08;
      const bx1 = w * 0.72;
      const beltH = 16;
      const aligned = Math.abs(s.e) < 0.06 * Math.max(1, Math.abs(s.yd));

      // motoréducteur (gauche) : MCC complet T₁/T₂
      const mx = bx0 + 18;
      const my = beltY + 62;
      ctx.fillStyle = P.dark;
      ctx.strokeStyle = P.steelDark;
      ctx.lineWidth = 2;
      ctx.fillRect(mx - 12, my - 30, 84, 60);
      ctx.strokeRect(mx - 12, my - 30, 84, 60);
      label(ctx, 'motoréducteur', mx + 30, my - 40, P.steel, 10.5, 'center', true);
      label(ctx, 'G(p) ≈ 100/[(1+T₁p)(1+T₂p)]', mx + 30, my + 42, P.steel, 10, 'center');

      // poulie motrice (tourne)
      const px0 = bx0 + 34;
      const px1 = bx1 - 10;
      dot(ctx, px0, beltY + beltH / 2 + 14, 12, '#132036', 0);
      ctx.save();
      ctx.translate(px0, beltY + beltH / 2 + 14);
      ctx.rotate(pulleyA);
      ctx.strokeStyle = P.cyan;
      ctx.lineWidth = 2.5;
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(10 * Math.cos(a), 10 * Math.sin(a));
        ctx.stroke();
      }
      ctx.restore();

      // tapis (bande + rouleaux)
      ctx.fillStyle = P.dark;
      ctx.fillRect(bx0, beltY, bx1 - bx0, beltH);
      ctx.strokeStyle = P.steelDark;
      ctx.lineWidth = 1.5;
      ctx.strokeRect(bx0, beltY, bx1 - bx0, beltH);
      for (let i = 0; i <= 6; i++) {
        const x = bx0 + ((bx1 - bx0) * i) / 6;
        dot(ctx, x, beltY + beltH / 2, 5, '#1c2a40', 0);
      }

      // positions : x(θ) = (θ·R) mod L — la boucle L = 2π·R fait un tour de tapis
      const L = bx1 - bx0;
      const mod = (a: number, m: number) => ((a % m) + m) % m;
      const xCyan = bx0 + mod(s.y * 24, L); // θ·R avec R visuel 24 px/rad
      const xAmber = bx0 + mod(s.yd * 24, L);

      // bocaux sur le tapis (tous les L/4)
      for (let i = 0; i < 4; i++) {
        const x = bx0 + (L * i) / 4;
        ctx.fillStyle = '#173047';
        ctx.strokeStyle = 'rgba(125,211,252,0.4)';
        ctx.lineWidth = 1.4;
        ctx.fillRect(x - 11, beltY - 24, 22, 24);
        ctx.strokeRect(x - 11, beltY - 24, 22, 24);
        ctx.fillStyle = '#25517a';
        ctx.fillRect(x - 13, beltY - 28, 26, 5);
      }

      // marque cyan (position θ) sur le tapis
      line(ctx, xCyan, beltY + 2, xCyan, beltY + beltH - 2, P.cyan, 4);
      // marque ambrée (objectif θc)
      line(ctx, xAmber, beltY - 2, xAmber, beltY + beltH + 2, P.amber, 3, [4, 3]);
      label(ctx, `θ·R = ${(s.y).toFixed(2)} rad`, Math.min(Math.max(xCyan, bx0 + 40), bx1 - 4), beltY + beltH + 22, P.cyan, 10.5, 'center', true);
      label(ctx, `θc·R = ${(s.yd).toFixed(2)} rad`, Math.min(Math.max(xAmber, bx0 + 40), bx1 - 4), beltY + beltH + 40, P.amber, 10.5, 'center', true);

      // tête de fermeture (portique mobile au-dessus de la marque cyan)
      const headX = Math.max(bx0 + 24, Math.min(xCyan, bx1 - 24));
      piston = aligned ? Math.min(1, piston + dt * 2.4) : Math.max(0, piston - dt * 2.4);
      const headY = beltY - 60 - 10 * piston;
      ctx.fillStyle = P.panel;
      ctx.strokeStyle = aligned ? P.green : P.steel;
      ctx.lineWidth = 2;
      ctx.fillRect(headX - 26, headY - 26, 52, 26);
      ctx.strokeRect(headX - 26, headY - 26, 52, 26);
      // piston + tampon
      line(ctx, headX, headY, headX, headY + 14 + 18 * piston, aligned ? P.green : P.cyan, 6);
      ctx.fillStyle = aligned ? P.green : P.cyan;
      ctx.fillRect(headX - 14, headY + 12 + 18 * piston, 28, 8);
      label(ctx, 'tête de fermeture', headX, headY - 38, aligned ? P.green : P.steel, 10.5, 'center', true);
      if (aligned) halo(ctx, headX, beltY - 22, 26, P.green, 0.25 + 0.2 * Math.sin(s.t * 9));

      label(ctx, `t = ${s.t.toFixed(2)} s`, 12, h - 14, P.steel, 11);
      label(ctx, aligned ? '✓ ε ≈ 0 — tamponnage du bocal' : `ε = ${(s.e).toFixed(2)} rad`, w - 12, h - 14, aligned ? P.green : P.purple, 11, 'right', true);
    };
  },
};
