/**
 * AutoLab — Mode Annales (Phase 4) : les 16 événements d'examen 2009-2026
 * (14 sujets distincts + duplicatas attestés), plan de bataille du DS 2026
 * et fiche « à mémoriser ».
 *
 * Sources : transcription intégrale du recueil 146 pages (16 événements,
 * Pr. Chatti, INSAT IIA2) + banque de paramètres vérifiée (analyse 2009-2026).
 * Chaque question cite ses pages du recueil ; chaque corrigé est soit une
 * valeur de la banque (corrigés officiels/manuscrits), soit une valeur
 * recalculée par le moteur (scripts/annales-tests.ts re-vérifie tout).
 */

/* ------------------------------------------------------------------ types */

export interface QuestionAnnales {
  /** « Exercice 1 (6 pts) » ou « V.A — Laplace » */
  label: string;
  titre: string;
  /** Citation : pages du recueil 146 p. */
  pages: string;
  /** Sujets/archétypes (filtres de la page). */
  sujets: string[];
  /** Résultats clés — masqués jusqu'au clic « Voir le corrigé ». */
  corrige: string[];
  /** Preset Studio à charger (/studio?preset=…). */
  presetId?: string;
  /** Onglet Studio optionnel après chargement du preset. */
  presetTab?: 'correcteur' | 'bode' | 'nyquist' | 'black' | 'routh' | 'temporel' | 'precision' | 'etude';
  /** Lien direct alternatif (système, atelier…). */
  href?: string;
  hrefLabel?: string;
}

export interface EvenementAnnales {
  id: string;
  annee: string;
  date: string;
  session: 'principale' | 'contrôle';
  semestre: string;
  bareme: string;
  pagesRecueil: string;
  docs: string;
  /** Le DS 2026 — cible du plan de bataille. */
  phare?: boolean;
  /** Événement quasi identique à un autre (attesté par le recueil). */
  duplique?: string;
  resume: string;
  questions: QuestionAnnales[];
}

/* ------------------------------------------------- plan de bataille 2026 */

export interface EtapeBataille {
  fenetre: string;
  minutes: number;
  titre: string;
  detail: string;
}

/** 70 min capsuleuse + 15 min identification + 5 min vérification = 90 min. */
export const PLAN_DS2026: EtapeBataille[] = [
  {
    fenetre: '0′ – 10′',
    minutes: 10,
    titre: 'Lecture + V.A/V.B — Laplace et schéma-bloc du moteur',
    detail:
      'Les 4 équations (induit, f.é.m., couple, PFD) ⟶ G(p) = Kc/[(R+Lp)(f+Jp)+Ke·Kc] — conditions initiales nulles. V.B : le schéma-bloc 1/(R+Lp) → Kc → 1/(f+Jp) avec retour Ke. Points quasi certains : ne rien laisser.',
  },
  {
    fenetre: '10′ – 25′',
    minutes: 15,
    titre: 'V.C — normalisation 2ᵉ ordre + T₁ et T₂',
    detail:
      'Négliger L·f et R·f devant Kc·Ke et R·J : G(p) = Kc/(KcKe + RJp + LJp²). Gain 1/Ke = 100 ; ωn ≈ 1 690 rad/s ; ζ ≈ 2,96 (apériodique) ; T₁ ≈ 3,4 ms (pôle −294 rad/s), T₂ ≈ 0,10 ms (pôle −9 706 rad/s). Conserver G(p) = (1/Ke)/[(1+T₁p)(1+T₂p)].',
  },
  {
    fenetre: '25′ – 45′',
    minutes: 20,
    titre: 'V.D/V.E — FTBO de position et Bode aux échelles imposées',
    detail:
      'FTBO = Ka·Rr·K·G(p)/p = 400/[p(1+T₁p)(1+T₂p)] (Ka = 20, Rr = 0,2, K = 1). Bode : x cm/décade et y cm/20 dB comme demandé — la métrologie compte. Cassures 1/T₁ ≈ 294 et 1/T₂ ≈ 9 706 rad/s ; ancrage basse fréquence 20·log 400 ≈ 52 dB ; pentes −20, −40, −60 dB/déc.',
  },
  {
    fenetre: '45′ – 55′',
    minutes: 10,
    titre: 'V.F/V.G — ωc et marge de phase',
    detail:
      'Lecture asymptotique : ωc ≈ 286 rad/s ; module réel à ωc ≈ −3 dB (l’écart mesure la précision de l’approximation). mφ(ωc) ≈ 44° : réglage du gain satisfaisant (mφ > 40°).',
  },
  {
    fenetre: '55′ – 70′',
    minutes: 15,
    titre: 'V.H/V.I — précision et FTBF',
    detail:
      'Classe 1 : εp = 0 ; εv = 1/Kv = 1/400 = 2,5×10⁻³ rad. FTBF = FTBO/(1+FTBO) ; Routh : gain critique ≈ 500 contre un réglage à 400 (mG ≈ 2 dB) — BF stable.',
  },
  {
    fenetre: '70′ – 85′',
    minutes: 15,
    titre: 'Exercice — Drone : identification Bode (4 pts)',
    detail:
      'Pentes −1, −2, −1, −3 ; cassures 1/5, 1/4, 1 ; paliers de phase −π/2 → −π → −π/2 → −3π/2. Réponse : G(p) = 10(1+4p)/[p(1+5p)(1+p)²] — s’entraîner en aveugle à l’Atelier Identification (cible DS 2026), objectif 3 minutes.',
  },
  {
    fenetre: '85′ – 90′',
    minutes: 5,
    titre: 'Relecture',
    detail:
      'Unités (rad/s, ms), échelles du Bode, « NB : la FT du processus est G(p) et non F(p) » — et « Soignez bien votre écriture ! » (imprimé sur le sujet).',
  },
];

/* ----------------------------------------------------- fiche à mémoriser */

export interface FicheFormule {
  nom: string;
  formule: string;
  /** Valeurs repères, vérifiées par le moteur (annales-tests). */
  reperes?: string;
}

