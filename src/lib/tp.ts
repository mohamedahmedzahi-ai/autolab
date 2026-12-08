/**
 * AutoLab — MODE TP (ÉTAPE 7) : fascicules de manipulations guidées TP1-TP4.
 * TP1 — Moteur CC à deux boucles (Série 2 Ex3, valeurs attestées)
 * TP2 — Le correcteur proportionnel P (antenne, DS 2016/2019 attestés)
 * TP3 — L'intégration : I, PI et compensation (navire + MCC)
 * TP4 — PID : le réglage complet (antenne)
 *
 * RÈGLES :
 *  1. Chaque valeur attendue est CALCULÉE par le moteur AutoLab avec les MÊMES
 *     fonctions que les onglets (TemporelTab → numericPerf, Bode → margins…),
 *     pour que « ce que l'étudiant relève » et « ce que le fascicule attend »
 *     coïncident exactement. Aucune valeur codée en dur sans source.
 *  2. Les corrigés citent les valeurs attestées des TD/DS/annales quand elles
 *     existent ; le navire est badgé « scénario » (structure du cours, valeurs
 *     plausibles non attestées).
 *  3. Les manipulations utilisent les presets et sliders existants de l'app.
 */
import { TF } from './engine/tf';
import { metrics2nd, simulateStep } from './engine/time';
import { margins } from './engine/freq';
import { criticalK } from './engine/routh';
import { buildCorrecteur } from './engine/correcteur';
import type { CorrecteurState } from './engine/correcteur';
import { autoRange, numericPerf } from './studio';
import { antenne } from './systems/antenne';
import { mcc } from './systems/mcc';
import { navire } from './systems/navire';

/* ============================ Types ============================ */

/** Une valeur numérique à relever / calculer, vérifiée automatiquement. */
export interface TPRow {
  id: string;
  label: string;
  unit?: string;
  hint?: string;
  /** Valeur attendue — TOUJOURS calculée par le moteur (voir RÈGLES). */
  expected: () => number;
  /** Tolérance relative (0,02 = 2 %) et/ou absolue. */
  tolRel?: number;
  tolAbs?: number;
  /** Décimales d'affichage de la valeur attendue. */
  dec?: number;
  corrige: string;
}

export interface TPChoice {
  label: string;
  ok: boolean;
}

/** Une manipulation : consignes + relevés (rows) et/ou question (qcm). */
export interface TPStep {
  id: string;
  titre: string;
  but: string;
  consignes: string[];
  /** Rappel du réglage exact (params et/ou correcteur). */
  reglage?: string;
  /** Lien « ouvrir la manipulation » — onglet du système. */
  lien?: { label: string; href: string };
  source?: string;
  rows?: TPRow[];
  qcm?: { enonce: string; choices: TPChoice[]; corrige: string };
}

export interface TP {
  id: string;
  numero: number;
  titre: string;
  sous: string;
  sysId: string;
  duree: string;
  notions: string;
  objectifs: string[];
  source: string;
  scenario?: boolean;
  steps: TPStep[];
}

/* ==================== Mêmes calculs que les onglets ==================== */

/** D% affiché par l'onglet Temporel : formule exacte si FTBF canonique,
 *  sinon la mesure numérique de l'onglet (RK4 + numericPerf). */
export function dpctAffiche(T: TF): number | null {
  const c2 = T.canonical2();
  if (c2) return metrics2nd(c2.K, c2.m, c2.w0).Dpct;
  const poles = T.poles;
  const maxRe = Math.max(...poles.map((p) => p.re), 0);
  const taus = poles.filter((p) => p.re < -1e-9).map((p) => 1 / Math.abs(p.re));
  const tauDom = taus.length ? Math.max(...taus) : 1;
  const tMax = maxRe > 1e-9 ? Math.min(Math.max(3 / maxRe, 1), 20) : Math.min(Math.max(5 * tauDom, 2), 80);
  return numericPerf(simulateStep(T, tMax, 1600)).Dpct;
}

/** Marges affichées par l'onglet Bode (la page : autoRange puis ×1,5). */
export function margesAffichees(G: TF): { mPhiDeg: number | null; mGDdB: number | null } {
  const [wMin, wMax] = autoRange(G);
  const m = margins(G, wMin / 1.5, wMax * 1.5, 8000);
  return { mPhiDeg: m.mPhiDeg, mGDdB: m.mGDdB };
}

/** Vérifie une réponse numérique avec la tolérance de la ligne. */
export function verifieRow(row: TPRow, answer: number): boolean {
  if (!isFinite(answer)) return false;
  const e = row.expected();
  const tol = Math.max(row.tolAbs ?? 0, (row.tolRel ?? 0) * Math.abs(e));
  return Math.abs(answer - e) <= tol + 1e-12;
}

/** Nombre d'items vérifiables d'un TP (relevés + QCM). */
export function tpItems(tp: TP): number {
  return tp.steps.reduce((n, s) => n + (s.rows?.length ?? 0) + (s.qcm ? 1 : 0), 0);
}

/* ==================== Paramètres de manipulation ==================== */

/** Correcteur (valeurs du panneau de l'onglet Correcteur). */
function corr(structure: CorrecteurState['structure'], gr: number, ti: number, td = 0.1): CorrecteurState {
  return { structure, pidForm: 'mixte', gr, ti, td, aPh: 4, tPh: 0.5 };
}

/** FTBO de l'antenne pour un couple (A, La). */
const Gant = (A: number, La: number) => antenne.build({ A, La }).G;
/** FTBO du MCC (Série 2 Ex3). */
const Gmcc = (R: number) => mcc.build({ R, ke: 1.55, Cr: 12 }).G;
/** FTBO du navire (scénario). */
const Gnav = (Kr = 20) => navire.build({ Kr, K: 0.05, tau: 10 }).G;

/** W₀ = gain statique de la boucle tachymétrique du MCC (ke = 1,55). */
const W0mcc = () => (90 * 1.35) / (1 + 1.55 * 90 * 1.35);

/* ============================ TP 1 ============================ */

