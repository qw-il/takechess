import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { COURSES, type OpeningCourse } from '../data/openingCourses';
import { Board } from '../components/Board';
import { useStore, MASTERED_BOX, type OpeningLineProgress } from '../state/store';
import { navigate } from '../lib/router';

export function lineFen(sans: string[]): string {
  const c = new Chess();
  for (const s of sans) c.move(s);
  return c.fen();
}

export function courseMastery(course: OpeningCourse, progress: Record<string, OpeningLineProgress>) {
  const boxes = course.lines.map((l) => Math.min(MASTERED_BOX, progress[l.id]?.box ?? 0));
  const pct = Math.round((boxes.reduce((a, b) => a + b, 0) / (course.lines.length * MASTERED_BOX)) * 100);
  const started = course.lines.filter((l) => progress[l.id]).length;
  const due = course.lines.filter((l) => progress[l.id] && progress[l.id].due <= Date.now()).length;
  const mastered = course.lines.filter((l) => (progress[l.id]?.box ?? 0) >= MASTERED_BOX).length;
  return { pct, started, due, mastered };
}

export function Openings() {
  const progress = useStore((s) => s.openingProgress);
  const [side, setSide] = useState<'all' | 'w' | 'b'>('all');
  const list = COURSES.filter((c) => side === 'all' || c.side === side);
  const due = useMemo(
    () =>
      COURSES.flatMap((c) => c.lines.filter((l) => progress[l.id] && progress[l.id].due <= Date.now()).map((l) => ({ c, l }))).sort(
        (a, b) => progress[a.l.id].due - progress[b.l.id].due,
      ),
    [progress],
  );

  return (
    <div className="page">
      <div className="page-head">
        <h1>Opening Trainer</h1>
        <p className="muted">
          Learn an opening move by move with explanations, then drill it from memory. Lines you play cleanly come back less often; lines you stumble on come back
          soon. Finish by playing the position out against a bot.
        </p>
      </div>

      {due.length > 0 && (
        <div className="card due-strip">
          <div className="card-title">🔁 Due for review · {due.length} line{due.length > 1 ? 's' : ''}</div>
          <div className="row gap wrap">
            {due.slice(0, 8).map(({ c, l }) => (
              <button key={l.id} className="chip chip-btn" onClick={() => navigate(`/openings/${c.id}?tab=practice&line=${l.id}`)}>
                {c.name}: {l.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="row gap wrap" style={{ alignItems: 'center' }}>
        <div className="seg">
          {(
            [
              ['all', 'All openings'],
              ['w', 'As White'],
              ['b', 'As Black'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} className={side === k ? 'on' : ''} onClick={() => setSide(k)}>
              {label}
            </button>
          ))}
        </div>
        <span className="muted small">Tip: pick one opening for White and one defence against 1.e4 and 1.d4 each.</span>
      </div>

      <div className="course-grid">
        {list.map((c) => {
          const mst = courseMastery(c, progress);
          return (
            <div key={c.id} className="card course-card">
              <div className="mini-board" onClick={() => navigate(`/openings/${c.id}`)}>
                <Board fen={lineFen(c.lines[0].moves.slice(0, 8).map((x) => x.san))} orientation={c.side} movableColor={null} showCoords={false} />
              </div>
              <div className="spar-body">
                <div className="row gap" style={{ justifyContent: 'space-between' }}>
                  <b className="course-name">{c.name}</b>
                  <span className="chip">{c.eco}</span>
                </div>
                <div className="row gap wrap">
                  <span className={`chip side-${c.side}`}>{c.side === 'w' ? '♔ White' : '♚ Black'}</span>
                  <span className={`chip lvl-${c.level.toLowerCase()}`}>{c.level}</span>
                  <span className="chip">{c.lines.length} lines</span>
                </div>
                <p className="small muted">{c.summary}</p>
                <div className="lesson-prog">
                  <div className="bar">
                    <div className="bar-fill" style={{ width: `${Math.max(2, mst.pct)}%`, background: 'linear-gradient(90deg,#818cf8,#5eead4)' }} />
                  </div>
                  <span className="small muted">
                    {mst.started ? `${mst.pct}% · ${mst.started}/${c.lines.length} started` : 'Not started'} {mst.due > 0 && <b className="gold">· {mst.due} due</b>}
                  </span>
                </div>
                <div className="row gap">
                  <button className="btn sm" onClick={() => navigate(`/openings/${c.id}?tab=learn`)}>
                    📖 Learn
                  </button>
                  <button className="btn btn-primary sm" onClick={() => navigate(`/openings/${c.id}?tab=practice`)}>
                    🧠 Practice
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
