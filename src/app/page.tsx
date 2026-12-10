import Link from 'next/link';

const systems = [
  {
    id: 'antenne',
    name: 'Antenne parabolique',
    physics: 'MCC + réducteur + TR (capteur) + Cr',
    notions: '6 équations · Je = Jm + n²Jc · T₁/T₂/T₃',
  },
  {
    id: 'pv',
    name: 'Suiveur solaire (panneaux PV)',
    physics: 'μP + ampli + MCC + réducteur + potentiomètre',
    notions: 'schéma-bloc · FTBO canonique · classe',
  },
  {
    id: 'radar',
    name: 'Radar détecteur de missiles',
    physics: 'MCC + grosse charge Ja, r = 1000',
    notions: 'J = Jm + Ja/r² · retour tachymétrique',
  },
  {
    id: 'mcc',
    name: 'Moteur CC (vitesse & position)',
    physics: 'induit + mécanique',
    notions: 'D(p) = (Ra+Lap)(Jep+fe) + kekm',
  },
  {
    id: 'navire',
    name: 'Navire (pilote automatique)',
    physics: 'cap / barre',
    notions: '1ᵉʳ ordre · gain de barre',
  },
  {
    id: 'airbus',
    name: 'Drone / Airbus (loi de commande)',
    physics: 'loi de commande',
    notions: 'gain · consigne · erreur',
  },
  {
    id: 'soufflerie',
    name: 'Soufflerie (régulation de température)',
    physics: 'chauffage + veine + sonde θe',
    notions: 'retard e^(−Tr·p) · marge de gain',
  },
  {
    id: 'capsuleuse',
    name: 'Capsuleuse de bocaux',
    physics: 'MCC complet (T₁/T₂) + 1/p',
    notions: 'classe 1 · εv = 1/Kv',
  },
];

const features = [
  { t: 'Moteur de calcul', d: 'Fonctions de transfert, pôles, zéros, formule de Black, classe, formes canoniques — tout est recalculé en direct.' },
  { t: 'Analyse temporelle', d: 'Réponses indicielle, impulsionnelle, rampe. Les 3 régimes du 2ᵉ ordre avec les formules exactes du cours.' },
  { t: 'Analyse fréquentielle', d: 'Bode (asymptotes à la M. Chatti + courbe exacte), Nyquist, Black, marges mφ et mG, critère du revers.' },
  { t: 'Identification Bode', d: 'L’atelier du « 4 pts » du DS 2026 : retrouver la FTBO cachée (pentes, cassures, K, paliers) — exercices aléatoires à graine et cible exacte, chrono 3 min.' },
  { t: 'Mode Annales', d: 'Les 16 événements 2009-2026 : chaque question cite ses pages, charge son preset et garde son corrigé masqué — avec le plan de bataille 90 min du DS 2026 et la fiche à mémoriser.' },
  { t: 'Stabilité', d: 'Tableau de Routh interactif, cas piégés (ligne nulle, polynôme auxiliaire ±jω), gain critique K littéral.' },
  { t: 'Correcteurs', d: 'P, I, D, PI, PD, PID — compensation pôle-zéro, placement de pôles, retour tachymétrique.' },
  { t: 'Simulation 2D & 3D', d: 'Chaque système réel animé (le moteur tourne, l’antenne pointe…) — piloté par le calcul, pas des valeurs préchargées.' },
  { t: 'Étude complète', d: 'Un clic → l’étude structurée du système, façon DS corrigé : FT, performances, stabilité, fréquentiel, correcteur.' },
  { t: 'Mode TP', d: '4 fascicules guidés (TP1 MCC, TP2 P, TP3 I/PI, TP4 PID) : relevés et QCM à vérification automatique, compte-rendu PDF.' },
];