const tp1: TP = {
  id: 'tp1',
  numero: 1,
  titre: 'Le moteur CC à deux boucles',
  sous: 'Chaîne, boucle tachymétrique, écart statique et perturbation',
  sysId: 'mcc',
  duree: '≈ 30 min',
  notions: 'Schéma-bloc · boucle interne · classe 0 · écart statique · perturbation',
  objectifs: [
    "Lire une chaîne fonctionnelle réelle (comparateur, correcteur R, convertisseur Kc, mécanique F(p), perturbation Cr, retour tachymétrique ke).",
    "Régler le gain R pour un cahier des charges d'écart statique — la question du TD (Série 2 Ex3).",
    "Mesurer l'effet d'une perturbation et comprendre pourquoi l'écart de la classe 0 ne s'annule pas.",
  ],
  source: 'TD n°2 / Série N°2 Exercice 3 (2016-17, corrigé manuscrit) — annales INSAT',
  steps: [
    {
      id: 'tp1-m1',
      titre: 'Lire la chaîne',
      but: 'Reconnaître la boucle tachymétrique interne et la perturbation de couple.',
      consignes: [
        "Ouvrir la manipulation (onglet Chaîne) et suivre la chaîne : Ωc → comparateur → R → Kc = 1,35 → mécanique 90/(1+17p) → Ω.",
        'Repérer la boucle interne ke (tachymètre) qui referme la vitesse sur l’entrée du convertisseur, et le sommateur −Cr.',
      ],
      lien: { label: '⚙️ Moteur CC ▸ Chaîne', href: '/systemes/mcc?tab=chaine' },
      source: 'Structure attestée Série 2 Ex3',
      qcm: {
        enonce: 'À quoi sert la boucle tachymétrique interne (capteur ke) ?',
        choices: [
          { label: 'Elle annule l’erreur statique de vitesse', ok: false },
          {
            label: 'Elle amortit et accélère la boucle interne (τ : 17 s → 0,09 s) sans toucher au comparateur extérieur',
            ok: true,
          },
          { label: 'Elle mesure la position de l’arbre', ok: false },
          { label: 'Elle remplace le correcteur R', ok: false },
        ],
        corrige:
          'W = Kc·F/(1+ke·Kc·F) : le pôle passe de −1/17 rad/s (τ = 17 s sans tachymètre) à −(1+ke·Kc·90)/17 = −11,1 rad/s (τ′ = 0,09 s), soit ≈ 190× plus rapide. Le gain statique descend dans le même rapport — ce que compense le correcteur R : on règle ainsi stabilité interne et précision séparément. Même leçon sur le radar et le suiveur solaire.',
      },
    },
    {
      id: 'tp1-m2',
      titre: 'Gain statique de la boucle interne',
      but: 'Lire W₀ dans les valeurs live et comprendre le prix de la tachymétrie.',
      consignes: [
        'Dans l’onglet Chaîne, lire la valeur « W₀ (boucle interne) » (paramètres par défaut : R = 29,6 ; ke = 1,55 ; Cr = 12).',
      ],
      lien: { label: '⚙️ Moteur CC ▸ Chaîne', href: '/systemes/mcc?tab=chaine' },
      rows: [
        {
          id: 'tp1-m2-r1',
          label: 'W₀ — gain statique de la boucle interne',
          hint: 'W₀ = 90·Kc/(1 + ke·90·Kc) avec Kc = 1,35 et ke = 1,55.',
          expected: W0mcc,
          tolRel: 0.02,
          dec: 3,
          corrige: 'W₀ = 121,5/(1 + 188,3) = 0,642. La boucle tachymétrique divise le gain statique par 1+ke·Kc·90 ≈ 190 : c’est le prix de la rapidité — récupéré par le correcteur R.',
        },
      ],
    },
    {
      id: 'tp1-m3',
      titre: 'Régler R pour un écart de 5 %',
      but: 'La question du TD : calculer le gain R qui donne ε = 5 %.',
      consignes: [
        'Calculer R pour que l’écart statique à l’échelon soit 5 % (εp = 1/(1+R·W₀)).',
        'Vérifier ensuite avec le preset « R = 29,6 — ε = 5 % » du panneau de gauche.',
      ],
      lien: { label: '⚙️ Moteur CC ▸ Chaîne', href: '/systemes/mcc?tab=chaine' },
      source: 'Question du TD (Série 2 Ex3)',
      rows: [
        {
          id: 'tp1-m3-r1',
          label: 'Correcteur R pour ε = 5 %',
          unit: 'V/V',
          hint: 'εp = 1/(1+R·W₀) = 0,05 ⟹ R·W₀ = 19.',
          expected: () => 19 / W0mcc(),
          tolRel: 0.03,
          dec: 1,
          corrige: 'R·W₀ = 19 ⟹ R = 19/0,642 = 29,6 — la réponse du TD (Série 2 Ex3). Le preset de l’app règle exactement ce cas : l’onglet affiche « ε statique = 5 % ».',
        },
      ],
    },
    {
      id: 'tp1-m4',
      titre: 'Vitesse d’équilibre avec perturbation',
      but: 'Appliquer la superposition T₁/T₂ du cours et lire Ω(∞).',
      consignes: [
        'Charger le preset « R = 29,6 — ε = 5 % », puis lire Ω(∞) dans les valeurs live (Ωc = 157 rad/s et Cr = 12 N·m).',
      ],
      lien: { label: '⚙️ Moteur CC ▸ Chaîne', href: '/systemes/mcc?tab=chaine' },
      source: 'Question du TD : Ω(∞) à Ωc = 157 rad/s, Cr = 12 N·m',
      rows: [
        {
          id: 'tp1-m4-r1',
          label: 'Vitesse d’équilibre Ω(∞)',
          unit: 'rad/s',
          hint: 'Ω(∞) = T₁(0)·Ωc + T₂(0)·Cr.',
          expected: () => {
            const R = 29.6;
            const d = 1 + 1.55 * 1.35 * 90 + R * 1.35 * 90;
            return ((R * 1.35 * 90) / d) * 157 + (-90 / d) * 12;
          },
          tolRel: 0.01,
          dec: 1,
          corrige: 'T₁(0) = R·Kc·90/(1+ke·Kc·90+R·Kc·90) = 0,95 et T₂(0) = −90/3785,7 = −0,0238. Ω(∞) = 0,95×157 − 0,0238×12 = 148,9 rad/s (149,1 rad/s sans Cr).',
        },
      ],
    },
    {
      id: 'tp1-m5',
      titre: 'Le coût de la perturbation',
      but: 'Isoler l’effet de Cr sur la vitesse d’équilibre.',
      consignes: [
        'Lire la ligne « Perte due à Cr » des valeurs live (preset R = 29,6 inchangé), ou comparer avec le preset « Sans perturbation — Cr = 0 ».',
      ],
      lien: { label: '⚙️ Moteur CC ▸ Chaîne', href: '/systemes/mcc?tab=chaine' },
      rows: [
        {
          id: 'tp1-m5-r1',
          label: 'Chute de vitesse due à Cr = 12 N·m',
          unit: 'rad/s',
          hint: '|T₂(0)|·Cr.',
          expected: () => (90 * 12) / (1 + 1.55 * 1.35 * 90 + 29.6 * 1.35 * 90),
          tolAbs: 0.03,
          dec: 2,
          corrige: '|T₂(0)|·Cr = 0,0238×12 = 0,29 rad/s ≈ 0,2 % de la consigne : la boucle est raide face à la perturbation — la perte est visible dans la 3D (l’aiguille retombe légèrement sous le repère).',
        },
      ],
    },
    {
      id: 'tp1-m6',
      titre: 'La 3D : un écart qui ne s’annule pas',
      but: 'Voir physiquement l’écart statique de la classe 0.',
      consignes: [
        'Preset « R = 29,6 — ε = 5 % », ouvrir l’onglet 3D ▶, laisser la consigne à 157 rad/s puis Lancer.',
        'En régime établi, lire l’écart ε dans le HUD (consigne − sortie).',
      ],
      lien: { label: '⚙️ Moteur CC ▸ 3D ▶', href: '/systemes/mcc?tab=sim3d' },
      rows: [
        {
          id: 'tp1-m6-r1',
          label: 'Écart ε(∞) affiché par le HUD 3D',
          unit: 'rad/s',
          hint: 'La 3D simule la FTBF sans perturbation : ε(∞) = Ωc − T₁(0)·Ωc.',
          expected: () => 157 * (1 - (29.6 * W0mcc()) / (1 + 29.6 * W0mcc())),
          tolRel: 0.03,
          dec: 1,
          corrige: 'Ω(∞) = T₁(0)·157 = 149,1 rad/s, donc ε(∞) = 157 − 149,1 = 7,85 rad/s = 5 % de la consigne. L’aiguille s’arrête juste sous le repère : l’écart de la classe 0 ne s’annule JAMAIS seul — le TP3 l’annulera avec un intégrateur.',
        },
      ],
    },
    {
      id: 'tp1-m7',
      titre: 'Couper le tachymètre',
      but: 'Mesurer ce que la boucle interne apporte vraiment.',
      consignes: [
        'Charger le preset « ke = 0 — sans tachymètre » puis ouvrir l’onglet Temporel.',
        'Observer la constante de temps de la réponse (comparer avec le preset R = 29,6).',
      ],
      lien: { label: '⚙️ Moteur CC ▸ Temporel', href: '/systemes/mcc?tab=temporel' },
      qcm: {
        enonce: 'Sans tachymètre (ke = 0), la boucle interne devient W = Kc·F. Que constate-t-on ?',
        choices: [
          { label: 'La réponse devient ≈ 190× plus lente : W retrouve son pôle τ = 17 s', ok: true },
          { label: 'L’écart statique devient nul', ok: false },
          { label: 'La boucle devient instable', ok: false },
          { label: 'Rien ne change : ke ne sert à rien', ok: false },
        ],
        corrige: 'W = Kc·F = 121,5/(1+17p) : pôle −1/17 rad/s, τ = 17 s. Avec ke = 1,55, le pôle était −11,1 rad/s (τ′ = 0,09 s) : la tachymétrie accélère la boucle interne d’un facteur ≈ 190. L’écart statique, lui, se règle avec R (M3).',
      },
    },
  ],
};

