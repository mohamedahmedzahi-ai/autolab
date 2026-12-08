'use client';

/**
 * AutoLab — Mode Annales (Phase 4) : les 16 événements d'examen 2009-2026,
 * plan de bataille du DS 2026 (90 min) et fiche « à mémoriser ».
 * Chaque question cite ses pages du recueil, propose le preset/prêt à charger
 * (Studio, système, atelier) et un corrigé masqué « Voir le corrigé ».
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  EVENEMENTS,
  PLAN_DS2026,
  FICHE_KIT_2ND_ORDRE,
  RESULTATS_CANONIQUES,
  IDENTITES_MODELISATION,
  PIEGES_ANNALES,
  SUJETS,
  STATS_ANNALES,
} from '@/lib/annales';
import type { EvenementAnnales, QuestionAnnales } from '@/lib/annales';

const ACCENT = '#38bdf8';
const AMBER = '#fbbf24';
const VIOLET = '#a78bfa';
const GREEN = '#34d399';

function hrefPreset(q: QuestionAnnales): string {
  return q.presetTab ? `/studio?preset=${q.presetId}&tab=${q.presetTab}` : `/studio?preset=${q.presetId}`;
}

function QuestionRow({ q }: { q: QuestionAnnales }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ borderLeft: '2px solid rgba(56,189,248,0.35)', padding: '8px 0 8px 12px', margin: '6px 0' }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'baseline' }}>
        <strong style={{ fontSize: 13.5, color: ACCENT }}>{q.label}</strong>
        <span style={{ fontSize: 13.5 }}>{q.titre}</span>
      </div>
      <div className="muted" style={{ fontSize: 12, margin: '4px 0 6px', fontFamily: 'var(--font-mono, monospace)' }}>
        Recueil {q.pages}
        {q.sujets.map((s) => (
          <span key={s} className="pill" style={{ marginLeft: 6, fontSize: 11 }}>{s}</span>
        ))}
      </div>
      <div className="preset-row" style={{ marginTop: 0 }}>
        <button className={`btn small ${open ? '' : 'ghost'}`} onClick={() => setOpen(!open)}>
          {open ? 'Masquer le corrigé' : 'Voir le corrigé'}
        </button>
        {q.presetId && (
          <Link className="btn small ghost" style={{ borderColor: 'rgba(167,139,250,0.55)' }} href={hrefPreset(q)}>
            Charger dans le Studio →
          </Link>
        )}
        {q.href && (
          <Link className="btn small ghost" style={{ borderColor: 'rgba(52,211,153,0.5)' }} href={q.href}>
            {q.hrefLabel ?? 'Ouvrir'} →
          </Link>
        )}
      </div>
      {open && (
        <ul style={{ margin: '8px 0 2px', paddingLeft: 18, fontSize: 13 }}>
          {q.corrige.map((c, i) => (
            <li key={i} style={{ marginBottom: 4 }}>{c}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function EventCard({
  ev,
  open,
  onToggle,
}: {
  ev: EvenementAnnales;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="card" style={{ marginTop: 14 }} id={`event-${ev.id}`}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, alignItems: 'center', cursor: 'pointer' }} onClick={onToggle}>
        <span
          className="num-badge"
          style={ev.phare ? { background: 'rgba(251,191,36,0.25)', borderColor: AMBER } : undefined}
        >
          {ev.annee}
        </span>
        <div style={{ flex: 1, minWidth: 220 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'baseline' }}>
            <strong style={{ fontSize: 15 }}>{ev.date}</strong>
            <span className="pill">{ev.session === 'contrôle' ? 'session de contrôle' : 'session principale'}</span>
            <span className="pill">{ev.semestre}</span>
            {ev.docs === 'AUTORISÉS (seul cas du recueil)' && (
              <span className="pill" style={{ color: GREEN, borderColor: GREEN }}>documents autorisés</span>
            )}
          </div>
          <div className="muted" style={{ fontSize: 12, marginTop: 2, fontFamily: 'var(--font-mono, monospace)' }}>
            Barème {ev.bareme} · recueil {ev.pagesRecueil} · documents {ev.docs}
            {ev.duplique && <span style={{ color: AMBER }}> · {ev.duplique}</span>}
          </div>
        </div>
        <button className="btn small ghost">{open ? 'Replier' : `Ouvrir (${ev.questions.length} questions)`}</button>
      </div>
      {open && (
        <>
          <p className="muted" style={{ fontSize: 13, margin: '10px 0 4px' }}>{ev.resume}</p>
          {ev.questions.map((q) => (
            <QuestionRow key={q.label + q.titre} q={q} />
          ))}
        </>
      )}
    </div>
  );
}

function Fiche() {
  return (
    <div className="grid cols-3" style={{ marginTop: 14 }}>
      <div className="card">
        <h3>Kit du 2ᵉ ordre — à écrire tel quel</h3>
        <p className="muted" style={{ fontSize: 12.5, margin: '4px 0 10px' }}>
          H(p) = K/(1 + 2mp/ω₀ + p²/ω₀²), régime pseudo-périodique (m &lt; 1).
        </p>
        {FICHE_KIT_2ND_ORDRE.map((f) => (
          <div key={f.nom} style={{ margin: '8px 0' }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{f.nom}</div>
            <div className="formula" style={{ marginTop: 2, fontSize: 13 }}>{f.formule}</div>
            {f.reperes && <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{f.reperes}</div>}
          </div>
        ))}
      </div>
      <div className="card">
        <h3>Les 4 résultats canoniques des annales</h3>
        <p className="muted" style={{ fontSize: 12.5, margin: '4px 0 10px' }}>
          Les valeurs qui reviennent à l&rsquo;identique d&rsquo;une copie à l&rsquo;autre — les connaître fait gagner des minutes.
        </p>
        {RESULTATS_CANONIQUES.map((f) => (
          <div key={f.nom} style={{ margin: '10px 0' }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>{f.nom}</div>
            <div className="formula" style={{ marginTop: 2, fontSize: 13 }}>{f.formule}</div>
            {f.reperes && <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{f.reperes}</div>}
          </div>
        ))}
      </div>
      <div>
        <div className="card">
          <h3>Les 2 identités de modélisation</h3>
          {IDENTITES_MODELISATION.map((f) => (
            <div key={f.nom} style={{ margin: '10px 0' }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{f.nom}</div>
              <div className="formula" style={{ marginTop: 2, fontSize: 14 }}>{f.formule}</div>
              {f.reperes && <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{f.reperes}</div>}
            </div>
          ))}
        </div>
        <div className="card" style={{ marginTop: 14 }}>
          <h3>Les pièges du recueil</h3>
          <ul style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            {PIEGES_ANNALES.map((p, i) => (
              <li key={i} className="muted" style={{ fontSize: 12.5, marginBottom: 6 }}>{p}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function AnnalesPage() {
  const [openIds, setOpenIds] = useState<Set<string>>(new Set(['2026']));
  const [sujet, setSujet] = useState<string>('Tous');
  const [recherche, setRecherche] = useState('');
  const [ficheOpen, setFicheOpen] = useState(true);

  const events = useMemo(() => {
    const q = recherche.trim().toLowerCase();
    return EVENEMENTS.filter((ev) => {
      const matchSujet =
        sujet === 'Tous' || ev.questions.some((x) => x.sujets.includes(sujet));
      const matchTxt =
        !q ||
        ev.annee.toLowerCase().includes(q) ||
        ev.resume.toLowerCase().includes(q) ||
        ev.questions.some((x) => (x.titre + x.label).toLowerCase().includes(q));
      return matchSujet && matchTxt;
    });
  }, [sujet, recherche]);

  const toggle = (id: string) =>
    setOpenIds((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const sujetsDisponibles = useMemo(() => {
    const used = new Set<string>();
    for (const ev of EVENEMENTS) for (const q of ev.questions) for (const s of q.sujets) used.add(s);
    return (SUJETS as readonly string[]).filter((s) => used.has(s));
  }, []);

  return (
    <main className="container">
      <div style={{ paddingTop: 28 }}>
        <h1 style={{ fontSize: 26, margin: 0 }}>Annales 2009-2026 — mode examen</h1>
        <p className="muted" style={{ margin: '6px 0 12px' }}>
          Les {STATS_ANNALES.evenements} événements d&rsquo;examen du recueil (Pr. Chatti, INSAT IIA2) : {STATS_ANNALES.archetypes} archétypes
          recyclés couvrent 100 % des questions. Chaque question cite ses pages, charge son preset et garde son corrigé
          masqué — comme au DS, on cherche d&rsquo;abord soi-même.
        </p>
        <div className="preset-row" style={{ marginBottom: 4 }}>
          <span className="pill" style={{ color: ACCENT, borderColor: ACCENT }}>{STATS_ANNALES.periode}</span>
          <span className="pill">{STATS_ANNALES.evenements} événements</span>
          <span className="pill">{STATS_ANNALES.identification} épreuves avec identification Bode</span>
          <span className="pill" style={{ color: AMBER, borderColor: AMBER }}>docs non autorisés, sauf 2014</span>
        </div>
      </div>

      {/* ---------------- Plan de bataille DS 2026 ---------------- */}
      <div className="card" style={{ marginTop: 18 }}>
        <h2 style={{ fontSize: 19, margin: 0 }}>Plan de bataille — DS 2026 (1h30)</h2>
        <p className="muted" style={{ fontSize: 13, margin: '6px 0 10px' }}>
          Capsuleuse (16 pts, V.A→V.I) + identification drone (4 pts). Répartition : 70 min / 15 min / 5 min de relecture.
        </p>
        <div className="grid" style={{ gridTemplateColumns: 'minmax(130px, 170px) 1fr', alignItems: 'start' }}>
          <div>
            {PLAN_DS2026.map((e) => (
              <div
                key={e.fenetre}
                style={{
                  padding: '8px 10px',
                  borderLeft: `3px solid ${e.minutes >= 15 ? ACCENT : 'rgba(56,189,248,0.4)'}`,
                  background: 'var(--bg-inset, rgba(255,255,255,0.04))',
                  borderRadius: 8,
                  margin: '0 8px 6px 0',
                  fontFamily: 'var(--font-mono, monospace)',
                  fontSize: 13,
                }}
              >
                {e.fenetre}
                <span className="muted" style={{ fontSize: 11, display: 'block' }}>{e.minutes} min</span>
              </div>
            ))}
            <div className="muted" style={{ fontSize: 12, padding: '2px 10px' }}>Total : 90 min</div>
          </div>
          <div>
            {PLAN_DS2026.map((e) => (
              <div key={e.titre} style={{ margin: '8px 0' }}>
                <strong style={{ fontSize: 13.5 }}>{e.titre}</strong>
                <p className="muted" style={{ fontSize: 12.5, margin: '3px 0 0' }}>{e.detail}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="preset-row" style={{ marginTop: 10 }}>
          <Link className="btn small" href="/systemes/capsuleuse">Système capsuleuse →</Link>
          <Link className="btn small ghost" href="/identification">Atelier identification (cible DS 2026) →</Link>
          <Link className="btn small ghost" href="/etude">Étude complète type DS →</Link>
        </div>
      </div>

      {/* ---------------- Fiche à mémoriser ---------------- */}
      <div className="card" style={{ marginTop: 18 }}>
        <h2 style={{ fontSize: 19, margin: 0, cursor: 'pointer' }} onClick={() => setFicheOpen(!ficheOpen)}>
          Fiche « à mémoriser » {ficheOpen ? '▾' : '▸'}
        </h2>
        <p className="muted" style={{ fontSize: 13, margin: '6px 0 0' }}>
          Kit du 2ᵉ ordre, les 4 résultats canoniques, les 2 identités de modélisation, les pièges du recueil —
          documents non autorisés : c&rsquo;est ce qui doit être dans la tête le jour J.
        </p>
        {ficheOpen && <Fiche />}
      </div>

      {/* ---------------- Les 16 événements ---------------- */}
      <div style={{ marginTop: 26 }}>
        <h2 style={{ fontSize: 19, margin: 0 }}>Les {STATS_ANNALES.evenements} événements 2009-2026</h2>
        <div className="preset-row" style={{ margin: '10px 0 0' }}>
          <input
            type="search"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
            placeholder="Chercher (année, système, exercice…)"
            style={{
              fontSize: 13,
              padding: '5px 10px',
              borderRadius: 8,
              border: '1px solid var(--border, #3b4252)',
              background: 'var(--bg-inset, rgba(255,255,255,0.04))',
              color: 'inherit',
              width: 240,
            }}
          />
          <button
            className={`btn small ${sujet === 'Tous' ? '' : 'ghost'}`}
            onClick={() => setSujet('Tous')}
          >
            Tous
          </button>
          {sujetsDisponibles.map((s) => (
            <button
              key={s}
              className={`btn small ${sujet === s ? '' : 'ghost'}`}
              onClick={() => setSujet(s)}
            >
              {s}
            </button>
          ))}
        </div>
        {events.length === 0 && (
          <p className="muted" style={{ marginTop: 14 }}>Aucun événement ne correspond à ce filtre.</p>
        )}
        {events.map((ev) => (
          <EventCard key={ev.id} ev={ev} open={openIds.has(ev.id)} onToggle={() => toggle(ev.id)} />
        ))}
      </div>

      <p className="muted" style={{ margin: '26px 0 40px', fontSize: 12.5 }}>
        Source : transcription intégrale du recueil d&rsquo;annales (146 pages, 2009-2026) et banque de paramètres
        vérifiée — chaque valeur de corrigé est soit celle du corrigé officiel/manuscrit, soit recalculée par le
        moteur AutoLab (scripts/annales-tests.ts re-vérifie l&rsquo;ensemble à chaque exécution de <code>npm test</code>).
      </p>
    </main>
  );
}
