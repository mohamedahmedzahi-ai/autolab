/**
 * AutoLab — Scène 2D n°7 : NAVIRE DE GUERRE (pilote de cap, vue de dessus).
 * Convention : NORD = haut, ψ = 0 → le navire pointe le nord, ψ croissant vers
 * l'Est (sens horaire). La mer est animée (houle). Le navire tourne au cap ψ
 * calculé (1ᵉʳ ordre) ; la barre arrière dévie proportionnellement à l'erreur ε :
 * la loi étant de classe 0, la barre RESTE déviée en régime permanent — on voit
 * physiquement l'erreur de cap. Compas : aiguille cyan = cap ψ, cône ambré =
 * consigne ψc.
 */
import type { Scene2D } from '../types';
import { P, bgGrid, label, line, dot, arrow, viewTag } from '../common';

export const navireScene2D: Scene2D = {
  caption: 'Vue de dessus : navire au cap ψ, barre déviée ∝ ε (elle reste déviée : classe 0), compas ψ vs ψc',
  build() {
    let wave = 0;
    return (ctx, s, dt, w, h) => {
      wave += dt * 1.4;
      bgGrid(ctx, w, h);
      viewTag(ctx, w, h, 'NAVIRE DE GUERRE — vue de dessus');

      const cx = w * 0.44;
      const cy = h * 0.52;

      // mer : lignes de houle défilantes
      ctx.save();
      ctx.strokeStyle = 'rgba(56,189,248,0.10)';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 9; i++) {
        const y = 30 + i * ((h - 60) / 9) + 4 * Math.sin(wave + i);
        ctx.beginPath();
        for (let x = 8; x < w - 8; x += 26) {
          const yy = y + 3 * Math.sin(wave * 1.6 + x * 0.05 + i * 1.7);
          if (x === 8) ctx.moveTo(x, yy);
          else ctx.lineTo(x, yy);
        }
        ctx.stroke();
      }
      ctx.restore();

      const psi = s.y; // cap (rad), 0 = Nord, horaire
      const heading = psi - Math.PI / 2; // canvas : 0 rad = Est → tourner pour Nord
      const eps = Math.max(-0.6, Math.min(0.6, s.e)); // déviation de barre bornée (visuel)
      const aligned = Math.abs(s.e) < 0.05 * Math.max(1, Math.abs(s.yd));

      // navire (coque vue de dessus)
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(heading);
      // sillage
      ctx.strokeStyle = 'rgba(125,211,252,0.28)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-34, 0);
      ctx.lineTo(-96, 0);
      ctx.stroke();
      // coque
      ctx.fillStyle = '#16283e';
      ctx.strokeStyle = aligned ? P.green : P.cyan;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(46, 0); // proue
      ctx.quadraticCurveTo(18, -16, -30, -12);
      ctx.lineTo(-38, -8);
      ctx.lineTo(-38, 8);
      ctx.lineTo(-30, 12);
      ctx.quadraticCurveTo(18, 16, 46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // passerelle
      ctx.fillStyle = P.steelDark;
      ctx.fillRect(-14, -7, 18, 14);
      // canons (repère)
      ctx.strokeStyle = P.steel;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(30, 0);
      ctx.stroke();
      // BARRE arrière — dévie ∝ ε (reste déviée en régime établi : classe 0 !)
      ctx.save();
      ctx.translate(-38, 0);
      ctx.rotate(-eps); // déviation de barre
      ctx.fillStyle = P.amber;
      ctx.fillRect(-3, -11, 6, 22); // safran
      ctx.restore();
      ctx.restore();
      label(ctx, `barre δ ∝ ε = ${(eps).toFixed(2)} rad`, cx - 74, cy + 40, P.amber, 10.5, 'center', true);
      label(ctx, `cap ψ = ${((s.y * 180) / Math.PI).toFixed(1)}°`, cx + 60, cy - 34, P.cyan, 11.5, 'left', true);

      // compas (haut droite)
      const kx = w - 96;
      const ky = 86;
      const kr = 52;
      ctx.save();
      ctx.strokeStyle = P.steelDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      ctx.stroke();
      label(ctx, 'N', kx, ky - kr - 10, P.steel, 11, 'center', true);
      label(ctx, 'E', kx + kr + 10, ky, P.steel, 11, 'center', true);
      label(ctx, 'S', kx, ky + kr + 10, P.steel, 11, 'center', true);
      label(ctx, 'O', kx - kr - 10, ky, P.steel, 11, 'center', true);
      // aiguille cyan = cap ψ (0 = Nord, horaire)
      const aPsi = psi - Math.PI / 2;
      arrow(ctx, kx, ky, kx + (kr - 10) * Math.cos(aPsi), ky + (kr - 10) * Math.sin(aPsi), P.cyan, 3, 8);
      // repère ambré = consigne ψc
      const aYd = s.yd - Math.PI / 2;
      ctx.strokeStyle = P.amber;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(kx, ky, kr - 22, aYd - 0.16, aYd + 0.16);
      ctx.stroke();
      ctx.restore();
      label(ctx, `ψc = ${((s.yd * 180) / Math.PI).toFixed(0)}°`, kx, ky + kr + 26, P.amber, 10.5, 'center', true);
      label(ctx, 'compas', kx, ky - kr - 26, P.steel, 10.5, 'center', true);

      label(ctx, `t = ${s.t.toFixed(2)} s`, 12, h - 14, P.steel, 11);
      label(ctx, aligned ? '✓ cap atteint (la barre reste déviée : classe 0)' : `ε = ${(((s.yd - s.y) * 180) / Math.PI).toFixed(1)}°`, w - 12, h - 14, aligned ? P.green : P.purple, 10.5, 'right', true);
    };
  },
};