/* ============================ TP 2 ============================ */

const tp2: TP = {
  id: 'tp2',
  numero: 2,
  titre: 'Le correcteur proportionnel P',
  sous: 'Rapidité contre stabilité — l’antenne parabolique du DS 2016',
  sysId: 'antenne',
  duree: '≈ 35 min',
  notions: 'Classe · D% et amortissement m · marges mφ/mG · critère du revers · tableau de Routh',
  objectifs: [
    'Vérifier la règle « plus de gain → plus rapide mais moins amorti » sur le système le plus fréquent des DS.',
    'Retrouver les trois valeurs attestées du DS 2016 : D% = 9 % à A = 312,5, A max = 12 166, mG = 6,1 dB à A = 6 000.',
    'Lire les marges dans le Bode et relier mG au gain critique de Routh.',
  ],
  source: 'DS avril 2016 P1 ≡ DS mars 2019 P1 ≡ 2022-23 P1 ≡ 2025-26 P1 (annales INSAT)',
  steps: [
    {
      id: 'tp2-m1',
      titre: 'La classe de la FTBO',
      but: 'Prévoir l’erreur statique avant tout calcul.',
      consignes: [
        'Ouvrir l’onglet Chaîne de l’antenne : repérer l’intégration T₃ = 1/p dans la chaîne directe (moteur → position).',
        'Ouvrir l’onglet Précision pour voir la ligne de la classe courante.',
      ],
      lien: { label: '📡 Antenne ▸ Précision', href: '/systemes/antenne?tab=precision' },
      qcm: {
        enonce: 'Quelle est la classe de la FTBO de l’antenne, et sa conséquence ?',
        choices: [
          { label: 'Classe 1 (T₃ = 1/p) : εp = 0 à l’échelon, mais εv = 1/Kv ≠ 0 à la rampe', ok: true },
          { label: 'Classe 0 : εp ≠ 0 à l’échelon', ok: false },
          { label: 'Classe 2 : εa = 0 à l’accélération', ok: false },
          { label: 'Classe 1 : εv = 0 à la rampe', ok: false },
        ],
        corrige: 'G = k·A·n·km/[p·D(p)] : l’intégration T₃ = 1/p donne la classe 1 — εp = 0 à l’échelon, mais l’erreur de traînage εv = 1/Kv = D(0)/(k·A·n·km) subsiste (on la relèvera au TP4).',
      },
    },
    {
      id: 'tp2-m2',
      titre: 'Le réglage « D% = 9 % » du DS 2016',
      but: 'Relier D% et m sur la FTBF (2ᵉ ordre pur quand La = 0).',
      consignes: [
        'Charger le preset « A = 312,5 · La = 0 — D% = 9 % » (le sujet néglige La : la FTBF devient un 2ᵉ ordre pur).',
        'Ouvrir l’onglet Temporel : lire D% (formule exacte du cours), puis en déduire m.',
      ],
      reglage: 'A = 312,5 · La = 0 (preset) — l’onglet Temporel applique D% = 100·e^(−πm/√(1−m²)).',
      lien: { label: '📡 Antenne ▸ Temporel', href: '/systemes/antenne?tab=temporel' },
      source: 'DS 2016 II-3a (confirmé par la copie 2019)',
      rows: [
        {
          id: 'tp2-m2-r1',
          label: 'Dépassement D% relevé',
          unit: '%',
          hint: 'Lire la ligne « Pseudo-périodique — D% = … » de l’onglet Temporel.',
          expected: () => dpctAffiche(Gant(312.5, 0).feedback()) ?? 0,
          tolRel: 0.03,
          dec: 1,
          corrige: 'D% = 9,0 % — la valeur demandée par le DS 2016 II-3a : D% = 9 % ⟹ m = 0,608 et ωn = 12,5 rad/s ⟹ A = 312,5 (confirmé par la copie 2019).',
        },
        {
          id: 'tp2-m2-r2',
          label: 'Amortissement m correspondant',
          hint: 'Résoudre D% = 100·e^(−πm/√(1−m²)) = 9 (abaque du cours : m ≈ 0,6).',
          expected: () => Gant(312.5, 0).feedback().canonical2()!.m,
          tolRel: 0.03,
          dec: 3,
          corrige: 'm = 0,608 : l’onglet affiche aussi ωn = 12,5 rad/s. Le DS partait de l’inverse : imposer D% = 9 % et la rapidité ⟹ déduire m, ωn puis A = 2ωn²/… = 312,5.',
        },
      ],
    },
    {
      id: 'tp2-m3',
      titre: 'Plus de gain, moins d’amortissement',
      but: 'Tracer mentalement la courbe D%(A) — le gain achète la rapidité au prix de l’amortissement.',
      consignes: [
        'Relever D% à A = 100 avec La = 0 (régler les sliders), puis à A = 3 000 avec La = 3 mH (preset « A = 3 000 — milieu stable »).',
        'Pour A = 100 : observer le régime affiché avant de répondre.',
      ],
      lien: { label: '📡 Antenne ▸ Temporel', href: '/systemes/antenne?tab=temporel' },
      rows: [
        {
          id: 'tp2-m3-r1',
          label: 'D% à A = 100 (La = 0)',
          unit: '%',
          hint: 'm = 0,0912/(2·√(0,003·A·0,006)) — quel régime ?',
          expected: () => dpctAffiche(Gant(100, 0).feedback()) ?? 0,
          tolAbs: 0.6,
          dec: 1,
          corrige: 'm = 1,07 > 1 : régime apériodique, D% = 0 — à faible gain l’antenne ne dépasse jamais (mais elle est lente).',
        },
        {
          id: 'tp2-m3-r2',
          label: 'D% à A = 3 000 (La = 3 mH)',
          unit: '%',
          hint: 'La FTBF est d’ordre 3 : lire la ligne « Dépassement numérique » de l’onglet Temporel.',
          expected: () => dpctAffiche(Gant(3000, 0.003).feedback()) ?? 0,
          tolRel: 0.05,
          dec: 1,
          corrige: 'D% ≈ 62 % : le gain a chassé l’amortissement (m ≈ 0,19 en boucle fermée). À A = 100 : m > 1, apériodique ; à A = 3 000 : oscillations énormes — le P ne peut pas tout.',
        },
      ],
    },
    {
      id: 'tp2-m4',
      titre: 'Les marges fondent',
      but: 'Lire mφ et mG dans le Bode et relier mG au gain critique.',
      consignes: [
        'Revenir aux paramètres par défaut (bouton ↺, A = 6 000, La = 3 mH).',
        'Ouvrir l’onglet Bode : relever la marge de phase et la marge de gain.',
      ],
      reglage: 'A = 6 000 · La = 3 mH (paramètres par défaut).',
      lien: { label: '📡 Antenne ▸ Bode', href: '/systemes/antenne?tab=bode' },
      rows: [
        {
          id: 'tp2-m4-r1',
          label: 'Marge de phase mφ',
          unit: '°',
          hint: 'mφ = 180° + φ(ω₀dB) — lire l’étiquette de marge sur le diagramme de phase.',
          expected: () => margesAffichees(Gant(6000, 0.003)).mPhiDeg ?? NaN,
          tolAbs: 0.5,
          dec: 1,
          corrige: 'mφ = 8,1° : le critère du revers est frôlé (le cours recommande mφ ≥ 45° et mG ≥ 6 dB). On est à la limite « tolérable ».',
        },
        {
          id: 'tp2-m4-r2',
          label: 'Marge de gain mG',
          unit: 'dB',
          hint: 'mG = −20·log|G(jω_π)| au croisement de −180°.',
          expected: () => margesAffichees(Gant(6000, 0.003)).mGDdB ?? NaN,
          tolRel: 0.08,
          dec: 1,
          corrige: 'mG = 6,1 dB = 20·log(12 166/6 000) : exactement la règle du cours K ≤ K_crit/2 — cohérent avec la limite de Routh de la manipulation suivante.',
        },
      ],
    },
    {
      id: 'tp2-m5',
      titre: 'La limite de Routh',
      but: 'Trouver le gain critique — la question II-2 du DS 2016.',
      consignes: [
        'Ouvrir l’onglet Routh : le slider A ★ pilote directement le tableau.',
        'Faire croître A jusqu’à la ligne rouge, ou lire la pastille « K critique ».',
      ],
      lien: { label: '📡 Antenne ▸ Routh', href: '/systemes/antenne?tab=routh' },
      source: 'DS 2016 II-2 : 0 < A < 12 166 (copie 2019)',
      rows: [
        {
          id: 'tp2-m5-r1',
          label: 'Limite de stabilité A max',
          unit: 'V/V',
          hint: 'Routh sur 1,5·10⁻⁵·p³ + 6·10⁻³·p² + 0,0912·p + 0,003·A.',
          expected: () => criticalK(antenne.build({ A: 6000, La: 0.003 }).Grouth, 1e9) ?? NaN,
          tolRel: 0.01,
          dec: 0,
          corrige: '0 < A < 12 166 : la ligne des s³ impose 6·10⁻³·0,0912 > 1,5·10⁻⁵·0,003·A ⟹ A < 12 166 — la copie 2019 confirme. (Le bouton « K ≈ K_crit » règle A sur la limite.)',
        },
      ],
    },
    {
      id: 'tp2-m6',
      titre: 'Au-delà : la divergence',
      but: 'VOIR l’instabilité annoncée par Routh.',
      consignes: [
        'Régler A = 13 000 (> A max) — l’avertissement « boucle INSTABLE » s’affiche.',
        'Ouvrir l’onglet 3D ▶ et lancer : observer l’antenne.',
      ],
      reglage: 'A = 13 000 (slider) · La = 3 mH.',
      lien: { label: '📡 Antenne ▸ 3D ▶', href: '/systemes/antenne?tab=sim3d' },
      qcm: {
        enonce: 'Que se passe-t-il à A = 13 000 ?',
        choices: [
          { label: 'Deux pôles passent à droite : oscillations divergentes, la maquette sature', ok: true },
          { label: 'La réponse converge plus vite qu’à A = 6 000', ok: false },
          { label: 'La sortie diverge en apériodique (sans oscillation)', ok: false },
          { label: 'Rien : le tableau de Routh se trompe', ok: false },
        ],
        corrige: 'A = 13 000 > 12 166 : Routh (M5) annonce l’instabilité — une paire de pôles complexes à partie réelle positive ⟹ oscillations croissantes. En TP réel le moteur sature ; ici la maquette 3D sature et la bannière « FTBF instable » s’affiche. Conclusion : le gain P est plafonné (≈ K_crit/2), il faut un correcteur plus malin (TP3-TP4).',
      },
    },
  ],
};

