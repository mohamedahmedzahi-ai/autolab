/**
 * Reproduit le bug « capsuleuse : θ = ∞ » : RK4 diverge-t-il
 * avec le pas par défaut (pôles raides −318 / −9 703 rad/s) ?
 */
import { TF } from '../src/lib/engine/tf';
import { simulateStep } from '../src/lib/engine/time';

// Capsuleuse : FTBO = Ka·K·Rr·G/p, G = Kc/(LJp² + (RJ+Lf)p + (Rf+KeKc))
const R = 1, L = 0.1e-3, Kc = 4, J = 1.4e-4, f = 3.15e-3, Ke = 0.01, Ka = 20, Rr = 0.2;
const numG = [Kc];
const denG = [R * f + Ke * Kc, R * J + L * f, L * J];
const G = new TF([Ka * Rr * numG[0]], denG).series(TF.integrator()); // ×1/p
const T = G.feedback();
console.log('FTBF den:', T.den.join(', '));
const poles = T.poles.map((p) => p.re.toFixed(1));
console.log('pôles FTBF:', poles.join(' | '));

for (const n of [1600, 16000, 60000]) {
  const pts = simulateStep(T, 1, n, 1);
  const last = pts[pts.length - 1].y;
  const maxAbs = Math.max(...pts.map((p) => Math.abs(p.y)));
  console.log(`n = ${String(n).padStart(6)} → dernier y = ${last.toFixed(4)}, max|y| = ${maxAbs.toFixed(4)} ${maxAbs > 10 ? '← DIVERGE' : ''}`);
}
