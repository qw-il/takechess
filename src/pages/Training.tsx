import { LESSONS, TIERS, tierIdFor } from '../data/curriculum';
import { useStore } from '../state/store';
import { navigate } from '../lib/router';

export function Training() {
  const elo = useStore((s) => s.elo);
  const progress = useStore((s) => s.lessonProgress);
  const myTier = tierIdFor(elo);
  return (
    <div className="page">
      <div className="page-head">
        <h1>Training &amp; Lessons</h1>
        <p className="muted">A structured curriculum grouped by rating tier. Your tier is highlighted — but every lesson is open.</p>
      </div>
      <div className="row gap wrap">
        <button className="btn btn-primary" onClick={() => navigate('/course')}>
          🎓 Guided Chess Course
        </button>
        <button className="btn" onClick={() => navigate('/openings')}>
          ♞ Opening Trainer
        </button>
        <button className="btn" onClick={() => navigate('/sparring?tab=openings')}>
          ⚔ Opening Sparring
        </button>
        <button className="btn" onClick={() => navigate('/sparring?tab=endgames')}>
          ♚ Endgame Sparring
        </button>
        <button className="btn" onClick={() => navigate('/puzzles')}>
          🧩 My Mistake Puzzles
        </button>
      </div>
      {TIERS.map((t) => {
        const lessons = LESSONS.filter((l) => l.tier === t.id);
        return (
          <section key={t.id} className={`tier-section ${t.id === myTier ? 'current' : ''}`}>
            <div className="tier-head">
              <span className="tier-dot" style={{ background: t.color }} />
              <h2>{t.name}</h2>
              <span className="muted">{t.range}</span>
              {t.id === myTier && <span className="chip chip-mint">Your tier</span>}
            </div>
            <div className="lesson-grid">
              {lessons.map((l) => {
                const done = l.drills.filter((d) => progress[d.id]).length;
                return (
                  <button key={l.id} className="lesson-card" onClick={() => navigate(`/lesson/${l.id}`)}>
                    <div className="lesson-title">{l.title}</div>
                    <div className="muted small">{l.summary}</div>
                    <div className="lesson-prog">
                      <div className="bar">
                        <div className="bar-fill" style={{ width: `${(done / l.drills.length) * 100}%`, background: t.color }} />
                      </div>
                      <span className="small muted">
                        {done}/{l.drills.length} drills
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );
}