/* ============================ TP 3 ============================ */

const tp3: TP = {
  id: 'tp3',
  numero: 3,
  titre: 'L’intégration : I, PI et compensation',
  sous: 'Annoncer l’erreur de position, puis l’annuler — navire puis moteur CC',
  sysId: 'navire',
  duree: '≈ 35 min',
  notions: 'Classe 0/1 · erreur statique · action intégrale · compensation pôle-zéro (Ti = τ)',
  objectifs: [
    'Constater l’écart permanent de la classe 0 sur le pilote de cap (scénario : structure du cours).',
    'Vérifier que I annule εp mais ajoute −90° de phase (dépassement).',
    'Réaliser la compensation pôle-zéro du TD n°4 (Ti = τ du pôle dominant) sur le navire puis sur le MCC.',
  ],
  source: 'Navire : scénario (structure du Plan d’Études, valeurs plausibles) · MCC : Série 2 Ex3 + TD n°1 Ex1 · Compensation : TD n°4',
  scenario: true,
  steps: [
    {
      id: 'tp3-m1',
      titre: 'Le drame de la classe 0',
      but: 'Chiffrer l’erreur de cap permanente du pilote proportionnel.',
      consignes: [
        'Ouvrir le navire (paramètres par défaut Kr = 20, K = 0,05, τ = 10) et lire les valeurs live de l’onglet Chaîne.',
      ],
      lien: { label: '⚓ Navire ▸ Chaîne', href: '/systemes/navire?tab=chaine' },
      rows: [
        {
          id: 'tp3-m1-r1',
          label: 'Écart statique εp (échelon de cap)',
          unit: '%',
          hint: 'Kp = Kr·K et εp = 1/(1+Kp).',
          expected: () => (1 / (1 + 20 * 0.05)) * 100,
          tolRel: 0.02,
          dec: 0,
          corrige: 'Kp = Kr·K = 1 ⟹ εp = 1/(1+Kp) = 50 % : la moitié de l’ordre de cap reste en erreur. C’est LE cas d’école de la classe 0 (scénario : structure du cours, valeurs plausibles).',
        },
        {
          id: 'tp3-m1-r2',
          label: 'Erreur sur un changement de cap de 90°',
          unit: '°',
          hint: 'εp × 90°.',
          expected: () => 90 / (1 + 20 * 0.05),
          tolRel: 0.02,
          dec: 0,
          corrige: '90° × 50 % = 45° d’erreur permanente : inacceptable. Et pour 1° seulement il faudrait Kr·K = 89 (Kr = 1 780) avec une barre saturée à ±35° — la classe 0 oblige à un gain déraisonnable.',
        },
      ],
    },
    {
      id: 'tp3-m2',
      titre: 'Le remède du barreur',
      but: 'Choisir la bonne action corrective.',
      consignes: ['Avant de toucher aux sliders : quel action annule εp ?'],
      qcm: {
        enonce: 'Quel correcteur annule l’erreur statique de position ?',
        choices: [
          { label: 'L’intégration : un correcteur I ou PI (la classe passe 0 → 1)', ok: true },
          { label: 'Augmenter Kr jusqu’à Kr·K = 99', ok: false },
          { label: 'L’action dérivée D', ok: false },
          { label: 'Un correcteur PD', ok: false },
        ],
        corrige: 'εp = 1/(1+Kp) ne s’annule JAMAIS par le gain seul : seul un intégrateur (classe ≥ 1) donne εp = 0. C’est le geste du vrai barreur : il intègre l’écart de cap dans ses corrections.',
      },
    },
    {
      id: 'tp3-m3',
      titre: 'I seul : précision rachetée, phase perdue',
      but: 'Mesurer ce que l’intégration donne… et coûte.',
      consignes: [
        'Onglet Correcteur : structure « I », Ti = 10 s (Gr reste à 1).',
        'Revenir sur l’onglet Temporel : lire la valeur finale et le dépassement.',
      ],
      reglage: 'Correcteur I · Ti = 10 s (navire Kr = 20, K = 0,05, τ = 10).',
      lien: { label: '⚓ Navire ▸ Correcteur', href: '/systemes/navire?tab=correcteur' },
      rows: [
        {
          id: 'tp3-m3-r1',
          label: 'εp avec le correcteur I',
          unit: '%',
          hint: 'Lire la valeur finale s(∞) de l’indicielle : εp = 1 − s(∞).',
          expected: () => {
            const T = buildCorrecteur(corr('I', 1, 10))!.series(Gnav()).feedback();
            return Math.abs(1 - T.dcGain) * 100;
          },
          tolAbs: 0.5,
          dec: 1,
          corrige: 'La FTBO passe en classe 1 : s(∞) = 1,000 donc εp = 0 — le problème de M1 est réglé.',
        },
        {
          id: 'tp3-m3-r2',
          label: 'Dépassement D% avec I seul',
          unit: '%',
          hint: 'La FTBF devient 1/(1+10p+100p²) : 2ᵉ ordre, lire D%.',
          expected: () => dpctAffiche(buildCorrecteur(corr('I', 1, 10))!.series(Gnav()).feedback()) ?? 0,
          tolRel: 0.08,
          dec: 1,
          corrige: 'D% = 16,3 % : l’intégrateur ajoute −90° de phase, la FTBF tombe à m = 0,5 (D% = 100·e^(−π·0,5/√0,75)). Précision rachetée, amortissement perdu : il faut mieux.',
        },
      ],
    },
    {
      id: 'tp3-m4',
      titre: 'PI et compensation Ti = τ',
      but: 'La méthode du TD n°4 : compenser le pôle dominant.',
      consignes: [
        'Onglet Correcteur : structure « PI », Gr = 1, Ti = 10 s — le hint du slider rappelle « compensation : Ti = τ = 10 s » (pôle dominant du navire).',
        'Observer l’onglet Temporel : la FTBF redevient un 1ᵉʳ ordre.',
      ],
      reglage: 'Correcteur PI · Gr = 1 · Ti = 10 s (= τ du navire).',
      lien: { label: '⚓ Navire ▸ Correcteur', href: '/systemes/navire?tab=correcteur' },
      source: 'Compensation pôle-zéro — TD n°4',
      rows: [
        {
          id: 'tp3-m4-r1',
          label: 'D% avec le PI compensé (Ti = τ)',
          unit: '%',
          hint: 'C(p)·G(p) : le (1+τp) du numérateur compense le (1+τp) du dénominateur.',
          expected: () => dpctAffiche(buildCorrecteur(corr('PI', 1, 10))!.series(Gnav()).feedback()) ?? 0,
          tolAbs: 0.6,
          dec: 1,
          corrige: 'C·G = KrK·(1+10p)/(10p·(1+10p)) = KrK/(10p) : le pôle est compensé, la FTBF est un 1ᵉʳ ordre ⟹ D% = 0 ET εp = 0. C’est la compensation pôle-zéro du TD n°4.',
        },
        {
          id: 'tp3-m4-r2',
          label: 'Constante de temps τ_BF (instant du 63 %)',
          unit: 's',
          hint: 'FTBF = 1/(1+τ_BF·p) : lire t quand s(t) atteint 0,63 (curseur de lecture de la courbe).',
          expected: () => buildCorrecteur(corr('PI', 1, 10))!.series(Gnav()).feedback().canonical1()?.tau ?? 10,
          tolRel: 0.04,
          dec: 1,
          corrige: 'FTBF = 1/(1+10p) : τ_BF = τ/(KrK) = 10 s — s(0,63·τ_BF)… la courbe passe à 63 % à t = 10 s. Gain de la compensation : plus d’oscillation du tout.',
        },
      ],
    },
    {
      id: 'tp3-m5',
      titre: 'Sur un système attesté : le MCC',
      but: 'Rejouer la compensation sur le moteur CC de la Série 2.',
      consignes: [
        'Ouvrir le moteur CC et charger le preset « R = 29,6 — ε = 5 % ».',
        'Onglet Correcteur : structure PI, Gr = 1, Ti = 0,09 s (τ du pôle dominant, indiqué par le hint du slider).',
        'Lire l’écart avant (onglet Chaîne) et après (valeur finale du Temporel).',
      ],
      reglage: 'MCC (R = 29,6) + correcteur PI · Gr = 1 · Ti = 0,09 s.',
      lien: { label: '⚙️ Moteur CC ▸ Correcteur', href: '/systemes/mcc?tab=correcteur' },
      source: 'Série 2 Ex3 + TD n°1 Ex1 (l’intégration complète le gain)',
      rows: [
        {
          id: 'tp3-m5-r1',
          label: 'εp avant correcteur (R = 29,6)',
          unit: '%',
          hint: 'εp = 1/(1+R·W₀).',
          expected: () => (1 / (1 + 29.6 * W0mcc())) * 100,
          tolRel: 0.04,
          dec: 1,
          corrige: 'εp = 5,0 % — la performance demandée par le TD (TP1-M3). Le gain seul plafonne ici : pour εp = 1 % il faudrait R ≈ 156.',
        },
        {
          id: 'tp3-m5-r2',
          label: 'εp après le PI (Ti = 0,09 s)',
          unit: '%',
          hint: 'Classe 0 → 1 : lire s(∞) dans l’onglet Temporel.',
          expected: () => {
            const T = buildCorrecteur(corr('PI', 1, 0.09))!.series(Gmcc(29.6)).feedback();
            return Math.abs(1 - T.dcGain) * 100;
          },
          tolAbs: 0.5,
          dec: 1,
          corrige: 's(∞) = 1,000 ⟹ εp = 0 : la vitesse rejoint EXACTEMENT la consigne (le TD n°1 Ex1 faisait la même leçon). Dans la 3D, l’aiguille finit collée au repère.',
        },
      ],
    },
    {
      id: 'tp3-m6',
      titre: 'Le prix de l’intégration',
      but: 'Comprendre pourquoi I ne se met jamais seul.',
      consignes: ['Rappel de cours : chaque intégrateur retire 90° de phase.'],
      qcm: {
        enonce: 'Sur l’antenne (déjà de classe 1), que fait un PI compensé (Ti = τ dominant) ?',
        choices: [
          { label: 'La classe passe à 2 (εv = 0) mais la boucle devient instable — il manquera la dérivée', ok: true },
          { label: 'Rien : l’antenne est déjà de classe 1', ok: false },
          { label: 'Stable avec D% = 0, comme sur le navire', ok: false },
          { label: 'La classe redescend à 0', ok: false },
        ],
        corrige: 'Le PI ajoute un 2ᵉ intégrateur : classe 2, εv = 0… mais −90° de phase en plus : sur l’antenne la paire de pôles passe à droite (à vérifier au TP4-M3). C’est exactement pourquoi le PID existe : I pour la précision, D pour la phase.',
      },
    },
  ],
};

