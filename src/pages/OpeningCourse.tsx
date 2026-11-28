import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { COURSES, type CourseLine, type OpeningCourse } from '../data/openingCourses';
import { Board, type Arrow, type MarkTone } from '../components/Board';
import { GameView, type EndInfo } from '../components/GameView';
import { useStore, MASTERED_BOX } from '../state/store';
import { navigate } from '../lib/router';
import { sfx } from '../lib/sound';
import { botForElo } from '../lib/bots';
import { finalizeGame, newGameId } from '../lib/finish';
import type { FinishedGame, GameSetup } from '../lib/useChessGame';
import { courseMastery, lineFen } from './Openings';

type Tab = 'learn' | 'practice' | 'play';

export function OpeningCoursePage({ id, query }: { id?: string; query: URLSearchParams }) {
  const course = COURSES.find((c) => c.id === id);
  const progress = useStore((s) => s.openingProgress);
  const tab = (query.get('tab') as Tab) || 'learn';
  const lineParam = query.get('line');

  if (!course) {
    return (
      <div className="page">
        <p>Opening not found.</p>
        <button className="btn" onClick={() => navigate('/openings')}>
          Back to openings
        </button>
      </div>
    );
  }
  const mst = courseMastery(course, progress);
  const setTab = (t: Tab, line?: string) => navigate(`/openings/${course.id}?tab=${t}${line ? `&line=${line}` : ''}`);

  return (
    <div className="page opening-page">
      <div className="opening-head">
        <div>
          <a className="muted small" href="#/openings">
            ← All openings
          </a>
          <h1>{course.name}</h1>
          <div className="row gap wrap">
            <span className={`chip side-${course.side}`}>{course.side === 'w' ? '♔ You play White' : '♚ You play Black'}</span>
            <span className={`chip lvl-${course.level.toLowerCase()}`}>{course.level}</span>
            <span className="chip">{course.eco}</span>
            <span className="chip">
              {mst.mastered}/{course.lines.length} lines mastered
            </span>
          </div>
        </div>
        <div className="seg tabs">
          <button className={tab === 'learn' ? 'on' : ''} onClick={() => setTab('learn', lineParam ?? undefined)}>
            📖 Learn
          </button>
          <button className={tab === 'practice' ? 'on' : ''} onClick={() => setTab('practice', lineParam ?? undefined)}>
            🧠 Practice
          </button>
          <button className={tab === 'play' ? 'on' : ''} onClick={() => setTab('play', lineParam ?? undefined)}>
            ⚔ Play it out
          </button>
        </div>
      </div>
      {tab === 'learn' && <Learn key={course.id} course={course} lineId={lineParam} onPractice={(l) => setTab('practice', l)} />}
      {tab === 'practice' && <Practice key={course.id} course={course} lineId={lineParam} onPlay={(l) => setTab('play', l)} onLearn={(l) => setTab('learn', l)} />}
      {tab === 'play' && <PlayOut key={course.id} course={course} lineId={lineParam} />}
    </div>
  );
}

