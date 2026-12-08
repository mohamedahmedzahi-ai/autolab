# ROADMAP — Alignement AutoLab sur les examens finaux (2009-2026)

> Source : analyse des 14 sujets distincts / 16 événements d'examens INSAT IIA2
> (Pr. Chatti), documents `Automatique_Continue_Exam_Analysis_2009-2026.pdf` et
> `Automatique_Continue_Exam_Parameters.xlsx` (banque de 79 paramètres).
> Créé le 2026-12-09 — mise à jour après chaque phase.

## 0. Ce que les annales imposent (constats clés)

- **14 archétypes recyclés = 100 % des questions** ; 7 « recettes » couvrent toute la banque.
- **2026 = capsuleuse (16 pts, modélisation MCC + Bode + boucle de position) + identification Bode (4 pts)**.
- 2023/2024 : bascule vers les problèmes industriels (radar, antenne) — 100 % des sujets.
- Jamais demandé : synthèse PID complète, retard de phase, lieu des racines, représentation d'état, échantillonné.
- L'étude complète doit couvrir : **Bode, marges, Routh, précision, 2ᵉ ordre, identification, avance de phase**.

### Matrice couverture recettes → AutoLab (audit 2026-12-09)

| # | Recette (annales) | État AutoLab avant phase 1 | Verdict |
|---|---|---|---|
| 1 | Modélisation MCC → G(p), normalisation 2ᵉ ordre | 8 systèmes + étude section I ; capsuleuse/radar/antenne | ✅ |
| 2 | Bode asymptotique à échelles imposées | étude section V (exact + asymptotes + cassures marquées) | ✅ |
| 3 | Extraction/réglage des marges (K pour mφ = 45°, MG = 10 dB) | marges affichées, mais **pas de K résolu à rebours** | ⚠️ Phase 2 |
| 4 | Routh rapide (0 < K < ab, ligne nulle, pôle imposé) | routh.ts + K critique (bissection) + pièges | ✅ |
| 5 | Identification Bode (pentes → facteurs, cassures → τ) | **absent** (sens direct uniquement) | ❌ Phase 3 |
| 6 | Précision (classe, εp/εv, boucle auxiliaire λ, tachy β) | errors.ts + étude III + soufflerie λ + radar β | ✅ |
| 7 | Correcteurs & boucles internes (avance aT = 1/2, tachy) | 8 structures + avant/après ; **synthèse guidée absente** | ⚠️ Phase 2 |

## PHASE 1 — Alignement des données d'annales ✅ FAITE (2026-12-09)

1. **Correction capsuleuse** (le bug des annales) : `f = 3,15·10⁻³` (copie 2024) →
   `f = 3,15·10⁻⁵` (copie 2020/2026B). Le moteur reproduit désormais **exactement le
   corrigé officiel** : gain 100, ωn ≈ 1 690 rad/s, ζ ≈ 2,96, ωc ≈ 286 rad/s,
   mφ ≈ 44°, Kv ≈ 400. Note de preset documentant les variantes d'exposant entre copies.
2. **8 presets « Annales » dans le Studio** : Marges 1/[p(1+0,1p)(1+0,05p)] (K crit = 30,
   K(mφ 45°) = 6,7, K(MG 10 dB) = 9,5) ; Avance K/[p(p+2)] (Kv = K/2, ω₀ = 4,25) ;
   3ᵉ ordre K/[p(p²+2p+2)] (k crit = ab = 4, MG 12 dB ⟹ k = ab/4 = 1) ;
   Stabilisation (1+p)/[p(p−1)(p+3)] (pôle instable τ = −1, Routh ⟹ k > 6) ;
   Nyquist k/[p(1+20p)²] ; Identification 10(1+4p)/[p(1+5p)(1+p)²] (la cible 2026) ;
   Régul. vitesse 10K/[(1+0,001p)(1+0,02p)] (K(m = 0,7) = 1,025) ; Nacelle ωn = 60, m = 0,6.
3. **Saisie directe au clavier** dans le Studio (input numérique à côté de chaque glissière)
   — indispensable pour τ = 20 s, ω₀ = 60, τ = −1, gain négatif.
4. **`scripts/repro-annales.ts`** (28 vérifications, ajouté à `npm test`) : chaque valeur
   clé du corrigé est vérifiée par le moteur. Suite totale : **343 PASS / 0 FAIL**.