/* ============================ TP 4 ============================ */

/** Le plus petit Td (pas du slider 0,005 s) qui stabilise la boucle PID
 *  de l'antenne à A = 3 000, Ti = 0,063 s. Calculé par le moteur. */
function tdMinStable(): number {
  const G = Gant(3000, 0.003);
  for (let td = 0.005; td <= 5.0001; td += 0.005) {
    const T = buildCorrecteur(corr('PID', 1, 0.063, td))!.series(G).feedback();
    if (Math.max(...T.poles.map((p) => p.re)) < -1e-9) return Math.round(td * 1000) / 1000;
  }
  return NaN;
}

const tp4: TP = {
  id: 'tp4',
  numero: 4,
  titre: 'PID : le réglage complet',
  sous: 'Diagnostic, intégration, dérivée — le cahier des charges en entier (antenne)',
  sysId: 'antenne',
  duree: '≈ 40 min',
  notions: 'Erreur de traînage · classe 2 · marge de phase · action dérivée · structures PID',
  objectifs: [
    'Établir le diagnostic complet du système sans correcteur (D%, mφ, εv).',
    'Prouver que le PI compensé rend la classe 2 mais détruit la stabilité.',
    'Retrouver la dérivée qui sauve la boucle, puis régler le PID final (avant/après).',
  ],
  source: 'Chaîne : DS 2016 P1 (attestée) · réglage PID : manipulation guidée par le moteur',
  steps: [
    {
      id: 'tp4-m1',
      titre: 'Diagnostic sans correcteur',
      but: 'Mesurer les trois symptômes avant de prescrire le correcteur.',
      consignes: [
        'Charger le preset « A = 3 000 — milieu stable » (La = 3 mH).',
        'Onglet Temporel : relever le dépassement numérique.',
        'Onglet Bode : relever la marge de phase.',
        'Onglet Temporel, signal Rampe : lire l’écart de traînage théorique εv = 1/Kv.',
      ],
      reglage: 'A = 3 000 · La = 3 mH (preset « milieu stable »), sans correcteur.',
      lien: { label: '📡 Antenne ▸ Temporel', href: '/systemes/antenne?tab=temporel' },
      rows: [
        {
          id: 'tp4-m1-r1',
          label: 'Dépassement D%',
          unit: '%',
          hint: 'Ligne « Dépassement numérique » de l’onglet Temporel.',
          expected: () => dpctAffiche(Gant(3000, 0.003).feedback()) ?? 0,
          tolRel: 0.05,
          dec: 1,
          corrige: 'D% ≈ 62 % : le symptôme « trop d’oscillations » — m ≈ 0,19 en boucle fermée.',
        },
        {
          id: 'tp4-m1-r2',
          label: 'Marge de phase mφ',
          unit: '°',
          hint: 'Étiquette de marge sur le diagramme de phase (onglet Bode).',
          expected: () => margesAffichees(Gant(3000, 0.003)).mPhiDeg ?? NaN,
          tolRel: 0.1,
          dec: 1,
          corrige: 'mφ = 17° : maigre — le cours demande 45°. Le correcteur devra en AJOUTER.',
        },
        {
          id: 'tp4-m1-r3',
          label: 'Erreur de traînage εv (rampe de pente 1)',
          unit: 'rad',
          hint: 'εv = 1/Kv = D(0)/(k·A·n·km) = 0,0912/9.',
          expected: () => 0.0912 / 9,
          tolRel: 0.05,
          dec: 4,
          corrige: 'εv = 1/Kv = 0,0912/9 = 0,0101 rad. Pour la rampe 0,3 rad/s du DS 2016 II-3b : ε = 0,3×0,0101 = 3,0 mrad — même en classe 1, l’erreur de traînage subsiste.',
        },
      ],
    },
    {
      id: 'tp4-m2',
      titre: 'Le cahier des charges',
      but: 'Prescrire le bon correcteur avant de régler.',
      consignes: ['Cahier des charges : εv = 0 (poursuite parfaite d’une rampe) ET boucle stable avec du dépassement raisonnable.'],
      qcm: {
        enonce: 'Quel correcteur répond au cahier des charges ?',
        choices: [
          { label: 'Un PID : l’action I monte la classe (εv = 0), l’action D rend la phase perdue', ok: true },
          { label: 'Un P plus grand : εv = 1/(Kv) diminue et s’annule à l’infini', ok: false },
          { label: 'Un PI seul : la classe 2 suffit toujours', ok: false },
          { label: 'Un PD : la dérivée annule εv', ok: false },
        ],
        corrige: 'εv = 0 exige la classe 2, donc un intégrateur DE PLUS (l’antenne est déjà classe 1) : c’est l’action I. Mais −90° de phase en plus détruisent la marge (M3) : il faut l’action D (+90° possibles) pour la reconstruire. P + I + D.',
      },
    },
    {
      id: 'tp4-m3',
      titre: 'PI d’abord : la précision, puis la chute',
      but: 'Constater expérimentalement la promesse du TP3-M6.',
      consignes: [
        'Onglet Correcteur : structure PI, Gr = 1, Ti = 0,063 s (τ du pôle dominant — hint du slider).',
        'Vérifier la classe dans le panneau FTBO (classe 1 → 2), puis ouvrir l’onglet Temporel.',
      ],
      reglage: 'A = 3 000 (La = 3 mH) + correcteur PI · Gr = 1 · Ti = 0,063 s.',
      lien: { label: '📡 Antenne ▸ Correcteur', href: '/systemes/antenne?tab=correcteur' },
      qcm: {
        enonce: 'Avec le PI compensé (Ti = 0,063 s), la boucle devient :',
        choices: [
          { label: 'De classe 2 (εv = 0) mais INSTABLE — la bannière s’affiche, la réponse diverge', ok: true },
          { label: 'De classe 2 et stable : le problème est réglé', ok: false },
          { label: 'Toujours de classe 1 : le PI ne change pas la classe', ok: false },
          { label: 'Instable avec εv ≠ 0 : tout est perdu', ok: false },
        ],
        corrige: 'Classe 1 → 2 : εv = 0, le cahier des charges de M2 est à moitié rempli… mais les pôles passent à droite (Routh : b₁·a₁ < a₃·a₀) : l’oscillation divergente remplit l’écran. L’intégration seule ne suffit pas.',
      },
    },
    {
      id: 'tp4-m4',
      titre: 'La dérivée au secours',
      but: 'Trouver la dose minimale d’action D qui stabilise.',
      consignes: [
        'Rester sur A = 3 000. Onglet Correcteur : structure PID (mixte), Gr = 1, Ti = 0,063 s.',
        'Par pas de 0,005 s (le pas du slider Td), chercher le PLUS PETIT Td pour lequel la bannière d’instabilité disparaît (onglet Temporel).',
      ],
      reglage: 'A = 3 000 + PID mixte · Gr = 1 · Ti = 0,063 s · Td = ?',
      lien: { label: '📡 Antenne ▸ Correcteur', href: '/systemes/antenne?tab=correcteur' },
      rows: [
        {
          id: 'tp4-m4-r1',
          label: 'Plus petit Td qui stabilise (pas 0,005 s)',
          unit: 's',
          hint: 'Commencer à Td = 0 (= PI, instable) puis monter par 0,005 s.',
          expected: tdMinStable,
          tolAbs: 0.002,
          dec: 3,
          corrige: 'Td = 0,005 s suffit à peine : la paire instable est tout juste repoussée à gauche (Re = −1,4 rad/s) et D% = 89 % ! La dérivée remonte la phase (jusqu’à +90°) : le zéro du PID rachète la marge perdue par l’intégrateur — mais il en faut une dose suffisante.',
        },
      ],
    },
    {
      id: 'tp4-m5',
      titre: 'Compte-rendu avant / après',
      but: 'Régler le PID confortable et remplir le tableau de performance.',
      consignes: [
        'Toujours en PID mixte (Gr = 1, Ti = 0,063 s) : régler Td = 0,05 s puis relever D%.',
        'Régler ensuite Td = 0,1 s et relever D% (comparaison).',
        'Passer l’onglet Temporel en signal Rampe : lire l’écart final.',
      ],
      reglage: 'A = 3 000 + PID mixte · Gr = 1 · Ti = 0,063 s · Td = 0,05 puis 0,1 s.',
      lien: { label: '📡 Antenne ▸ Temporel', href: '/systemes/antenne?tab=temporel' },
      rows: [
        {
          id: 'tp4-m5-r1',
          label: 'D% avec Td = 0,05 s',
          unit: '%',
          hint: 'Ligne « Dépassement numérique ».',
          expected: () => dpctAffiche(buildCorrecteur(corr('PID', 1, 0.063, 0.05))!.series(Gant(3000, 0.003)).feedback()) ?? 0,
          tolRel: 0.1,
          dec: 1,
          corrige: 'D% ≈ 13 % : à comparer aux 89 % de Td = 0,005 et aux 62 % sans correcteur — la dérivée amortit réellement.',
        },
        {
          id: 'tp4-m5-r2',
          label: 'D% avec Td = 0,1 s',
          unit: '%',
          hint: 'Même relevé, Td = 0,1 s.',
          expected: () => dpctAffiche(buildCorrecteur(corr('PID', 1, 0.063, 0.1))!.series(Gant(3000, 0.003)).feedback()) ?? 0,
          tolRel: 0.12,
          dec: 1,
          corrige: 'D% ≈ 5,4 % : l’optimum est vers Td = 0,1 s. Attention : à Td = 0,2 s le D% REMONTE (≈ 8 %) — trop de dérivée amplifie les transitoires et les bruits de mesure.',
        },
        {
          id: 'tp4-m5-r3',
          label: 'Écart de traînage εv avec le PID',
          unit: 'rad',
          hint: 'Signal Rampe : l’écart final (théorique affiché par l’onglet).',
          expected: () => 0,
          tolAbs: 0.002,
          dec: 4,
          corrige: 'εv = 0 : la boucle est de classe 2 (l’intégrateur du PID) ET stable (la dérivée). Le cahier des charges du M2 est rempli en entier : εv = 0, D% ≈ 5 %, mφ reconstruite.',
        },
      ],
    },
    {
      id: 'tp4-m6',
      titre: 'Bilan : le rôle de chaque action',
      but: 'Fixer la panoplie « symptôme → remède » du cours.',
      consignes: ['Dernière question de synthèse.'],
      qcm: {
        enonce: 'Le trio correct est :',
        choices: [
          { label: 'P : réduit εp et accélère · I : monte la classe (ε → 0) mais retire 90° de phase · D : ajoute de la phase et amortit', ok: true },
          { label: 'P : annule εp · I : accélère · D : monte la classe', ok: false },
          { label: 'P : amortit · I : annule εv en classe 0 · D : réduit εp', ok: false },
          { label: 'Les trois actions sont interchangeables', ok: false },
        ],
        corrige: 'P réduit l’écart (1/(1+K)) et accélère mais plafonne à K_crit/2 (TP2) ; I monte la classe et annule l’erreur statique mais coûte −90° (TP3) ; D remonte la phase et amortit (TP4-M4/M5). Bonus structure : le PID « série » écrit C = Gr(1+1/Ti·p)(1+Td·p) avec le coefficient d’interaction α = (Ti+Td)/Ti (polycopié).',
      },
    },
  ],
};

/* ============================ Registre ============================ */

export const TPS: TP[] = [tp1, tp2, tp3, tp4];

export function getTP(id: string): TP | undefined {
  return TPS.find((t) => t.id === id);
}

/* ==================== Introspection (tests) ==================== */

/** Toutes les lignes de relevés, à plat (pour les tests de non-régression). */
export function allRows(): { tp: string; step: string; row: TPRow }[] {
  const out: { tp: string; step: string; row: TPRow }[] = [];
  for (const tp of TPS)
    for (const st of tp.steps)
      for (const r of st.rows ?? []) out.push({ tp: tp.id, step: st.id, row: r });
  return out;
}

/** Tous les QCM, à plat. */
export function allQcms(): { tp: string; step: string; qcm: NonNullable<TPStep['qcm']> }[] {
  const out: { tp: string; step: string; qcm: NonNullable<TPStep['qcm']> }[] = [];
  for (const tp of TPS)
    for (const st of tp.steps) if (st.qcm) out.push({ tp: tp.id, step: st.id, qcm: st.qcm });
  return out;
}