/** Kit du 2ᵉ ordre — H(p) = K/(1 + 2mp/ω₀ + p²/ω₀²), régime pseudo-périodique. */
export const FICHE_KIT_2ND_ORDRE: FicheFormule[] = [
  {
    nom: 'Dépassement',
    formule: 'D% = 100·e^(−πm/√(1−m²))',
    reperes: 'm = 0,7 ⟹ 4,6 % · m = 0,6 ⟹ 9,5 % · m = 0,456 ⟹ 20 %',
  },
  { nom: 'Instant du 1ᵉʳ pic', formule: 't₁ = π/(ω₀·√(1−m²))' },
  { nom: 'Pseudo-période', formule: 'Tp = 2·t₁ = 2π/(ω₀·√(1−m²))' },
  { nom: 'Temps de réponse à 5 %', formule: 'tr5% ≈ 3/(m·ω₀)' },
  {
    nom: 'Pulsation de résonance',
    formule: 'ωr = ω₀·√(1−2m²) (si m ≤ 0,707)',
    reperes: 'm = 0,6, ω₀ = 60 ⟹ ωr = 31,7 rad/s',
  },
  {
    nom: 'Facteur de surtension',
    formule: 'Q = 1/(2m·√(1−m²)) ; |H(jωr)| = K·Q',
    reperes: 'm = 0,6 ⇒ Q = 1,04 ; ≈ K/2m si m petit',
  },
];

/** Les 4 résultats canoniques des annales — à connaître par cœur. */
export const RESULTATS_CANONIQUES: FicheFormule[] = [
  {
    nom: 'Avance de phase (2010/2016/2019)',
    formule: 'Kv = K/2 ⟹ K ≥ 20 (εv = 2/K ≤ 0,1)',
    reperes: 'aT = 1/2 (pôle à 1/2 compensé) ; T = 0,05 s ; a = 10 ; ωc = 4,25 rad/s ; mφ 25° → 65°',
  },
  {
    nom: 'Marges K/[p(1+0,1p)(1+0,05p)] (2018/2020/2023)',
    formule: 'Routh ⟹ 0 < K < 30',
    reperes: 'K(mφ = 45°) = 6,7 ; K(MG = 10 dB) = 9,5',
  },
  {
    nom: 'Stabilisation (1+p)/[p(p−1)(p+3)] (2013→2019)',
    formule: 'Routh ⟹ k > 6',
    reperes: 'pôle instable en BO (+1) : un gain seul le stabilise',
  },
  {
    nom: 'Radar de poursuite (2017/2018/2019)',
    formule: 'j = jm + Ja/r² = 0,02 kg·m²',
    reperes: 'α = 658 V/rad ; εT = 0,04 rad sans tachy — la cible ≤ 0,02 rad exige le retour tachymétrique',
  },
];

/** Les 2 identités de modélisation (à écrire telles quelles au DS). */
export const IDENTITES_MODELISATION: FicheFormule[] = [
  {
    nom: 'Inertie ramenée à l’arbre moteur (radar, r = 1000)',
    formule: 'j = jm + Ja/r²',
    reperes: 'jm = 5×10⁻³, Ja = 15 000, r = 1000 ⟹ j = 0,02 kg·m² (75 % vient du moteur !)',
  },
  {
    nom: 'Inertie équivalente antenne (réducteur n côté charge)',
    formule: 'Je = Jm + n²·Jc',
    reperes: 'antenne 2013/2014/2023 : T₁(p) = km/[(Ra+La·p)(fe+Je·p)+ke·km]',
  },
];

/** Pièges attestés par le recueil. */
export const PIEGES_ANNALES: string[] = [
  '« NB : la fonction de transfert du processus est G(p) et non F(p) » — le schéma porte F(p), l’énoncé utilise G(p) (2016, 2019, 2026).',
  '« N.B. : Soignez bien votre écriture ! — BONNE CHANCE » — la présentation compte (imprimé sur 6 sujets).',
  'Bode 2026 : échelles imposées (x cm/décade, y cm/20 dB) — le tracé doit respecter la métrologie demandée.',
  'Le radar exige εT ≤ 0,02 rad : impossible sans retour tachymétrique (0,04 rad sans) — la question pousse vers la boucle interne.',
  'Rappel du professeur (2013) : ligne de Routh nulle ⟹ 2 pôles complexes conjugués (oscillation).',
  'Capsuleuse : f varie selon les scans (3,15×10⁻⁵ / 3,15×10⁻³) — vérifier l’exposant sur le sujet distribué.',
  '2014 : seul examen avec documents AUTORISÉS — toutes les autres années : tout par cœur.',
];

/* -------------------------------------------------------- les 16 événements */