## PHASE 2 — Outils d'examen : résoudre K à rebours + synthèse guidée de l'avance

*Recettes 3 et 7. Questions-types : « déterminer K pour mφ = 45° », « MG = 10 dB »,
« D% ≤ 9 % », « compenser le pôle à 1/2 et calculer a, T ».*

- **2a. Solveur K-cahier des charges** (moteur, ~1 h)
  - `src/lib/engine/freq.ts` : `export function solveKFor(G: TF, target: 'mphi' | 'mg' | 'd', goal: number): number | null`
    (réutiliser la bissection géométrique validée dans `repro-annales.ts` — la fonction `solveK` du script est le prototype).
  - UI : encart « Synthèse du gain » dans l'onglet Correcteur + ligne dans l'étude section V :
    « K(mφ = 45°) = …, K(MG = 10 dB) = … » avec K cible appliqué en un clic.
  - Critère d'acceptation : sur les presets Marges et 3ᵉ ordre, K(mφ 45°) = 6,7 et K(MG 12 dB) = 1 s'affichent.
- **2b. Synthèse guidée de l'avance de phase** (UI, ~2 h)
  - Panneau « Recette du DS » quand structure = avance : (1) K depuis εv (Kv = K/2 ≥ 20) ;
    (2) choix du pôle à compenser (aT = 1/2 ⟹ suggestion auto) ; (3) a depuis m cible
    (a = (1+sin φmax)/(1−sin φmax)) ; (4) T = aT/a ; (5) vérif mφ avant/après.
  - Données de démonstration : l'exercice 2010/2016/2019 complet (a = 10, T = 0,05, ω₀ = 4,25).

## PHASE 3 — Atelier « Identification Bode » (le 4 pts de 2026)

*Recette 5 : pentes → facteurs, cassures → constantes de temps, ancrage BF → gain.
Apparu en 2016/2017/2018/2019/2026 ; la moitié de la partie B du DS 2026.*

- **Nouvelle page `/identification`** (~4 h) :
  - Moteur : tirer une FTBO dans la banque (les 14 archétypes + variations aléatoires de K/τ),
    tracer **uniquement le Bode asymptotique** (gain + phase) — la FTBO reste cachée.
  - L'étudiant saisit : gain K, nombre d'intégrateurs, puis chaque cassure {ω, pôle/zéro, multiplicité}.
  - Validation tolérance ±0,05 déc ; révélation : courbe exacte vs réponse + FTBO littérale + score/série.
  - Mode « DS 2026 » : la cible exacte 10(1+4p)/[p(1+5p)(1+p)²] (cassures 1/5, 1/4, 1 ;
    pentes −1, −2, −1, −3 ; paliers −π/2, −π, −3π/2).
  - Critère d'acceptation : reproduire en aveugle la cible 2026 en < 3 minutes ; ajout à `npm test`
    du générateur aléatoire (graine fixe) + du comparateur de réponses.

## PHASE 4 — Mode Annales & fiche « à mémoriser »

- **Page `/annales`** (~5 h) : les 16 événements 2009-2026 (sujet, barème, archétypes),
  plan de bataille 90 min du DS 2026 (70 min capsuleuse / 15 min identification / 5 min vérification),
  chaque question reliée au preset/prêt à charger + corrigé masqué (« Voir le corrigé »).
- **Fiche intégrée** (page ou panneau) : kit du 2ᵉ ordre (D%, tr5%, ωr, Q), les 4 résultats
  canoniques (Kv = K/2 ⟹ K ≥ 20 ; 0 < K < 30 ; k > 6 ; α = 658 V/rad, j = 0,02, εT = 0,04),
  les 2 identités de modélisation (j = jm + Ja/r² ; Je = Jm + n²Jc).
- Les textes des sujets proviennent de la transcription 146 pages (`transcript_full.md`) —
  citer page + année pour chaque question.

## Suivi

| Phase | État | Tests | Date |
|---|---|---|---|
| 1 — Données d'annales | ✅ terminée | 343 PASS / 0 FAIL (dont 28 annales) | 2026-12-09 |
| 2 — Solveur K + avance guidée | ⬜ à faire | — | — |
| 3 — Atelier identification Bode | ⬜ à faire | — | — |
| 4 — Mode annales + fiche | ⬜ à faire | — | — |