export default function Home() {
  return (
    <main className="container">
      <section className="hero">
        <h1>AutoLab</h1>
        <p>
          Simulateur interactif d’<strong>Automatique Continue</strong> — du schéma-bloc au
          système réel animé en 2D et 3D. Méthodes et notations du cours de Pr. Chatti (INSAT),
          paramètres réels des TD, DS et annales.
        </p>
        <p className="muted">
          Réponses temporelles · Bode · Nyquist · Black · Routh · Correcteurs PID · Atelier
          Identification (DS 2026) · Mode Annales 2009-2026 · 8 systèmes fil rouge
        </p>
        <div style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 18 }}>
          <Link href="/systemes" className="btn">
            Explorer les systèmes →
          </Link>
          <Link href="/labo" className="btn ghost">
            Ouvrir le Labo
          </Link>
        </div>
      </section>

      <section style={{ marginTop: 36 }}>
        <h2 style={{ fontSize: 22 }}>Ce que fait AutoLab</h2>
        <div className="grid cols-3" style={{ marginTop: 14 }}>
          {features.map((f) => (
            <div key={f.t} className="card">
              <h3>{f.t}</h3>
              <p className="muted" style={{ margin: 0 }}>{f.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section style={{ marginTop: 36 }}>
        <h2 style={{ fontSize: 22 }}>Les 8 systèmes fil rouge du cours — prêts</h2>
        <p className="muted">
          Paramètres physiques réels des TD, DS et annales de Pr. Chatti (source affichée), presets de questions
          d’examen, chaîne fonctionnelle, et toutes les analyses du Studio FTBO sur la FTBO du système — avec la
          simulation animée 2D et 3D de chacun.
        </p>
        <div className="grid cols-3" style={{ marginTop: 14 }}>
          {systems.map((s, i) => (
            <Link key={s.name} href={`/systemes/${s.id}`} className="card sys-card" style={{ textDecoration: 'none', color: 'inherit' }}>
              <span className="num-badge">{String(i + 1).padStart(2, '0')}</span>
              <h3>{s.name}</h3>
              <p>{s.physics}</p>
              <span className="notions">{s.notions}</span>
            </Link>
          ))}
        </div>
      </section>

      <section style={{ marginTop: 36, marginBottom: 40 }}>
        <div className="grid cols-3">
          <div className="card">
            <h3>Le Labo est ouvert</h3>
            <p className="muted" style={{ margin: '6px 0 12px' }}>
              Salle 1 — système du 2ᵉ ordre : paramètres K, m et ω₀ à régler librement ou via les presets de régimes
              (pseudo-périodique, optimal m = 0,7, critique, apériodique). Réponse indicielle exacte, performances
              D%, t₁, Tp et carte des pôles recalculées à chaque mouvement de curseur.
            </p>
            <Link href="/labo" className="btn ghost">
              Y aller →
            </Link>
          </div>
          <div className="card">
            <h3>Le Studio FTBO est ouvert</h3>
            <p className="muted" style={{ margin: '6px 0 12px' }}>
              Composez une FTBO avec les briques du cours (K, 1/p, 1/(1+τp), 2ᵉ ordre, retard) et lisez : Bode exact +
              asymptotique avec marges mφ/mG, Nyquist, abaque de Black, Routh interactif (K critique), réponses
              indicielle / impulsionnelle / rampe et tableau des erreurs statiques.
            </p>
            <Link href="/studio" className="btn ghost">
              Y aller →
            </Link>
          </div>
          <div className="card">
            <h3>Les Systèmes sont ouverts</h3>
            <p className="muted" style={{ margin: '6px 0 12px' }}>
              Antenne (5 DS de mars sur 6), suiveur solaire, radar, moteur CC, soufflerie, capsuleuse, navire, pilote
              automatique — vrais paramètres des annales, presets de questions d’examen, Routh piloté par le gain du
              système.
            </p>
            <Link href="/systemes" className="btn ghost">
              Y aller →
            </Link>
          </div>
          <div className="card">
            <h3>L’Atelier Identification est ouvert</h3>
            <p className="muted" style={{ margin: '6px 0 12px' }}>
              Le « 4 pts » du DS 2026 (recette n°5, 2016→2026) : un Bode asymptotique s’affiche, la FTBO
              reste cachée — lire pentes, cassures, gain et paliers de phase, saisir la réponse,
              valider aux tolérances de l’examen (±0,05 décade, ±1 dB). Cible 2026 en aveugle,
              chrono 3 minutes, série de scores et exercices à graine reproductible.
            </p>
            <Link href="/identification" className="btn ghost">
              Y aller →
            </Link>
          </div>
          <div className="card">
            <h3>Le Mode Annales est ouvert</h3>
            <p className="muted" style={{ margin: '6px 0 12px' }}>
              Les 16 événements 2009-2026 du recueil : chaque question cite ses pages, charge son preset Studio et
              garde son corrigé masqué. Plan de bataille 90 min du DS 2026 (70 min capsuleuse / 15 min identification /
              5 min relecture) et fiche à mémoriser — kit du 2ᵉ ordre, résultats canoniques, pièges du recueil.
            </p>
            <Link href="/annales" className="btn ghost">
              Y aller →
            </Link>
          </div>
          <div className="card">
            <h3>Le Mode TP est ouvert</h3>
            <p className="muted" style={{ margin: '6px 0 12px' }}>
              Quatre fascicules guidés — TP1 moteur CC, TP2 correcteur P, TP3 I/PI et compensation, TP4 PID — avec
              relevés à vérification automatique (mêmes calculs que les onglets), corrigés sourcés TD/DS et
              compte-rendu imprimable en PDF.
            </p>
            <Link href="/tp" className="btn ghost">
              Y aller →
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
