import type { NextConfig } from "next";

/**
 * AutoLab — configuration Next.js.
 *
 * ÉTAPE 8 — export statique : l'app est 100 % côté client (aucun serveur),
 * `next build` produit donc un site statique complet dans `out/`, hébergeable
 * gratuitement n'importe où (Vercel, GitHub Pages, n'importe quel serveur de
 * fichiers statiques).
 *
 * GitHub Pages (site projet) : construire avec
 *   NEXT_BASE_PATH=/autolab npm run build
 * (workflow GitHub Actions inclus : .github/workflows/deploy-pages.yml).
 */
const nextConfig: NextConfig = {
  // NB : cacheComponents/partialPrefetching retirés en ÉTAPE 8 — incompatibles
  // avec l'export statique, et sans effet pour une app 100 % côté client.
  output: "export",
  // URLs avec slash final → out/systemes/antenne/index.html : compatible avec
  // tous les hébergeurs statiques (y compris GitHub Pages, sans réécriture).
  trailingSlash: true,
  // Sous-chemin optionnel (site projet GitHub Pages) — vide par défaut
  // (Vercel, serveur local). Défini par le workflow CI pour /autolab.
  ...(process.env.NEXT_BASE_PATH ? { basePath: process.env.NEXT_BASE_PATH } : {}),
};

export default nextConfig;
