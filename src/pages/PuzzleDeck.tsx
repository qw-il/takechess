import { useMemo, useState } from 'react';
import { useStore, MASTERED_BOX, BOX_INTERVALS } from '../state/store';
import { PuzzleBoard } from '../components/PuzzleBoard';
import { CLASS_META } from '../lib/evaluation';
import { TAG_LABEL } from '../lib/postgame';
import { navigate } from '../lib/router';
import type { Puzzle } from '../state/types';

export function PuzzleDeck() {
  const puzzles = useStore((s) => s.puzzles);
  const review = useStore((s) => s.reviewPuzzle);
  const [now] = useState(Date.now());
  const due = useMemo(() => puzzles.filter((p) => p.due <= now).sort((a, b) => a.box - b.box || a.due - b.due), [puzzles, now]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [answered, setAnswered] = useState<{ solved: boolean } | null>(null);
  const [practice, setPractice] = useState(false);

  const queue = practice ? puzzles : due;
  const current: Puzzle | undefined = puzzles.find((p) => p.id === currentId) ?? queue[0];

  const boxes = Array.from({ length: BOX_INTERVALS.length }, (_, i) => puzzles.filter((p) => p.box === i).length);
  const mastered = puzzles.filter((p) => p.box >= MASTERED_BOX).length;

  function nextPuzzle() {
    setAnswered(null);
    const rest = queue.filter((p) => p.id !== current?.id && (practice || p.due <= Date.now()));
    setCurrentId(rest[0]?.id ?? null);
  }

  if (!puzzles.length) {
    return (
      <div className="page">
        <div className="page-head">
          <h1>Blunder Review</h1>
        </div>
        <div className="card empty-state">
          <div className="empty-ic">🧩</div>
          <h3>Your mistake deck is empty</h3>
          <p className="muted">Every Mistake and Blunder you make in a game is automatically turned into a puzzle here. Drill them with spaced repetition until they’re fixed for good.</p>
          <button className="btn btn-primary" onClick={() => navigate('/play')}>
            Play a game
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Blunder Review</h1>
        <p className="muted">Your own mistakes, replayed as puzzles. Solve one cleanly and it comes back later (1 → 3 → 7 → 14 → 30 days). Miss it and it resets.</p>
      </div>
      <div className="deck-stats">
        <div className="stat">
          <b className="gold">{due.length}</b>
          <span>due now</span>
        </div>
        <div className="stat">
          <b>{puzzles.length}</b>
          <span>in deck</span>
        </div>
        <div className="stat">
          <b className="mint">{mastered}</b>
          <span>mastered</span>
        </div>
        <div className="boxes">
          {boxes.map((n, i) => (
            <div key={i} className="box" title={`Box ${i}: review every ${BOX_INTERVALS[i]} day(s)`}>
              <div className="box-bar" style={{ height: `${Math.min(100, (n / Math.max(1, puzzles.length)) * 100 + 4)}%` }} />
              <span>{n}</span>
            </div>
          ))}
        </div>
      </div>
      {current && (queue.length > 0 || currentId) ? (
        <div className="deck-layout">
          <div className="lesson-board">
            <PuzzleBoard
              id={current.id}
              fen={current.fen}
              bestUci={current.bestUci}
              onDone={(r) => {
                if (!practice) review(current.id, r.solved && r.firstTry);
                setAnswered({ solved: r.solved && r.firstTry });
              }}
            />
          </div>
          <div className="card puzzle-info">
            <div className="card-title">From your game</div>
            <p>
              You played <b className={current.cls === 'blunder' ? 'red' : 'orange'}>{current.playedSan}</b> — a{' '}
              <span style={{ color: CLASS_META[current.cls].color }}>{CLASS_META[current.cls].label.toLowerCase()}</span>.
            </p>
            {answered && <p className="muted">{current.explanation}</p>}
            <div className="row gap wrap">
              {current.tags.map((t) => (
                <span key={t} className="chip">
                  {TAG_LABEL[t]}
                </span>
              ))}
            </div>
            <div className="muted small" style={{ marginTop: 8 }}>
              Box {current.box} · {current.attempts} attempts · {current.successes} clean solves
            </div>
            {answered && (
              <div className="row gap" style={{ marginTop: 12 }}>
                <span className={answered.solved ? 'mint' : 'orange'}>{answered.solved ? 'Moved up a box ↑' : practice ? '' : 'Back to box 0 — see you in 10 minutes.'}</span>
                <button className="btn btn-primary sm" onClick={nextPuzzle}>
                  Next puzzle →
                </button>
              </div>
            )}
            <a className="small" href={`#/review/${current.gameId}`}>
              Open the original game
            </a>
          </div>
        </div>
      ) : (
        <div className="card empty-state">
          <div className="empty-ic">✅</div>
          <h3>All caught up!</h3>
          <p className="muted">No puzzles are due right now. Come back later, or practise the whole deck without affecting the schedule.</p>
          <button
            className="btn"
            onClick={() => {
              setPractice(true);
              setCurrentId(puzzles[Math.floor(Math.random() * puzzles.length)].id);
            }}
          >
            Free practice
          </button>
        </div>
      )}
    </div>
  );
}
