/**
 * AutoLab — Scène 2D n°5 : SOUFFLERIE (régulation de température, retard Tr).
 * Vue de côté : turbine (gauche), résistance chauffante (braise dont l'éclat
 * suit la puissance), veine avec particules d'air à débit constant, sonde θs
 * proche (rouge) et sonde θe lointaine (cyan, à d = 1 m) — puis thermomètre à
 * colonne : niveau cyan = θe mesurée, repère ambré = consigne θc. La couleur de
 * l'air suit la température — on VOIT le retard de transport.
 */
import type { Scene2D } from '../types';
import { P, bgGrid, label, line, dot, halo, clamp01, viewTag } from '../common';

const T_MAX = 24; // °C fond d'échelle (identique à la 3D)

export const soufflerieScene2D: Scene2D = {
  caption: 'Vue de côté : turbine, braise (u), sonde θs puis θe à d = 1 m, thermomètre = θe vs consigne',
  build() {
    let fanA = 0;
    const parts: { x: number; y: number }[] = [];
    for (let i = 0; i < 16; i++) parts.push({ x: Math.random(), y: Math.random() });
    return (ctx, s, dt, w, h) => {
      fanA += dt * 7.5;
      bgGrid(ctx, w, h);
      viewTag(ctx, w, h, 'SOUFFLERIE — vue de côté (retard de transport)');

      const tubeY = h * 0.46;
      const tubeH = 74;
      const x0 = w * 0.09;
      const x1 = w * 0.68;
      const f = clamp01(s.y / T_MAX);

      // veine translucide
      ctx.save();
      ctx.fillStyle = 'rgba(138,180,216,0.07)';
      ctx.strokeStyle = 'rgba(138,180,216,0.35)';
      ctx.lineWidth = 2;
      ctx.fillRect(x0 - 20, tubeY - tubeH / 2, x1 - x0 + 40, tubeH);
      ctx.strokeRect(x0 - 20, tubeY - tubeH / 2, x1 - x0 + 40, tubeH);
      // cerclages
      for (let i = 0; i <= 4; i++) {
        const x = x0 - 20 + ((x1 - x0 + 40) * i) / 4;
        line(ctx, x, tubeY - tubeH / 2, x, tubeY + tubeH / 2, 'rgba(61,79,102,0.7)', 2);
      }
      ctx.restore();

      // turbine (aspiration, débit constant)
      const fx = x0 - 34;
      dot(ctx, fx, tubeY, 26, '#132036', 0);
      ctx.save();
      ctx.translate(fx, tubeY);
      ctx.rotate(fanA);
      ctx.strokeStyle = P.steel;
      ctx.lineWidth = 3;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(22 * Math.cos(a), 22 * Math.sin(a));
        ctx.stroke();
      }
      ctx.restore();
      label(ctx, 'turbine (Q constant)', fx, tubeY + 44, P.steel, 10.5, 'center');

      // résistance chauffante (braise : éclat ∝ température à atteindre)
      const hx = x0 + 26;
      const glow = 0.15 + 1.2 * f;
      halo(ctx, hx, tubeY, 30 + 26 * f, '#ff4500', 0.28 * glow);
      ctx.save();
      ctx.strokeStyle = P.red;
      ctx.lineWidth = 3.2;
      ctx.globalAlpha = Math.min(1, 0.35 + 0.65 * glow);
      // serpentin
      ctx.beginPath();
      let px = hx - 16;
      ctx.moveTo(px, tubeY - 14);
      for (let i = 0; i < 3; i++) {
        ctx.quadraticCurveTo(px + 8, tubeY - 26, px + 16, tubeY - 14);
        px += 16;
      }
      ctx.moveTo(hx - 16, tubeY + 14);
      for (let i = 0; i < 3; i++) {
        ctx.quadraticCurveTo(hx - 8 + i * 16 + 8, tubeY + 26, hx - 8 + i * 16 + 16, tubeY + 14);
      }
      ctx.stroke();
      ctx.restore();
      label(ctx, 'résistance chauffante (u)', hx + 8, tubeY - tubeH / 2 - 12, P.red, 10.5, 'center', true);

      // particules d'air (vitesse constante = débit ; couleur suit la chaleur au passage)
      const vpx = x1 - x0;
      for (const pt of parts) {
        pt.x += (dt * 0.24) % 1;
        if (pt.x > 1) pt.x -= 1;
        const X = x0 + pt.x * vpx;
        const Y = tubeY - tubeH / 2 + 10 + pt.y * (tubeH - 20);
        const heat = clamp01((X - hx) / 60) * f;
        dot(ctx, X, Y, 2.4, heat > 0.25 ? '#ffb37a' : '#9fd8ff', 4);
      }

      // sondes θs (proche) et θe (lointaine, à d = 1 m)
      const sx = x0 + vpx * 0.42;
      const ex = x0 + vpx * 0.86;
      const dLine = ex - sx;
      dot(ctx, sx, tubeY + tubeH / 2 - 12, 5, P.red, 6);
      label(ctx, 'sonde θs (sortie)', sx - 6, tubeY + tubeH / 2 + 16, P.red, 10.5, 'right');
      dot(ctx, ex, tubeY + tubeH / 2 - 12, 5, P.cyan, 8);
      label(ctx, 'sonde θe (mesure)', ex + 6, tubeY + tubeH / 2 + 16, P.cyanSoft, 10.5, 'left');
      // cote d
      line(ctx, sx, tubeY - tubeH / 2 - 22, ex, tubeY - tubeH / 2 - 22, P.amber, 1.6, [5, 4]);
      label(ctx, 'd = 1 m → Tr = d·S/Q = 1 s', (sx + ex) / 2, tubeY - tubeH / 2 - 34, P.amber, 10.5, 'center', true);
      // flux d'air : flèche
      line(ctx, x0 + 6, tubeY - tubeH / 2 - 8, x0 + 46, tubeY - tubeH / 2 - 8, 'rgba(159,216,255,0.8)', 2, []);

      // --- thermomètre à colonne (droite) ---
      const thX = w * 0.82;
      const thTop = h * 0.2;
      const thBot = h * 0.78;
      const colW = 26;
      ctx.fillStyle = P.dark;
      ctx.strokeStyle = P.steelDark;
      ctx.lineWidth = 2;
      ctx.fillRect(thX - colW / 2, thTop, colW, thBot - thTop);
      ctx.strokeRect(thX - colW / 2, thTop, colW, thBot - thTop);
      dot(ctx, thX, thBot + 20, 17, P.dark, 0);
      ctx.strokeStyle = P.steelDark;
      ctx.beginPath();
      ctx.arc(thX, thBot + 20, 17, 0, Math.PI * 2);
      ctx.stroke();
      // graduations 0..T_MAX
      for (let i = 0; i <= 4; i++) {
        const y = thBot - ((thBot - thTop) * i) / 4;
        line(ctx, thX + colW / 2 + 2, y, thX + colW / 2 + 10, y, 'rgba(143,163,189,0.6)', 1.4);
        label(ctx, String(Math.round((i * T_MAX) / 4)), thX + colW / 2 + 14, y, P.steel, 10);
      }
      // colonne cyan ∝ θe
      const colH = clamp01(s.y / T_MAX) * (thBot - thTop);
      const colGrad = ctx.createLinearGradient(0, thBot - colH, 0, thBot);
      colGrad.addColorStop(0, P.cyanSoft);
      colGrad.addColorStop(1, P.cyan);
      ctx.fillStyle = colGrad;
      ctx.fillRect(thX - colW / 2 + 4, thBot - colH, colW - 8, colH + 14);
      dot(ctx, thX, thBot + 20, 11, P.cyan, 6);
      // repère consigne (ambre)
      const ydY = thBot - clamp01(s.yd / T_MAX) * (thBot - thTop);
      line(ctx, thX - colW / 2 - 12, ydY, thX + colW / 2 + 2, ydY, P.amber, 3);
      label(ctx, `θc = ${s.yd.toFixed(1)} °C`, thX + colW / 2 + 14, ydY, P.amber, 10.5, 'left', true);
      label(ctx, `θe = ${s.y.toFixed(2)} °C`, thX - colW / 2 - 14, thTop - 16, P.cyanSoft, 12, 'right', true);
      label(ctx, `t = ${s.t.toFixed(2)} s`, 12, h - 14, P.steel, 11);
      label(ctx, `ε = ${(s.yd - s.y).toFixed(2)} °C`, w - 12, h - 14, Math.abs(s.e) < 0.06 * Math.max(1, Math.abs(s.yd)) && s.t > 0.4 ? P.green : P.purple, 11, 'right', true);
    };
  },
};