function LinePicker({ course, value, onChange, allowSmart }: { course: OpeningCourse; value: string; onChange: (id: string) => void; allowSmart?: boolean }) {
  const progress = useStore((s) => s.openingProgress);
  return (
    <div className="line-picker">
      {allowSmart && (
        <button className={`line-opt ${value === 'smart' ? 'active' : ''}`} onClick={() => onChange('smart')}>
          <span>
            <b>🔁 Smart review</b>
            <div className="muted small">Due and weakest lines first; the bot varies its replies</div>
          </span>
        </button>
      )}
      {course.lines.map((l) => {
        const p = progress[l.id];
        return (
          <button key={l.id} className={`line-opt ${value === l.id ? 'active' : ''}`} onClick={() => onChange(l.id)}>
            <span>
              <b>{l.name}</b>
              <div className="muted small mono">{formatLine(l.moves.slice(0, 6).map((x) => x.san))}…</div>
            </span>
            <span className="boxes-mini" title={p ? `Reviewed ${p.reps}× · ${p.clean} clean` : 'Not practised yet'}>
              {Array.from({ length: MASTERED_BOX }).map((_, i) => (
                <i key={i} className={i < (p?.box ?? 0) ? 'on' : ''} />
              ))}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function formatLine(sans: string[], startPly = 0) {
  return sans.map((s, i) => ((startPly + i) % 2 === 0 ? `${(startPly + i) / 2 + 1}.${s}` : s)).join(' ');
}

function moveSquares(fen: string, san: string): { from: Square; to: Square } | null {
  try {
    const mv = new Chess(fen).move(san);
    return { from: mv.from, to: mv.to };
  } catch {
    return null;
  }
}

/* ───────────────────────── Learn ───────────────────────── */

function Learn({ course, lineId, onPractice }: { course: OpeningCourse; lineId: string | null; onPractice: (l: string) => void }) {
  const showCoords = useStore((s) => s.settings.showCoordinates);
  const [lid, setLid] = useState(lineId && course.lines.some((l) => l.id === lineId) ? lineId : course.lines[0].id);
  const line = course.lines.find((l) => l.id === lid)!;
  const [ply, setPly] = useState(0);
  const [auto, setAuto] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => setPly(0), [lid]);
  const sans = line.moves.map((x) => x.san);
  const fen = useMemo(() => lineFen(sans.slice(0, ply)), [sans, ply]);
  const last = ply > 0 ? moveSquares(lineFen(sans.slice(0, ply - 1)), sans[ply - 1]) : null;
  const next = ply < sans.length ? moveSquares(fen, sans[ply]) : null;
  const arrows: Arrow[] = next ? [{ from: next.from, to: next.to, color: '#38bdf8' }] : [];

  const step = useCallback(
    (d: number) => {
      setPly((p) => {
        const n = Math.max(0, Math.min(sans.length, p + d));
        if (n > p) {
          const before = lineFen(sans.slice(0, p));
          try {
            const mv = new Chess(before).move(sans[p]);
            mv.captured ? sfx.capture() : sfx.move();
          } catch {
            /* ignore */
          }
        }
        return n;
      });
    },
    [sans],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') step(1);
      if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  useEffect(() => {
    if (!auto) return;
    if (ply >= sans.length) {
      setAuto(false);
      return;
    }
    const t = setTimeout(() => step(1), 1600);
    return () => clearTimeout(t);
  }, [auto, ply, sans.length, step]);

  useEffect(() => {
    listRef.current?.querySelector('.ln-move.active')?.scrollIntoView({ block: 'nearest' });
  }, [ply]);

  const current = ply > 0 ? line.moves[ply - 1] : null;
  const isMine = (i: number) => (i % 2 === 0 ? 'w' : 'b') === course.side;

  return (
    <div className="opening-layout">
      <div>
        <div className="board-row single">
          <Board fen={fen} orientation={course.side} movableColor={null} lastMove={last} arrows={arrows} showCoords={showCoords} />
        </div>
        <div className="controls" style={{ marginTop: 8 }}>
          <button className="btn icon" onClick={() => setPly(0)} title="Start">
            ⏮
          </button>
          <button className="btn icon" onClick={() => step(-1)} title="Back (←)">
            ‹
          </button>
          <button className="btn icon" onClick={() => step(1)} title="Forward (→)">
            ›
          </button>
          <button className="btn icon" onClick={() => setPly(sans.length)} title="End">
            ⏭
          </button>
          <button className={`btn sm ${auto ? 'btn-primary' : ''}`} onClick={() => setAuto((a) => !a)}>
            {auto ? '❚❚ Pause' : '▶ Autoplay'}
          </button>
          <span className="muted small">
            Move {ply}/{sans.length}
          </span>
        </div>
        <div className={`coach-dock tone-${current ? (isMine(ply - 1) ? 'mint' : 'slate') : 'cyan'}`} style={{ marginTop: 8 }}>
          {current ? (
            <>
              <div className="coach-head">
                <span className="cls-dot">{isMine(ply - 1) ? '★' : '•'}</span>
                <strong>
                  {Math.floor((ply - 1) / 2) + 1}
                  {(ply - 1) % 2 === 0 ? '.' : '...'} {current.san}
                </strong>
                <span className="muted small">{isMine(ply - 1) ? 'your move' : 'opponent'}</span>
              </div>
              <p className="coach-text">{current.note ?? 'A natural developing move.'}</p>
            </>
          ) : (
            <p className="coach-text">
              Press <b>›</b> (or →) to step through the <b>{line.name}</b>. The blue arrow shows the next move. Your moves are marked ★.
            </p>
          )}
          {ply === sans.length && (
            <div className="row gap" style={{ marginTop: 8 }}>
              <span className="mint small">End of line — now try it from memory.</span>
              <button className="btn btn-primary sm" onClick={() => onPractice(line.id)}>
                🧠 Practice this line
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="opening-side">
        <div className="card">
          <div className="card-title">Lines</div>
          <LinePicker course={course} value={lid} onChange={setLid} />
        </div>
        <div className="card">
          <div className="card-title">Moves</div>
          <div className="ln-list" ref={listRef}>
            {line.moves.map((mv, i) => (
              <button key={i} className={`ln-move ${ply === i + 1 ? 'active' : ''} ${isMine(i) ? 'mine' : ''}`} onClick={() => setPly(i + 1)}>
                <span className="ln-num">{i % 2 === 0 ? `${i / 2 + 1}.` : '…'}</span>
                <b>{mv.san}</b>
                {mv.note && <span className="muted small ln-note">{mv.note}</span>}
              </button>
            ))}
          </div>
        </div>
        <div className="card">
          <div className="card-title">Key ideas</div>
          <ul className="idea-list">
            {course.ideas.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
          <div className="card-title" style={{ marginTop: 10 }}>
            ⚠ Watch out
          </div>
          <ul className="idea-list warn">
            {course.pitfalls.map((x, i) => (
              <li key={i}>{x}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Practice ───────────────────────── */

type PState = 'playing' | 'wrong' | 'done';

function pickSmartLine(course: OpeningCourse, progress: Record<string, { box: number; due: number }>, exclude?: string): CourseLine {
  const now = Date.now();
  const scored = course.lines
    .filter((l) => l.id !== exclude || course.lines.length === 1)
    .map((l) => {
      const p = progress[l.id];
      // new lines first, then due lines, then lowest box
      const score = !p ? -1e15 : p.due <= now ? p.due - now - 1e12 : p.box * 1e10 + p.due;
      return { l, score };
    })
    .sort((a, b) => a.score - b.score);
  return scored[0].l;
}

function Practice({ course, lineId, onPlay, onLearn }: { course: OpeningCourse; lineId: string | null; onPlay: (l: string) => void; onLearn: (l: string) => void }) {
  const progress = useStore((s) => s.openingProgress);
  const review = useStore((s) => s.reviewOpeningLine);
  const showCoords = useStore((s) => s.settings.showCoordinates);
  const [mode, setMode] = useState<string>(lineId && course.lines.some((l) => l.id === lineId) ? lineId : 'smart');
  const [target, setTarget] = useState<CourseLine>(() => (mode === 'smart' ? pickSmartLine(course, progress) : course.lines.find((l) => l.id === mode)!));
  const [hist, setHist] = useState<string[]>([]);
  const [state, setState] = useState<PState>('playing');
  const [mistakes, setMistakes] = useState(0);
  const [hints, setHints] = useState(0);
  const [hintLevel, setHintLevel] = useState(0);
  const [wrongHere, setWrongHere] = useState(0);
  const [feedback, setFeedback] = useState<{ tone: string; title: string; text: string } | null>(null);
  const [marks, setMarks] = useState<Partial<Record<Square, MarkTone>>>({});
  const [badMove, setBadMove] = useState<{ from: Square; to: Square } | null>(null);
  const [round, setRound] = useState(0);
  const [streak, setStreak] = useState(0);
  const genRef = useRef(0);
  const userColor = course.side;

  const consistent = useCallback(
    (h: string[]) => {
      const pool = mode === 'smart' ? course.lines : course.lines.filter((l) => l.id === mode);
      return pool.filter((l) => h.every((s, i) => l.moves[i]?.san === s));
    },
    [course, mode],
  );

  const restart = useCallback(
    (nextMode = mode, exclude?: string) => {
      genRef.current++;
      const fixed = course.lines.find((l) => l.id === nextMode);
      const t = fixed ?? pickSmartLine(course, useStore.getState().openingProgress, exclude);
      setTarget(t);
      setHist([]);
      setState('playing');
      setMistakes(0);
      setHints(0);
      setHintLevel(0);
      setWrongHere(0);
      setFeedback(null);
      setMarks({});
      setBadMove(null);
      setRound((r) => r + 1);
    },
    [course, mode],
  );

  useEffect(() => {
    restart(mode);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, course.id]);

  const fen = useMemo(() => lineFen(hist), [hist]);
  const turn = new Chess(fen).turn();

  const finish = useCallback(
    (line: CourseLine, h: string[], mis: number, hi: number) => {
      const clean = mis === 0 && hi === 0;
      review(line.id, clean);
      setState('done');
      setStreak((s) => (clean ? s + 1 : 0));
      clean ? sfx.brilliant() : sfx.good();
      setFeedback({
        tone: clean ? 'mint' : 'yellow',
        title: clean ? 'Perfect line!' : 'Line complete',
        text: clean
          ? `You played the whole ${line.name} from memory. It moves up a box and comes back later.`
          : `${mis} wrong move${mis === 1 ? '' : 's'}${hi ? `, ${hi} hint${hi === 1 ? '' : 's'}` : ''}. This line will come back soon — repetition makes it stick.`,
      });
      void h;
    },
    [review],
  );

  // Bot (book) replies.
  useEffect(() => {
    if (state !== 'playing' || turn === userColor) return;
    const lines = consistent(hist);
    const g = genRef.current;
    const done = lines.find((l) => l.moves.length === hist.length);
    if (done) {
      finish(done, hist, mistakes, hints);
      return;
    }
    const open = lines.filter((l) => l.moves.length > hist.length);
    const preferred = open.find((l) => l.id === target.id) ?? open[Math.floor(Math.random() * open.length)];
    if (!preferred) return;
    const t = setTimeout(() => {
      if (g !== genRef.current) return;
      const san = preferred.moves[hist.length].san;
      try {
        const mv = new Chess(fen).move(san);
        mv.captured ? sfx.capture() : sfx.move();
      } catch {
        /* ignore */
      }
      if (preferred.id !== target.id) setTarget(preferred);
      setHist((h) => [...h, san]);
      setMarks({});
    }, hist.length === 0 ? 500 : 650);
    return () => clearTimeout(t);
  }, [hist, state, turn, userColor, consistent, target, fen, finish, mistakes, hints]);

  // After the user's move, a line may be complete.
  useEffect(() => {
    if (state !== 'playing' || turn !== userColor) return;
    const lines = consistent(hist);
    const done = lines.find((l) => l.moves.length === hist.length);
    if (done && hist.length > 0) finish(done, hist, mistakes, hints);
  }, [hist, state, turn, userColor, consistent, finish, mistakes, hints]);

  function expectedMoves(): { san: string; line: CourseLine }[] {
    const lines = consistent(hist).filter((l) => l.moves.length > hist.length);
    const seen = new Map<string, CourseLine>();
    for (const l of [...lines.filter((x) => x.id === target.id), ...lines]) if (!seen.has(l.moves[hist.length].san)) seen.set(l.moves[hist.length].san, l);
    return [...seen.entries()].map(([san, line]) => ({ san, line }));
  }

  function onMove(from: Square, to: Square, promotion?: string): boolean {
    if (state !== 'playing' || turn !== userColor) return false;
    let mv;
    try {
      mv = new Chess(fen).move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      return false;
    }
    const exp = expectedMoves();
    const hit = exp.find((e) => e.san === mv.san);
    if (hit) {
      mv.captured ? sfx.capture() : sfx.move();
      const note = hit.line.moves[hist.length].note;
      if (hit.line.id !== target.id) setTarget(hit.line);
      setHist((h) => [...h, mv.san]);
      setFeedback({ tone: 'mint', title: `✓ ${mv.san}`, text: note ?? 'Book move — well remembered.' });
      setMarks({ [to]: 'mint' });
      setHintLevel(0);
      setWrongHere(0);
      return true;
    }
    // Wrong move.
    sfx.bad();
    const n = wrongHere + 1;
    setWrongHere(n);
    setMistakes((x) => x + 1);
    setState('wrong');
    setBadMove({ from, to });
    setMarks({ [to]: 'red' });
    const main = exp[0];
    setFeedback({
      tone: 'red',
      title: `✗ ${mv.san} isn’t the book move here`,
      text: n >= 2 && main ? `The move is ${main.san}. ${main.line.moves[hist.length].note ?? ''}` : 'Think about the opening’s key ideas and try again. Use a hint if you’re stuck.',
    });
    if (n >= 2) setHintLevel(2);
    const g = genRef.current;
    setTimeout(() => {
      if (g !== genRef.current) return;
      setState('playing');
      setBadMove(null);
      setMarks({});
    }, 900);
    return true;
  }

  function hint() {
    const exp = expectedMoves();
    if (!exp.length) return;
    setHints((h) => h + 1);
    setHintLevel((l) => Math.min(2, l + 1));
    if (hintLevel >= 1) setFeedback({ tone: 'yellow', title: `Hint: ${exp[0].san}`, text: exp[0].line.moves[hist.length].note ?? '' });
    else setFeedback({ tone: 'yellow', title: 'Hint', text: 'The highlighted piece moves next.' });
  }

  const exp = state === 'playing' && turn === userColor ? expectedMoves() : [];
  const hintSq = hintLevel >= 1 && exp[0] ? moveSquares(fen, exp[0].san)?.from ?? null : null;
  const arrows: Arrow[] = [];
  if (hintLevel >= 2 && exp[0]) {
    const s = moveSquares(fen, exp[0].san);
    if (s) arrows.push({ from: s.from, to: s.to, color: '#fbbf24' });
  }
  const displayFen = state === 'wrong' && badMove ? (() => {
    try {
      return new Chess(fen).move({ from: badMove.from, to: badMove.to, promotion: 'q' }).after;
    } catch {
      return fen;
    }
  })() : fen;
  const lastMove = hist.length ? moveSquares(lineFen(hist.slice(0, -1)), hist[hist.length - 1]) : null;
  const total = target.moves.length;
  const userTotal = target.moves.filter((_, i) => (i % 2 === 0 ? 'w' : 'b') === userColor).length;
  const userDone = hist.filter((_, i) => (i % 2 === 0 ? 'w' : 'b') === userColor).length;

  return (
    <div className="opening-layout">
      <div>
        <div className="puzzle-status">
          <span className="turn-dot" style={{ background: userColor === 'w' ? '#e2e8f0' : '#3d4c59' }} />
          {state === 'done'
            ? 'Line finished'
            : turn === userColor
              ? `Your move (${userColor === 'w' ? 'White' : 'Black'}) — play the book move`
              : 'Opponent is replying…'}
          <span className="spacer" />
          <span className="muted small">
            {userDone}/{userTotal} moves · {mode === 'smart' ? target.name : 'fixed line'}
          </span>
        </div>
        <div className="practice-progress">
          <div className="bar-fill" style={{ width: `${(hist.length / total) * 100}%` }} />
        </div>
        <div className="board-row single" key={round}>
          <Board
            fen={displayFen}
            orientation={userColor}
            movableColor={state === 'playing' && turn === userColor ? userColor : null}
            onMove={(f, t, p) => onMove(f, t, p)}
            lastMove={state === 'wrong' ? badMove : lastMove}
            marks={marks}
            arrows={arrows}
            hintSquare={hintSq}
            showCoords={showCoords}
          />
        </div>
        <div className={`coach-dock tone-${feedback?.tone ?? 'cyan'}`} style={{ marginTop: 8 }}>
          {feedback ? (
            <>
              <div className="coach-head">
                <strong>{feedback.title}</strong>
              </div>
              {feedback.text && <p className="coach-text">{feedback.text}</p>}
            </>
          ) : (
            <p className="coach-text">
              Play the <b>{course.name}</b> from memory{mode === 'smart' ? '' : ` — ${target.name}`}. The bot answers with book moves.{' '}
              {userColor === 'b' ? 'White moves first.' : ''}
            </p>
          )}
          {state === 'done' && (
            <div className="row gap wrap" style={{ marginTop: 8 }}>
              <button className="btn btn-primary sm" onClick={() => restart(mode, target.id)}>
                {mode === 'smart' ? 'Next line →' : '↻ Again'}
              </button>
              <button className="btn sm" onClick={() => onPlay(target.id)}>
                ⚔ Play it out vs bot
              </button>
              <button className="btn sm" onClick={() => onLearn(target.id)}>
                📖 Review notes
              </button>
              {streak > 1 && <span className="gold small">🔥 {streak} clean lines in a row</span>}
            </div>
          )}
        </div>
        {state !== 'done' && (
          <div className="controls" style={{ marginTop: 8 }}>
            <button className="btn sm" onClick={hint} disabled={turn !== userColor || state !== 'playing'}>
              💡 {hintLevel === 0 ? 'Hint' : 'Show move'}
            </button>
            <button className="btn sm" onClick={() => restart(mode)}>
              ↻ Restart
            </button>
            <span className="muted small">
              Mistakes: {mistakes} · Hints: {hints}
            </span>
          </div>
        )}
      </div>
      <div className="opening-side">
        <div className="card">
          <div className="card-title">What to practise</div>
          <LinePicker course={course} value={mode} onChange={setMode} allowSmart />
        </div>
        <div className="card">
          <div className="card-title">Moves so far</div>
          <div className="mono small">{hist.length ? formatLine(hist) : <span className="muted">—</span>}</div>
        </div>
        <div className="card">
          <div className="card-title">How it works</div>
          <ul className="idea-list small">
            <li>Play your side’s moves from memory; the bot plays the opponent’s book replies.</li>
            <li>A clean run (no mistakes or hints) moves the line up a box: back in 1, 3, 7, 14, then 30 days.</li>
            <li>Stumble and the line drops a box and comes back in a few minutes.</li>
          </ul>
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── Play it out ───────────────────────── */

function PlayOut({ course, lineId }: { course: OpeningCourse; lineId: string | null }) {
  const elo = useStore((s) => s.elo);
  const [lid, setLid] = useState(lineId && course.lines.some((l) => l.id === lineId) ? lineId : course.lines[0].id);
  const [botElo, setBotElo] = useState(Math.round(elo / 100) * 100);
  const [setup, setSetup] = useState<GameSetup | null>(null);
  const [endInfo, setEndInfo] = useState<EndInfo | null>(null);
  const line = course.lines.find((l) => l.id === lid)!;

  function start() {
    const sans = line.moves.map((x) => x.san);
    setEndInfo(null);
    setSetup({
      id: newGameId(),
      startFen: lineFen(sans),
      preMoves: sans,
      userColor: course.side,
      bot: botForElo(botElo),
      botElo,
      mode: 'sparring',
      feedback: true,
      allowTakeback: true,
      timeControl: null,
    });
  }

  function onFinish(f: FinishedGame) {
    const rec = finalizeGame(f, false);
    setEndInfo({
      lines: [`Accuracy after the opening: ${rec.accuracy.user.toFixed(1)}%`],
      actions: (
        <>
          <button className="btn btn-primary" onClick={() => navigate(`/review/${rec.id}`)}>
            Review
          </button>
          <button className="btn" onClick={() => setSetup(null)}>
            Back
          </button>
        </>
      ),
    });
  }

  if (setup) {
    return (
      <div className="page-game">
        <div className="row gap" style={{ marginBottom: 8 }}>
          <button className="btn sm" onClick={() => setSetup(null)}>
            ← Choose another line
          </button>
        </div>
        <GameView setup={setup} onFinish={onFinish} endInfo={endInfo} badge="OPENING" goalText={`${course.name} — ${line.name}: you take over from the end of the line.`} />
      </div>
    );
  }

  return (
    <div className="opening-layout">
      <div>
        <div className="board-row single">
          <Board fen={lineFen(line.moves.map((x) => x.san))} orientation={course.side} movableColor={null} showCoords={false} />
        </div>
      </div>
      <div className="opening-side">
        <div className="card">
          <div className="card-title">Start from the end of…</div>
          <LinePicker course={course} value={lid} onChange={setLid} />
        </div>
        <div className="card">
          <div className="card-title">Opponent strength</div>
          <div className="row gap">
            <input type="range" min={400} max={2500} step={100} value={botElo} onChange={(e) => setBotElo(Number(e.target.value))} />
            <b>{botElo}</b>
          </div>
          <p className="muted small">Live coaching and takebacks are on. Book moves are marked as you play.</p>
          <button className="btn btn-primary big" onClick={start}>
            ⚔ Play it out
          </button>
        </div>
      </div>
    </div>
  );
}