export const EVENEMENTS: EvenementAnnales[] = [
  {
    id: '2026',
    annee: '2026',
    date: '21 mai 2026',
    session: 'principale',
    semestre: 'S2',
    bareme: '16 + 4',
    pagesRecueil: 'p. 20-31 (deux copies)',
    docs: 'non autorisés',
    phare: true,
    resume:
      'Le DS de l’année : capsuleuse de bocaux (moteur CC + Croix de Malte, 9 sous-questions V.A→V.I toujours identiques depuis 2020) + exercice Drone d’identification Bode — la recette n°5.',
    questions: [
      {
        label: 'V.A (Laplace)',
        titre: 'Transformée de Laplace des 4 équations du moteur ; G(p) = Ω(p)/U(p)',
        pages: 'p. 22 et 28 (copie A/B)',
        sujets: ['Modélisation MCC', 'Laplace'],
        corrige: [
          'u = R·i + L·di/dt + E ; E = Ke·ω ; C = Kc·i ; J·dω/dt = C − f·ω (CI nulles)',
          'G(p) = Kc / [(R+Lp)(f+Jp) + Ke·Kc]',
        ],
        href: '/systemes/capsuleuse?tab=chaine',
        hrefLabel: 'Système capsuleuse (paramètres 2026)',
      },
      {
        label: 'V.B (schéma-bloc)',
        titre: 'Montrer que G(p) est représentée par le schéma-bloc (retour Ke)',
        pages: 'p. 22 et 28',
        sujets: ['Schéma-blocs', 'Modélisation MCC'],
        corrige: [
          'Chaîne : 1/(R+Lp) → Kc → 1/(f+Jp), retour unitaire négatif par Ke',
          'FTBO interne = Kc/[(R+Lp)(f+Jp)] ; bouclée par Ke ⟹ G(p) ci-dessus',
        ],
        href: '/systemes/capsuleuse?tab=chaine',
        hrefLabel: 'Chaîne fonctionnelle du moteur',
      },
      {
        label: 'V.C (2ᵉ ordre)',
        titre: 'G(p) ≈ Kc/(KcKe + RJp + LJp²) : gain, ωn, ζ, T₁ et T₂',
        pages: 'p. 22 et 28',
        sujets: ['2ᵉ ordre', 'Modélisation MCC'],
        corrige: [
          'L·f et R·f négligés : G(p) = 4/(0,04 + 1,4×10⁻⁴·p + 1,4×10⁻⁸·p²)',
          'Gain statique = 1/Ke = 100 ; ωn ≈ 1 690 rad/s ; ζ ≈ 2,96 (apériodique)',
          'T₁ ≈ 3,4 ms (pôle −294 rad/s) ; T₂ ≈ 0,10 ms (pôle −9 706 rad/s)',
          'Forme conservée ensuite : G(p) = (1/Ke)/[(1+T₁p)(1+T₂p)]',
        ],
        href: '/systemes/capsuleuse?tab=etude',
        hrefLabel: 'Étude de la capsuleuse',
      },
      {
        label: 'V.D (FTBO position)',
        titre: 'FTBO de l’asservissement de position (Ka, Rr, K, 1/p)',
        pages: 'p. 23 et 29',
        sujets: ['Schéma-blocs'],
        corrige: [
          'FTBO = Ka·Rr·K·G(p)/p = 400/[p(1+T₁p)(1+T₂p)] avec Ka = 20, Rr = 0,2, K = 1',
          'Classe 1 : εp = 0, εv = 1/Kv',
        ],
        href: '/systemes/capsuleuse?tab=chaine',
        hrefLabel: 'Boucle de position',
      },
      {
        label: 'V.E (Bode imposé)',
        titre: 'Diagrammes asymptotiques aux échelles imposées, points caractéristiques',
        pages: 'p. 23 et 29',
        sujets: ['Bode'],
        corrige: [
          'Ancrage BF : 20·log 400 ≈ 52 dB ; cassures 1/T₁ ≈ 294 rad/s et 1/T₂ ≈ 9 706 rad/s',
          'Pentes −20 dB/déc, puis −40, puis −60 ; phase 0 → −90 → −180 (2×−90)',
          'La métrologie (x cm/déc, y cm/20 dB) fait partie de la note',
        ],
        href: '/systemes/capsuleuse?tab=etude',
        hrefLabel: 'Bode de la boucle (section V)',
      },
      {
        label: 'V.F (ωc)',
        titre: 'Fréquence de coupure à 0 dB ; module réel à ωc ; conclure',
        pages: 'p. 23 et 29',
        sujets: ['Bode', 'Marges'],
        corrige: [
          'ωc ≈ 286 rad/s (lecture asymptotique)',
          'Module réel à ωc ≈ −3 dB : l’approximation asymptotique est précise ici',
        ],
        href: '/systemes/capsuleuse?tab=etude',
        hrefLabel: 'Marges recalculées',
      },
      {
        label: 'V.G (marge de phase)',
        titre: 'mφ approchée à ωc ; que dire du réglage du gain ?',
        pages: 'p. 23 et 29',
        sujets: ['Marges'],
        corrige: ['mφ(ωc) ≈ 44° : réglage satisfaisant (mφ > 40°), pas de retouche du gain'],
        href: '/systemes/capsuleuse?tab=etude',
        hrefLabel: 'Marges recalculées (section V)',
      },
      {
        label: 'V.H (erreurs)',
        titre: 'Erreurs en réponse à un échelon et à une rampe (unitaires)',
        pages: 'p. 23 et 29',
        sujets: ['Précision'],
        corrige: [
          'Classe 1 ⟹ εp = 0 (échelon)',
          'εv = 1/Kv = 1/400 = 2,5×10⁻³ rad (rampe)',
        ],
        href: '/systemes/capsuleuse?tab=etude',
        hrefLabel: 'Tableau des erreurs',
      },
      {
        label: 'V.I (FTBF)',
        titre: 'FTBF de l’asservissement de position + vérifier la stabilité',
        pages: 'p. 23 et 29',
        sujets: ['Routh', 'Schéma-blocs'],
        corrige: [
          'FTBF = FTBO/(1+FTBO) — 2ᵉ ordre + intégrateur',
          'Routh : gain critique ≈ 500 pour un réglage à 400 (mG ≈ 2 dB) — BF stable',
        ],
        href: '/systemes/capsuleuse?tab=routh',
        hrefLabel: 'Routh de la boucle',
      },
      {
        label: 'Exercice (4 pts)',
        titre: 'Drone — identification par diagramme pseudo-asymptotique de Bode',
        pages: 'p. 24-25 et 30-31',
        sujets: ['Identification Bode'],
        corrige: [
          'Pentes −1, −2, −1, −3 ; cassures 1/5, 1/4, 1 ; 0 dB traversé entre 1/4 et 1',
          'Paliers de phase : −π/2 → −π (pôle 1/5) → −π/2 (zéro 1/4) → −3π/2 (pôle double en 1)',
          'Réponse : G(p) = 10(1+4p)/[p(1+5p)(1+p)²]',
        ],
        presetId: 'identification',
        href: '/identification',
        hrefLabel: 'S’entraîner en aveugle (cible DS 2026)',
      },
    ],
  },
  {
    id: '2024',
    annee: '2024',
    date: '23 mai 2024',
    session: 'principale',
    semestre: 'S2',
    bareme: '13 + 7',
    pagesRecueil: 'p. 32-38',
    docs: 'non autorisés',
    resume:
      'Capsuleuse (version 13 pts, V.A→V.I) + problème « avion-fusée hypersonique » : régulation de vitesse et boucles imbriquées — l’archétype régulation de vitesse relooké.',
    questions: [
      {
        label: 'Problème 1 (13 pts)',
        titre: 'Capsuleuse de bocaux — V.A→V.I (Laplace, schéma-bloc, 2ᵉ ordre, FTBO, Bode, ωc, mφ, erreurs, FTBF)',
        pages: 'p. 32-35',
        sujets: ['Modélisation MCC', 'Bode', 'Marges', 'Précision', 'Routh'],
        corrige: [
          'Identique au DS 2026 (mêmes 9 sous-questions) : gain 100, ωn ≈ 1 690 rad/s, ζ ≈ 2,96',
          'FTBO = 400/[p(1+T₁p)(1+T₂p)] ; ωc ≈ 286 rad/s ; mφ ≈ 44°',
        ],
        href: '/systemes/capsuleuse',
        hrefLabel: 'Système capsuleuse',
      },
      {
        label: 'Problème 2 (7 pts)',
        titre: 'Avion-fusée hypersonique — régulation de vitesse, boucles imbriquées',
        pages: 'p. 36-38',
        sujets: ['Régulation de vitesse', 'Marges', 'Précision'],
        corrige: [
          'Famille « régulation de vitesse » : H(p) = 10/[(1+0,001p)(1+0,02p)], ampli, tachymètre',
          'K(m = 0,7) = 1,025 ; mφ(K = 1) = 66° ; écart = Ω₀/(1+10K), annulé par action intégrale',
        ],
        presetId: 'regul',
        href: '/systemes/mcc?tab=etude',
        hrefLabel: 'Étude du moteur CC',
      },
    ],
  },
  {
    id: '2023',
    annee: '2023',
    date: '20 mai 2023',
    session: 'principale',
    semestre: 'S2',
    bareme: '10 + 10',
    pagesRecueil: 'p. 39-42 (une page absente de la copie)',
    docs: 'non autorisés',
    resume:
      'Bascule vers les problèmes industriels : robot livreur COVID (points de fonctionnement, marges) + antenne parabolique complète (modélisation → asservissement).',
    questions: [
      {
        label: 'Problème 1 (10 pts)',
        titre: 'Robot livreur dans un centre de COVID-19 — deux points de fonctionnement, marges',
        pages: 'p. 39-40',
        sujets: ['Marges', 'Bode', 'Précision'],
        corrige: [
          'Famille « marges » : G(p) = 1/[p(1+0,1p)(1+0,05p)] (décliné en robot livreur)',
          'Routh ⟹ 0 < K < 30 ; K(mφ = 45°) = 6,7 ; K(MG = 10 dB) = 9,5',
        ],
        presetId: 'marges',
      },
      {
        label: 'Problème 2 (10 pts)',
        titre: 'Antenne parabolique — Partie I : modélisation du moteur ; asservissement',
        pages: 'p. 40-42',
        sujets: ['Modélisation MCC', '2ᵉ ordre', 'Marges'],
        corrige: [
          'Je = Jm + n²·Jc ; T₁(p) = km/[(Ra+La·p)(fe+Je·p)+ke·km]',
          'Ra = 1,2 Ω ; La = 3 mH ; ke = km = 0,3 ; fe = 10⁻³ (2023) ; n = 0,1 ; k = 0,1 V/rd',
          'D% = 9 % ⟹ gain A de l’amplificateur',
        ],
        href: '/systemes/antenne',
        hrefLabel: 'Système antenne (paramètres 2023)',
      },
    ],
  },
  {
    id: '2020',
    annee: '2020',
    date: '9 juillet 2020',
    session: 'principale',
    semestre: 'S2',
    bareme: '12 + 8',
    pagesRecueil: 'p. 43-48',
    docs: 'non autorisés',
    resume:
      'Capsuleuse (12 pts — f = 3,15×10⁻⁵ sur cette copie) + l’exercice marges standard sur 1/[p(1+0,1p)(1+0,05p)].',
    questions: [
      {
        label: 'Problème (12 pts)',
        titre: 'Capsuleuse de bocaux — V.A→V.I',
        pages: 'p. 43-47',
        sujets: ['Modélisation MCC', 'Bode', 'Marges', 'Précision', 'Routh'],
        corrige: [
          'Cette copie porte f = 3,15×10⁻⁵ (2026 également ; une copie 2024 porte 3,15×10⁻³ — vérifier l’exposant)',
          'Gain 100, ωn ≈ 1 690 rad/s, ζ ≈ 2,96 ; FTBO 400/[p(1+T₁p)(1+T₂p)] ; mφ ≈ 44°',
        ],
        href: '/systemes/capsuleuse',
        hrefLabel: 'Système capsuleuse',
      },
      {
        label: 'Exercice (8 pts)',
        titre: 'Marges sur G(p) = 1/[p(1+0,1p)(1+0,05p)]',
        pages: 'p. 48',
        sujets: ['Marges', 'Routh', 'Bode'],
        corrige: [
          'Routh (0,005p³+0,15p²+p+K) ⟹ 0 < K < 30',
          'K(mφ = 45°) = 6,7 ; K(MG = 10 dB) = 9,5',
        ],
        presetId: 'marges',
      },
    ],
  },
  {
    id: '2019c',
    annee: '2019 (contrôle)',
    date: '2019, session de contrôle',
    session: 'contrôle',
    semestre: 'S2',
    bareme: '6+6+4+4',
    pagesRecueil: 'p. 1-3',
    docs: 'non autorisés',
    resume:
      'Le DS « 4 exercices » (identique à mai 2016) : avance de phase, 3ᵉ ordre, analyse/synthèse sur système instable, identification Bode — les recettes 3, 7, 4 et 5.',
    questions: [
      {
        label: 'Exercice 1 (6 pts)',
        titre: 'Synthèse d’un réseau correcteur à avance de phase sur K/[p(p+2)]',
        pages: 'p. 1',
        sujets: ['Avance de phase', 'Précision', 'Marges'],
        corrige: [
          'εv = 2/K ≤ 0,1 ⟹ K ≥ 20 (Kv = K/2) ; D% ≈ 48,6 % (m = 0,224)',
          'Cahier m = √2/2 : compenser le pôle à 1/2 ⟹ aT = 0,5 ; T = 0,05 s ; a = 10',
          'ωc = 4,25 rad/s ; mφ : 25,2° → 65,5° ; BF : m = 0,707, ω₀ = 14,1 rad/s',
        ],
        presetId: 'avance',
        presetTab: 'correcteur',
        href: '/studio?preset=avance&tab=correcteur',
        hrefLabel: 'Recette guidée du DS (Studio)',
      },
      {
        label: 'Exercice 2 (6 pts)',
        titre: 'Système du 3ᵉ ordre K/[p(p²+ap+b)]',
        pages: 'p. 2',
        sujets: ['Routh', 'Marges'],
        corrige: [
          'Routh ⟹ stable ssi a > 0 et ab > k > 0',
          'MG = 12 dB ⟹ k = ab/4',
          'Pôle BF imposé en −1 ⟹ (a = 2, b = 2, k = 1) ; FTBF = 1/[(p+1)(p²+p+1)]',
          'a = 2 : réponse à e(t) = u₀·u(t) — pôles −1 et −0,5 ± j0,866 (deux régimes)',
        ],
        presetId: 'troisieme',
      },
      {
        label: 'Exercice 3 (4 pts)',
        titre: 'Analyse et synthèse temporelles & fréquentielles — G(p) = (1+p)/[p(p−1)(p+3)]',
        pages: 'p. 2',
        sujets: ['Routh', 'Revers', 'Bode'],
        corrige: [
          'Processus instable en BO (pôle +1) ; FTBF = k·G/(1+k·G)',
          'Routh ⟹ k > 6 : un gain pur stabilise',
          'Critère du revers sur Bode ⟹ même condition : k > 6',
        ],
        presetId: 'stabilisation',
      },
      {
        label: 'Exercice 4 (4 pts)',
        titre: 'Identification paramétrique — approche fréquentielle',
        pages: 'p. 3',
        sujets: ['Identification Bode'],
        corrige: [
          'Pentes −1, −2, −1, −3 ; cassures 1/5, 1/4, 1 ; paliers −π/2, −π, −3π/2',
          'G(p) = 10(1+4p)/[p(1+5p)(1+p)²]',
        ],
        presetId: 'identification',
        href: '/identification',
        hrefLabel: 'Atelier identification',
      },
    ],
  },
  {
    id: '2019',
    annee: '2019',
    date: '18 mai 2019',
    session: 'principale',
    semestre: 'S2',
    bareme: '10+4+6',
    pagesRecueil: 'p. 49-55',
    docs: 'non autorisés',
    resume:
      'Soufflerie (identification 1ᵉʳ ordre + retard pur + boucle auxiliaire λ) + identification Bode + radar de poursuite.',
    questions: [
      {
        label: 'Problème 1 (10 pts)',
        titre: 'Soufflerie — régulation de température avec transport pur',
        pages: 'p. 49-51',
        sujets: ['Retard pur', 'Marges', 'Précision'],
        corrige: [
          'Identification : θs/u = (5/3)/(1+5s) ; retard pur d/(Q/S) = 1 s',
          'k = 4,27 pour MG = 6 dB ; mφ = 56° ; εp = 19 %',
          'Boucle auxiliaire λ = 1/k : écart nul, mφ = 68°',
        ],
        href: '/systemes/soufflerie',
        hrefLabel: 'Système soufflerie',
      },
      {
        label: 'Exercice (4 pts)',
        titre: 'Identification Bode (diagramme pseudo-asymptotique)',
        pages: 'p. 51',
        sujets: ['Identification Bode'],
        corrige: ['G(p) = 10(1+4p)/[p(1+5p)(1+p)²] — cassures 1/5, 1/4, 1'],
        presetId: 'identification',
      },
      {
        label: 'Problème 2 (6 pts)',
        titre: 'Radar de poursuite — asservissement de position angulaire',
        pages: 'p. 52-55',
        sujets: ['Modélisation MCC', 'Précision', '2ᵉ ordre'],
        corrige: [
          'j = jm + Ja/r² = 0,02 kg·m² ; F₁(p) = 2/(1+0,04p)',
          'α ≈ 658 V/rad ; tr5% = 0,17 s ; εT = 0,04 rad — la cible 0,02 rad exige le retour tachymétrique',
        ],
        href: '/systemes/radar',
        hrefLabel: 'Système radar (E1-E3)',
      },
    ],
  },
  {
    id: '2018a',
    annee: '2018 (janvier)',
    date: '3 janvier 2018',
    session: 'principale',
    semestre: 'S1',
    bareme: '8+8+4',
    pagesRecueil: 'p. 62-69 (+ corrigé manuscrit p. 62-67)',
    docs: 'non autorisés',
    resume:
      'Le seul examen de janvier (S1) : régulation de vitesse, marges (mφ 45°, MG 10 dB, Routh) et identification Bode — corrigé manuscrit encre violette dans le recueil.',
    questions: [
      {
        label: 'Exercice 1 (8 pts)',
        titre: 'Régulation de vitesse (moteur + ampli + tachymètre)',
        pages: 'p. 62-67',
        sujets: ['Régulation de vitesse', 'Précision', 'Marges'],
        corrige: [
          'FTBO = 10K/[(1+0,001p)(1+0,02p)] (ampli 10, tachy 0,1 V·s)',
          'K(m = 0,7) = 1,025 ; mφ(K = 1) = 66°',
          'Écart statique = Ω₀/(1+10K) ; annulation par action intégrale',
        ],
        presetId: 'regul',
      },
      {
        label: 'Exercice 2 (8 pts)',
        titre: 'Marges : K pour mφ = 45°, K pour MG = 10 dB, Routh',
        pages: 'p. 68',
        sujets: ['Marges', 'Routh'],
        corrige: [
          'G(p) = 1/[p(1+0,1p)(1+0,05p)] : Routh ⟹ 0 < K < 30',
          'K(mφ = 45°) = 6,7 ; K(MG = 10 dB) = 9,5',
        ],
        presetId: 'marges',
      },
      {
        label: 'Exercice 3 (4 pts)',
        titre: 'Identification Bode (module et phase imprimés)',
        pages: 'p. 69',
        sujets: ['Identification Bode'],
        corrige: ['G(p) = 10(1+4p)/[p(1+5p)(1+p)²]'],
        presetId: 'identification',
      },
    ],
  },
  {
    id: '2018',
    annee: '2018 (mai)',
    date: '18 mai 2018',
    session: 'principale',
    semestre: 'S2',
    bareme: '10+4+6',
    pagesRecueil: 'p. 80-83 (+ 53-55)',
    docs: 'non autorisés',
    duplique: 'quasi-duplicata de mai 2019 (soufflerie + identification + radar)',
    resume:
      'Quasi-duplicata de l’épreuve de mai 2019 : soufflerie, identification Bode, radar de poursuite.',
    questions: [
      {
        label: 'Problème 1 (10 pts)',
        titre: 'Soufflerie — régulation de température',
        pages: 'p. 80-81 (énoncé : p. 53-55)',
        sujets: ['Retard pur', 'Marges', 'Précision'],
        corrige: ['(5/3)/(1+5s) ; retard 1 s ; k = 4,27 (MG 6 dB) ; mφ 56° ; λ = 1/k ⟹ εp = 0'],
        href: '/systemes/soufflerie',
        hrefLabel: 'Système soufflerie',
      },
      {
        label: 'Exercice (4 pts)',
        titre: 'Identification Bode',
        pages: 'p. 82',
        sujets: ['Identification Bode'],
        corrige: ['G(p) = 10(1+4p)/[p(1+5p)(1+p)²]'],
        presetId: 'identification',
      },
      {
        label: 'Problème 2 (6 pts)',
        titre: 'Radar de poursuite',
        pages: 'p. 83',
        sujets: ['Modélisation MCC', 'Précision'],
        corrige: ['j = 0,02 kg·m² ; α = 658 V/rad ; εT = 0,04 rad sans tachy'],
        href: '/systemes/radar',
        hrefLabel: 'Système radar',
      },
    ],
  },
  {
    id: '2017',
    annee: '2017',
    date: '18 mai 2017',
    session: 'principale',
    semestre: 'S2',
    bareme: '10+4+4+2',
    pagesRecueil: 'p. 84-93 et 102-107 (trois copies + corrigé manuscrit p. 94-95)',
    docs: 'non autorisés',
    resume:
      'Radar de poursuite en problème principal (10 pts), puis le trio 3ᵉ ordre / analyse-synthèse / identification (2 pts seulement).',
    questions: [
      {
        label: 'Exercice 1 (10 pts)',
        titre: 'Radar de poursuite — asservissement de position',
        pages: 'p. 84-87 (copie A) / 102-105 (copie C)',
        sujets: ['Modélisation MCC', 'Précision', '2ᵉ ordre'],
        corrige: [
          'j = jm + Ja/r² = 0,02 ; F₁(p) = 2/(1+0,04p) ; εT = 0,04 rad',
          'Retour tachymétrique β : εT divisé par deux — découple rapidité et précision',
        ],
        href: '/systemes/radar',
        hrefLabel: 'Système radar',
      },
      {
        label: 'Exercice 2 (4 pts)',
        titre: 'Système du 3ᵉ ordre K/[p(p²+ap+b)]',
        pages: 'p. 88 (copie A) / 106 (copie C)',
        sujets: ['Routh', 'Marges'],
        corrige: ['a > 0, ab > k > 0 ; MG 12 dB ⟹ k = ab/4 ; a = 2 ⟹ b = 2, k = 1'],
        presetId: 'troisieme',
      },
      {
        label: 'Exercice 3 (4 pts)',
        titre: 'Analyse et synthèse — G(p) = (1+p)/[p(p−1)(p+3)]',
        pages: 'p. 88-89 (copie A) / 106 (copie C)',
        sujets: ['Routh', 'Revers'],
        corrige: ['k > 6 (Routh) ; critère du revers sur Bode ⟹ même condition'],
        presetId: 'stabilisation',
      },
      {
        label: 'Exercice 4 (2 pts)',
        titre: 'Identification Bode',
        pages: 'p. 89 (copie A) / 107 (copie C)',
        sujets: ['Identification Bode'],
        corrige: ['G(p) = 10(1+4p)/[p(1+5p)(1+p)²]'],
        presetId: 'identification',
      },
    ],
  },
  {
    id: '2016',
    annee: '2016',
    date: '26 mai 2016',
    session: 'principale',
    semestre: 'S2',
    bareme: '6+6+4+4',
    pagesRecueil: 'p. 108-110 (+ corrigés manuscrits p. 111-135)',
    docs: 'non autorisés',
    duplique: 'identique au contrôle 2019 (les 4 mêmes exercices)',
    resume:
      'Le DS « 4 exercices » original — le recueil contient 4 fascicules de corrigé manuscrit (25 pages).',
    questions: [
      {
        label: 'Exercice 1 (6 pts)',
        titre: 'Avance de phase sur K/[p(p+2)] (NB : « G(p) et non F(p) »)',
        pages: 'p. 108',
        sujets: ['Avance de phase', 'Précision', 'Marges'],
        corrige: [
          'K ≥ 20 (Kv = K/2) ; aT = 1/2 ; T = 0,05 ; a = 10 ; mφ 25,2° → 65,5°',
        ],
        presetId: 'avance',
        presetTab: 'correcteur',
      },
      {
        label: 'Exercice 2 (6 pts)',
        titre: 'Système du 3ᵉ ordre',
        pages: 'p. 109',
        sujets: ['Routh', 'Marges'],
        corrige: ['ab > k > 0 ; MG 12 dB ⟹ k = ab/4 ; a = 2 ⟹ b = 2, k = 1'],
        presetId: 'troisieme',
      },
      {
        label: 'Exercice 3 (4 pts)',
        titre: 'Analyse et synthèse temporelles & fréquentielles',
        pages: 'p. 109',
        sujets: ['Routh', 'Revers'],
        corrige: ['G = (1+p)/[p(p−1)(p+3)] ; k > 6'],
        presetId: 'stabilisation',
      },
      {
        label: 'Exercice 4 (4 pts)',
        titre: 'Identification paramétrique — approche fréquentielle',
        pages: 'p. 110',
        sujets: ['Identification Bode'],
        corrige: ['G(p) = 10(1+4p)/[p(1+5p)(1+p)²]'],
        presetId: 'identification',
      },
    ],
  },
  {
    id: '2014',
    annee: '2014',
    date: '21 mai 2014',
    session: 'principale',
    semestre: 'S2',
    bareme: '10 + 10',
    pagesRecueil: 'p. 136-139',
    docs: 'AUTORISÉS (seul cas du recueil)',
    resume:
      'Le seul examen avec documents autorisés : antenne parabolique complète + régulation de vitesse.',
    questions: [
      {
        label: 'Problème (10 pts)',
        titre: 'Antenne parabolique — Partie I : modélisation ; Partie II : étude en boucle fermée',
        pages: 'p. 136-138',
        sujets: ['Modélisation MCC', '2ᵉ ordre', 'Marges'],
        corrige: [
          'Je = Jm + n²·Jc ; T₁(p) = km/[(Ra+La·p)(fe+Je·p)+ke·km]',
          'Ra = 1,2 Ω, La = 3 mH, ke = km = 0,3, fe = 10⁻² (2014), n = 0,1',
          'D% = 9 % ⟹ gain A de l’ampli',
        ],
        href: '/systemes/antenne',
        hrefLabel: 'Système antenne (paramètres 2014)',
      },
      {
        label: 'Exercice (10 pts)',
        titre: 'Régulation de vitesse',
        pages: 'p. 139',
        sujets: ['Régulation de vitesse', 'Précision', 'Marges'],
        corrige: ['K(m = 0,7) = 1,025 ; mφ(K = 1) = 66° ; écart = Ω₀/(1+10K)'],
        presetId: 'regul',
      },
    ],
  },
  {
    id: '2013',
    annee: '2013',
    date: '27 mai 2013',
    session: 'principale',
    semestre: 'S2',
    bareme: '10 + 10',
    pagesRecueil: 'p. 140-143',
    docs: 'non autorisés',
    resume:
      'Quatre exercices : schéma-blocs + Routh, marges sur H = 50/(50+15p+p²), stabilisation, antenne (ancienne forme).',
    questions: [
      {
        label: 'Exercice 1',
        titre: 'Schéma-blocs (G₁ = a/p, G₄ = −1) + Routh : stabilité, oscillation, D% = 10 %',
        pages: 'p. 140-141',
        sujets: ['Schéma-blocs', 'Routh', '2ᵉ ordre'],
        corrige: [
          'Réduire la boucle interne (G₄ = −1) puis composer G₁·(boucle)·G₃',
          'Routh en a ; ligne nulle ⟹ 2 pôles complexes conjugués (rappel imprimé sur le sujet)',
          'D% = 10 % ⟹ m = 0,59 (2ᵉ ordre dominant)',
        ],
        href: '/studio',
        hrefLabel: 'Composer la FTBO au Studio',
      },
      {
        label: 'Exercice 2',
        titre: 'H(p) = 50/(50+15p+p²) : FTBO/FTBF, ω₁, ω₂, C pour mφ = 45°',
        pages: 'p. 141-142',
        sujets: ['Marges', 'Bode', 'Précision'],
        corrige: [
          'Pôles réels −5 et −10 s⁻¹ (m > 1 : apériodique)',
          'ω₂ (phase à −135°) = 17,8 rad/s ; |H(jω₂)| = −17,6 dB',
          'C(mφ = 45°) = 1/|H(jω₂)| ≈ 7,6 (0 dB calé à ω₂) ; εp = 1/(1+C)',
        ],
        presetId: 'h50',
      },
      {
        label: 'Exercice 3',
        titre: 'Stabilisation : (1+p)/[p(p−1)(p+3)]',
        pages: 'p. 142',
        sujets: ['Routh', 'Revers'],
        corrige: ['Routh ⟹ k > 6'],
        presetId: 'stabilisation',
      },
      {
        label: 'Exercice 4',
        titre: 'Antenne parabolique (ancienne forme)',
        pages: 'p. 143',
        sujets: ['Modélisation MCC'],
        corrige: ['Je = Jm + n²·Jc ; T₁(p) = km/[(Ra+La·p)(fe+Je·p)+ke·km]'],
        href: '/systemes/antenne',
        hrefLabel: 'Système antenne',
      },
    ],
  },
  {
    id: '2013c',
    annee: '2013 (contrôle)',
    date: '19 juin 2013',
    session: 'contrôle',
    semestre: 'S2',
    bareme: '8 + 12',
    pagesRecueil: 'p. 4-7 (deux copies)',
    docs: 'non autorisés',
    resume:
      'Contrôle : stabilisation + la « nacelle » — identification temporelle du 2ᵉ ordre (la seule du recueil) puis harmonique.',
    questions: [
      {
        label: 'Exercice 1 (8 pts)',
        titre: 'Stabilisation d’un système instable : (1+p)/[p(p−1)(p+3)]',
        pages: 'p. 4-5',
        sujets: ['Routh', 'Revers'],
        corrige: ['k > 6 (Routh : p³+2p²+(k−3)p+k)'],
        presetId: 'stabilisation',
      },
      {
        label: 'Exercice 2 (12 pts)',
        titre: 'Nacelle — identification temporelle 2ᵉ ordre + harmonique (échelon 5°)',
        pages: 'p. 6-7',
        sujets: ['2ᵉ ordre', 'Identification temporelle'],
        corrige: [
          'K = 1, ωn = 60 rad/s, m = 0,6 ⟹ D% = 9,5 %',
          'Réfuter le 1ᵉʳ ordre (dépassement) ; pseudo-période, εv (rampe), résonance Q = 1/(2m·√(1−m²)) = 1,04',
        ],
        presetId: 'nacelle',
      },
    ],
  },
  {
    id: '2010',
    annee: '2010',
    date: '24 mai 2010',
    session: 'principale',
    semestre: 'S2',
    bareme: '7+6+7',
    pagesRecueil: 'p. 144-146',
    docs: 'non autorisés',
    resume:
      'Trois exercices : schéma-blocs + Routh, avance de phase (l’énoncé original de la recette), Nyquist k/[p(τp+1)²].',
    questions: [
      {
        label: 'Exercice 1 (7 pts)',
        titre: 'Schéma-blocs (G₁ = a/p, G₂ = 1/(p+3), G₃ = 1/(p+2), G₄ = −1) : Routh, oscillation, D% = 10 %, marges à a = 1',
        pages: 'p. 144',
        sujets: ['Schéma-blocs', 'Routh', '2ᵉ ordre', 'Marges'],
        corrige: [
          'a) Routh en a ⟹ domaine de stabilité',
          'b) Juste oscillant : ligne de Routh nulle ⟹ 2 pôles imaginaires purs',
          'c) D% = 10 % ⟹ m = 0,59 ; t₁ = π/(ω₀√(1−m²))',
          'd) Marges à a = 1 : lire ωc et −180° sur le Bode (Studio)',
        ],
        href: '/studio',
        hrefLabel: 'Composer la FTBO au Studio',
      },
      {
        label: 'Exercice 2 (6 pts)',
        titre: 'Avance de phase sur K/[p(p+2)] — l’énoncé original',
        pages: 'p. 145',
        sujets: ['Avance de phase', 'Précision', 'Marges'],
        corrige: [
          'K ≥ 20 ; aT = 1/2 ; T = 0,05 s ; a = 10 ; mφ 25° → 65°',
          'Mêmes questions reprises en 2016 et contrôle 2019',
        ],
        presetId: 'avance',
        presetTab: 'correcteur',
      },
      {
        label: 'Exercice 3 (7 pts)',
        titre: 'Nyquist : k/[p(τp+1)²], k = 0,08 s⁻¹, τ = 20 s, puis Gr = 0,4',
        pages: 'p. 146',
        sujets: ['Nyquist', 'Marges'],
        corrige: [
          'k = 0,08 : ωc = 0,045 rad/s, mφ ≈ 6,6° ; croisement réel à −0,8 (ω = 0,05 rad/s) ⟹ mG ≈ 2 dB',
          'k critique = 0,1 (le point critique est à 0,8 du centre)',
          'Gr = 0,4 : mφ = 36°, croisement à −0,32 ⟹ mG ≈ 10 dB — réglage demandé',
        ],
        presetId: 'nyquist',
        presetTab: 'nyquist',
      },
    ],
  },
  {
    id: '2010c',
    annee: '2010 (contrôle)',
    date: '17 juin 2010',
    session: 'contrôle',
    semestre: 'S2',
    bareme: 'non indiqué sur la copie',
    pagesRecueil: 'p. 8-15 (deux copies)',
    docs: 'non autorisés',
    resume:
      'Contrôle : régulation de vitesse + un moteur CC complet en 8 questions (cascade, saturation).',
    questions: [
      {
        label: 'Exercice',
        titre: 'Régulation de vitesse (moteur + ampli + tachymètre)',
        pages: 'p. 8-11 (copie A)',
        sujets: ['Régulation de vitesse', 'Précision', 'Marges'],
        corrige: ['K(m = 0,7) = 1,025 ; mφ(K = 1) = 66° ; écart = Ω₀/(1+10K) ; annulation par I'],
        presetId: 'regul',
      },
      {
        label: 'Problème',
        titre: 'Moteur CC complet — 8 questions (cascade, saturation)',
        pages: 'p. 12-15 (copie B)',
        sujets: ['Modélisation MCC', 'Schéma-blocs'],
        corrige: [
          'Modélisation induit + mécanique, schéma-bloc, FTBO/FTBF',
          'Limites (saturation) : le linéaire s’arrête là où la physique commence',
        ],
        href: '/systemes/mcc',
        hrefLabel: 'Système moteur CC',
      },
    ],
  },
  {
    id: '2009',
    annee: '2009',
    date: 'juin 2009',
    session: 'contrôle',
    semestre: 'S2',
    bareme: 'non indiqué sur la copie',
    pagesRecueil: 'p. 16-19 (deux copies)',
    docs: 'non autorisés',
    resume:
      'Le plus ancien événement du recueil : marges sur H = 50/(50+15p+p²) (repris en 2013) + régulation de vitesse.',
    questions: [
      {
        label: 'Exercice 1',
        titre: 'H(p) = 50/(50+15p+p²) + correcteur C pour mφ = 45°',
        pages: 'p. 16-17 (copie A)',
        sujets: ['Marges', 'Bode', 'Précision'],
        corrige: [
          'ω₂ (−135°) = 17,8 rad/s ; |H(jω₂)| = −17,6 dB ⟹ C ≈ 7,6',
          'Repris à l’identique en mai 2013',
        ],
        presetId: 'h50',
      },
      {
        label: 'Exercice 2',
        titre: 'Régulation de vitesse (identique au contrôle 2010)',
        pages: 'p. 18-19 (copie B)',
        sujets: ['Régulation de vitesse', 'Précision'],
        corrige: ['K(m = 0,7) = 1,025 ; mφ(K = 1) = 66° ; écart = Ω₀/(1+10K)'],
        presetId: 'regul',
      },
    ],
  },
];

/** Liste des sujets (filtres) — l’ordre d’affichage. */
export const SUJETS = [
  'Bode',
  'Marges',
  'Routh',
  'Précision',
  'Identification Bode',
  'Modélisation MCC',
  '2ᵉ ordre',
  'Revers',
  'Schéma-blocs',
  'Avance de phase',
  'Nyquist',
  'Régulation de vitesse',
  'Identification temporelle',
  'Retard pur',
  'Laplace',
] as const;

/** Statistiques d’ensemble (affichées en tête de page). */
export const STATS_ANNALES = {
  evenements: EVENEMENTS.length,
  archetypes: 14,
  periode: '2009 → 2026',
  identification: EVENEMENTS.filter((e) => e.questions.some((q) => q.sujets.includes('Identification Bode'))).length,
};
