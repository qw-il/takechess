import { nextItem, overallProgress } from '../lib/courseProgress';
import { useStore } from '../state/store';
import { navigate } from '../lib/router';
import { botForElo, tierLabel, CALIBRATION_BOT } from '../lib/bots';
import { BotAvatar } from '../components/Avatar';
import { LESSONS, TIERS, tierIdFor } from '../data/curriculum';
import { GameList } from './Review';
import { weaknessCounts, TAG_LABEL } from '../lib/postgame';
import type { WeaknessTag } from '../lib/coach';

export function Dashboard() {
  const s = useStore();
  const due = s.puzzles.filter((p) => p.due <= Date.now()).length;
  const courseNext = nextItem(s.courseProgress ?? {}, s.elo, s.placed);
  const courseOverall = overallProgress(s.courseProgress ?? {});
  const openingDue = Object.values(s.openingProgress ?? {}).filter((p) => p.due <= Date.now()).length;
  const tierId = tierIdFor(s.elo);
  const tier = TIERS.find((t) => t.id === tierId)!;
  const nextLessons = LESSONS.filter((l) => l.tier === tierId && l.drills.some((d) => !s.lessonProgress[d.id])).slice(0, 3);
  const suggested = botForElo(s.elo + 50);
  const counts = weaknessCounts(s.games.slice(0, 15));
  const top = (Object.entries(counts) as [WeaknessTag, number][]).filter(([k, n]) => n > 0 && !['opening', 'middlegame', 'endgame'].includes(k)).sort((a, b) => b[1] - a[1])[0];
  const nextTier = TIERS[TIERS.findIndex((t) => t.id === tierId) + 1];
  const tierPct = nextTier ? Math.max(0, Math.min(100, ((s.elo - tier.min) / (tier.max - tier.min)) * 100)) : 100;

  if (!s.placed) {
    return (
      <div className="page">
        <div className="hero card glow">
          <BotAvatar bot={CALIBRATION_BOT} size={110} />
          <div>
            <div className="kicker">WELCOME TO CHESS ASCENT</div>
            <h1>From first moves to master.</h1>
            <p className="muted">
              Start with a short placement match against Arthur, our adaptive calibration bot. We’ll estimate your rating, find your strengths and weaknesses across the opening, middlegame and endgame, and unlock a
              personalised training plan.
            </p>
            <div className="row gap wrap">
              <button className="btn btn-primary big" onClick={() => navigate('/placement')}>
                ▶ Start placement match
              </button>
              <button className="btn" onClick={() => navigate('/course')}>
                🎓 Start the course from zero
              </button>
              <button className="btn" onClick={() => navigate('/play')}>
                Just play a bot
              </button>
            </div>
          </div>
        </div>
        <div className="feature-grid">
          {[
            ['🤖', '22 human-like bots', 'From 400 to 2500, each with a persona and realistic mistakes.'],
            ['🎓', 'Live coaching', 'Every move classified — Brilliant to Blunder — with plain-English reasons.'],
            ['🧩', 'Mistake → Puzzle deck', 'Your own errors come back as spaced-repetition puzzles.'],
            ['📈', 'Deep review', 'Accuracy, eval graph and the key moments of every game.'],
          ].map(([ic, t, d]) => (
            <div key={t} className="card feature">
              <div className="feature-ic">{ic}</div>
              <b>{t}</b>
              <p className="muted small">{d}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="dash-top">
        <div className="card glow dash-rating">
          <div className="kicker">YOUR RATING</div>
          <div className="big-elo">{s.elo}</div>
          <div className="mint">
            {tierLabel(s.elo)} · {tier.name} tier
          </div>
          {nextTier && (
            <div className="tier-progress">
              <div className="bar">
                <div className="bar-fill" style={{ width: `${tierPct}%`, background: tier.color }} />
              </div>
              <span className="muted small">
                {nextTier.min - s.elo} to {nextTier.name}
              </span>
            </div>
          )}
        </div>
        <div className="card dash-action" onClick={() => navigate(`/play?bot=${suggested.id}`)}>
          <BotAvatar bot={suggested} size={64} />
          <div>
            <div className="kicker">NEXT OPPONENT</div>
            <b>
              {suggested.name} · {suggested.elo}
            </b>
            <p className="muted small">{suggested.blurb}</p>
          </div>
          <button className="btn btn-primary">Play</button>
        </div>
        <div className="card dash-action" onClick={() => navigate('/puzzles')}>
          <div className="big-ic">🧩</div>
          <div>
            <div className="kicker">BLUNDER REVIEW</div>
            <b>{due} puzzle{due === 1 ? '' : 's'} due</b>
            <p className="muted small">{s.puzzles.length} in your deck</p>
          </div>
          <button className="btn">Drill</button>
        </div>
      </div>

      <div className="dash-grid">
        <div className="card">
          <div className="card-title">Your training plan · {tier.name}</div>
          {top && (
            <div className="focus-callout">
              Biggest leak lately: <b>{TAG_LABEL[top[0]]}</b> ({top[1]} errors). Lessons below target it.
            </div>
          )}
          {courseNext && (
            <button className="plan-row course-row" onClick={() => navigate(`/course/${courseNext.id}`)}>
              <span>
                <b>🎓 Chess Course · {courseNext.level.title}</b>
                <div className="muted small">
                  Next: {courseNext.title} · {courseOverall.pct}% of the course done
                </div>
              </span>
              <span className="chip chip-mint">{courseOverall.done ? 'Continue' : 'Start'}</span>
            </button>
          )}
          <button className="plan-row" onClick={() => navigate('/openings')}>
            <span>
              <b>♞ Opening Trainer</b>
              <div className="muted small">Learn and drill your repertoire with spaced repetition</div>
            </span>
            <span className={`chip ${openingDue ? 'chip-mint' : ''}`}>{openingDue ? `${openingDue} due` : 'open'}</span>
          </button>
          {nextLessons.length === 0 && <p className="muted small">You’ve completed every lesson in this tier — try the next tier or sparring!</p>}
          {nextLessons.map((l) => (
            <button key={l.id} className="plan-row" onClick={() => navigate(`/lesson/${l.id}`)}>
              <span>
                <b>{l.title}</b>
                <div className="muted small">{l.summary}</div>
              </span>
              <span className="chip">
                {l.drills.filter((d) => s.lessonProgress[d.id]).length}/{l.drills.length}
              </span>
            </button>
          ))}
          <div className="row gap" style={{ marginTop: 10 }}>
            <button className="btn sm" onClick={() => navigate('/training')}>
              All lessons
            </button>
            <button className="btn sm" onClick={() => navigate('/sparring')}>
              Opening &amp; endgame sparring
            </button>
          </div>
        </div>
        <div className="card">
          <div className="card-title">Recent games</div>
          {s.games.length ? <GameList limit={6} /> : <p className="muted small">No games yet.</p>}
          {s.placement.summary && s.placement.summary.length > 0 && (
            <>
              <div className="card-title" style={{ marginTop: 14 }}>
                Placement insights
              </div>
              <ul className="summary-list small">
                {s.placement.summary.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
