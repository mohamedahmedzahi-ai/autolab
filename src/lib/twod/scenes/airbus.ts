/**
 * AutoLab — Scène 2D n°8 : PILOTE AUTOMATIQUE — AIRBUS & DRONE (vue de côté).
 * L'avion vole vers l'altitude de consigne hc : plan fantôme ambré à hc,
 * avion cyan = altitude h calculée par la FTBF. L'assiette (tangage) suit la
 * vitesse verticale, la gouverne de profondeur dévie ∝ ε : on voit la
 * commande travailler. Altitude à droite : curseur cyan = h, repère ambré =
 * hc. Le drone est en léger vol stationnaire à gauche (même loi).
 */
import type { Scene2D } from '../types';
import { P, bgGrid, label, line, dot, halo, clamp01, viewTag } from '../common';

const H_GAUGE = 40; // m fond d'échelle de l'altimètre (hc max = 36)

export const airbusScene2D: Scene2D = {
  caption: 'Vue de côté : avion à l\u2019altitude h (cyan) vers le plan fantôme hc (ambre), gouverne ∝ ε, altimètre',
  build() {
    let prevY = 0;
    let pitch = 0; // assiette lissée
    let bob = 0;
    const clouds = [0.12, 0.4, 0.72, 0.9];
    return (ctx, s, dt, w, h) => {
      bob += dt * 2.2;
      bgGrid(ctx, w, h);
      viewTag(ctx, w, h, 'PILOTE AUTOMATIQUE — AIRBUS & DRONE (vue de côté)');

      const groundY = h - 58;
      const skyTop = 26;
      const hScale = (groundY - skyTop - 20) / H_GAUGE; // px par mètre
      const altToY = (m: number) => groundY - 16 - m * hScale;

      // vitesse verticale (dérivée lissée) → assiette
      const vy = dt > 0 ? (s.y - prevY) / dt : 0;
      prevY = s.y;
      pitch += (Math.max(-0.35, Math.min(0.35, vy * 0.25)) - pitch) * Math.min(1, dt * 4);

      // nuages défilants
      ctx.save();
      ctx.fillStyle = 'rgba(143,163,189,0.14)';
      for (const c of clouds) {
        const cx = ((c + bob * 0.006) % 1.1 - 0.05) * w;
        const cy = skyTop + 34 + c * (h * 0.3);
        ctx.beginPath();
        ctx.arc(cx, cy, 15, 0, Math.PI * 2);
        ctx.arc(cx + 18, cy - 7, 12, 0, Math.PI * 2);
        ctx.arc(cx + 34, cy, 14, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      // sol
      ctx.fillStyle = '#0d1a12';
      ctx.fillRect(0, groundY, w, h - groundY);
      line(ctx, 0, groundY, w, groundY, 'rgba(52,211,153,0.5)', 2);
      ctx.save();
      ctx.strokeStyle = 'rgba(52,211,153,0.18)';
      ctx.lineWidth = 1.4;
      for (let x = 0; x < w; x += 22) {
        ctx.beginPath();
        ctx.moveTo(x, groundY);
        ctx.lineTo(x - 9, h);
        ctx.stroke();
      }
      ctx.restore();
      label(ctx, '0 m', 8, groundY + 12, P.steel, 10);

      // plan fantôme (consigne hc)
      const yGhost = altToY(s.yd);
      ctx.save();
      ctx.strokeStyle = P.amber;
      ctx.setLineDash([7, 6]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(60, yGhost);
      ctx.lineTo(w - 150, yGhost);
      ctx.stroke();
      ctx.restore();
      label(ctx, `hc = ${s.yd.toFixed(1)} m`, 64, yGhost - 14, P.amber, 11, 'left', true);

      const aligned = Math.abs(s.e) < 0.06 * Math.max(1, Math.abs(s.yd));

      // avion (à l'altitude h)
      const ax = w * 0.52;
      const ay = altToY(s.y);
      ctx.save();
      ctx.translate(ax, ay);
      ctx.rotate(-pitch); // assiette
      // fuselage
      ctx.fillStyle = aligned ? '#0e3a4f' : '#0e2f45';
      ctx.strokeStyle = aligned ? P.green : P.cyan;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-46, 0);
      ctx.quadraticCurveTo(-40, -7, 30, -5);
      ctx.lineTo(56, 0);
      ctx.lineTo(30, 5);
      ctx.quadraticCurveTo(-40, 7, -46, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // ailes (vue de côté) + dérive
      ctx.fillStyle = aligned ? '#134e6a' : '#12507a';
      ctx.fillRect(-14, -2, 40, 4);
      ctx.beginPath();
      ctx.moveTo(-40, -1);
      ctx.lineTo(-30, -20);
      ctx.lineTo(-24, -1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = aligned ? P.green : P.cyan;
      ctx.stroke();
      // gouverne de profondeur : dévie ∝ ε (la commande travaille)
      const elev = Math.max(-0.5, Math.min(0.5, s.e * 0.5));
      ctx.save();
      ctx.translate(-44, -2);
      ctx.rotate(-elev);
      ctx.fillStyle = P.amber;
      ctx.fillRect(0, -2.5, 13, 5);
      ctx.restore();
      ctx.restore();
      halo(ctx, ax, ay, 8, aligned ? P.green : P.cyan, 0.25);

      // drone en vol stationnaire (gauche, même loi)
      const dx = w * 0.16;
      const dy = altToY(Math.min(s.y, 30) * 0.5 + 3) + 2 * Math.sin(bob);
      ctx.save();
      ctx.translate(dx, dy);
      ctx.fillStyle = P.panel;
      ctx.strokeStyle = P.purple;
      ctx.lineWidth = 1.6;
      ctx.fillRect(-11, -3, 22, 7);
      ctx.strokeRect(-11, -3, 22, 7);
      // hélices tournantes
      ctx.strokeStyle = 'rgba(167,139,250,0.85)';
      ctx.lineWidth = 1.6;
      const spin = Math.sin(bob * 9) * 5;
      line(ctx, -19 + spin, -8, -19 - spin, -8, 'rgba(167,139,250,0.7)', 1.4);
      line(ctx, 19 + spin, -8, 19 - spin, -8, 'rgba(167,139,250,0.7)', 1.4);
      ctx.restore();
      label(ctx, 'drone (même loi)', dx, dy + 22, P.purple, 10, 'center');

      label(ctx, `h = ${s.y.toFixed(2)} m`, ax + 70, ay + 4, P.cyan, 12, 'left', true);

      // altimètre (droite)
      const altX = w - 108;
      const altTop = skyTop + 8;
      const altBot = groundY - 16;
      ctx.fillStyle = P.dark;
      ctx.strokeStyle = P.steelDark;
      ctx.lineWidth = 1.6;
      ctx.fillRect(altX, altTop, 30, altBot - altTop);
      ctx.strokeRect(altX, altTop, 30, altBot - altTop);
      for (let i = 0; i <= 4; i++) {
        const y = altBot - ((altBot - altTop) * i) / 4;
        line(ctx, altX + 30, y, altX + 38, y, 'rgba(143,163,189,0.6)', 1.3);
        label(ctx, String(Math.round((i * H_GAUGE) / 4)), altX + 42, y, P.steel, 9.5);
      }
      // curseur cyan = h
      const yh = altTop + (1 - clamp01(s.y / H_GAUGE)) * (altBot - altTop);
      line(ctx, altX - 8, yh, altX + 30, yh, P.cyan, 3);
      // repère ambré = hc
      const yc = altTop + (1 - clamp01(s.yd / H_GAUGE)) * (altBot - altTop);
      line(ctx, altX - 8, yc, altX + 30, yc, P.amber, 2, [4, 3]);
      label(ctx, 'altimètre', altX + 15, altTop - 10, P.steel, 10, 'center', true);

      label(ctx, `t = ${s.t.toFixed(2)} s`, 12, h - 14, P.steel, 11);
      label(ctx, aligned ? '✓ altitude atteinte' : `ε = ${(s.e).toFixed(2)} m`, w - 12, h - 14, aligned ? P.green : P.purple, 11, 'right', true);
    };
  },
};
