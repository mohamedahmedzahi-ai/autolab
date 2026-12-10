import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'AutoLab — Automatique Continue (Pr. Chatti)',
  description:
    'Simulateur interactif d’Automatique Continue : fonctions de transfert, analyse temporelle et fréquentielle (Bode, Nyquist, Black), Routh, correcteurs PID — et simulation 2D/3D des systèmes du cours de Pr. Chatti (INSAT).',
};

const nav = [
  { href: '/', label: 'Accueil' },
  { href: '/labo', label: 'Labo' },
  { href: '/studio', label: 'Studio FTBO' },
  { href: '/identification', label: 'Identification' },
  { href: '/annales', label: 'Annales' },
  { href: '/systemes', label: 'Systèmes' },
  { href: '/etude', label: 'Étude complète' },
  { href: '/tp', label: 'TP guidés' },
];

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="fr">
      <body>
        <header className="header">
          <div className="header-inner">
            <Link href="/" className="brand">
              <span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <circle cx="12" cy="12" r="9" stroke="#38bdf8" strokeWidth="2" />
                  <path d="M3 12h4l2-5 3 10 3-7 2 2h4" stroke="#a78bfa" strokeWidth="2" fill="none" />
                </svg>
              </span>
              AutoLab
              <span className="brand-badge">INSAT</span>
            </Link>
            <nav className="nav">
              {nav.map((n) => (
                <Link key={n.href} href={n.href}>
                  {n.label}
                </Link>
              ))}
            </nav>
          </div>
        </header>
        {children}
        <footer className="footer">
          AutoLab — Simulateur d’Automatique Continue · Cours de Pr. Chatti (INSAT) ·
          Notations et méthodes du cours · Projet étudiant
        </footer>
      </body>
    </html>
  );
}
