import { Fragment, useEffect, useMemo, useState } from 'react';
import { Chess, type Square } from 'chess.js';
import { courseItem, type Arrow3, type CourseStep } from '../data/course';
import { Board, type Arrow, type MarkTone } from '../components/Board';
import { PuzzleBoard } from '../components/PuzzleBoard';
import { GameView, type EndInfo } from '../components/GameView';
import { useStore } from '../state/store';
import { navigate } from '../lib/router';
import { sfx } from '../lib/sound';
import { BOTS, botForElo } from '../lib/bots';
import { newGameId } from '../lib/finish';
import type { FinishedGame, GameSetup } from '../lib/useChessGame';
import { PASS_RATIO, gradedSteps, isUnlocked, itemAfter } from '../lib/courseProgress';
import { Stars } from './Course';

type StepResult = 'correct' | 'wrong' | 'done' | 'skipped';

function stepFen(step: { fen?: string; moves?: string[] }): string | null {
  if (step.fen) return step.fen;
  if (step.moves) {
    const c = new Chess();
    for (const m of step.moves) c.move(m);
    return c.fen();
  }
  return null;
}

/** Tiny formatter: **bold** and *italic*. */
export function Rich({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith('**') ? <b key={i}>{p.slice(2, -2)}</b> : p.startsWith('*') && p.length > 2 ? <em key={i}>{p.slice(1, -1)}</em> : <Fragment key={i}>{p}</Fragment>,
      )}
    </>
  );
}

const toArrows = (a?: Arrow3[]): Arrow[] => (a ?? []).map(([from, to, color]) => ({ from: from as Square, to: to as Square, color: color ?? '#38bdf8' }));

export function CourseLessonPage({ id }: { id?: string }) {
  const item = id ? courseItem(id) : undefined;
  const progress = useStore((s) => s.courseProgress);
  const record = useStore((s) => s.recordCourseItem);
  const [idx, setIdx] = useState(0);
  const [results, setResults] = useState<(StepResult | undefined)[]>([]);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setIdx(0);
    setResults([]);
    setFinished(false);
  }, [id]);

  if (!item) {
    return (
      <div className="page">
        <p>Lesson not found.</p>
        <button className="btn" onClick={() => navigate('/course')}>
          Back to the course
        </button>
      </div>
    );
  }
  const isTest = item.kind !== 'lesson';
  const unlocked = isUnlocked(item, progress);
  const steps = item.steps;
  const step = steps[idx];
  const graded = gradedSteps(steps);
  const score = results.filter((r) => r === 'correct').length;

  if (!unlocked) {
    return (
      <div className="page">
        <div className="card empty-state">
          <div className="empty-ic">🔒</div>
          <h3>{item.title} is locked</h3>
          <p className="muted">Finish the previous lesson first — or pass this unit’s checkpoint to test out.</p>
          <div className="row gap">
            <button className="btn btn-primary" onClick={() => navigate('/course')}>
              Back to the course
            </button>
            {item.unit && (
              <button className="btn" onClick={() => navigate(`/course/${item.unit!.id}-checkpoint`)}>
                Take the checkpoint
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  function setResult(r: StepResult) {
    setResults((prev) => {
      if (prev[idx] !== undefined) return prev; // first attempt counts
      const n = [...prev];
      n[idx] = r;
      return n;
    });
  }

  function next() {
    if (idx + 1 < steps.length) {
      setIdx(idx + 1);
      return;
    }
    const s = results.filter((r) => r === 'correct').length;
    const passed = isTest ? graded === 0 || s / graded >= PASS_RATIO : true;
    record(item!.id, s, graded, passed);
    passed ? sfx.gameEnd('win') : sfx.gameEnd('loss');
    setFinished(true);
  }

  const after = itemAfter(item.id);

  if (finished) {
    const passed = isTest ? graded === 0 || score / graded >= PASS_RATIO : true;
    return (
      <div className="page">
        <div className="card glow course-done">
          <div className="done-icon">{passed ? (isTest ? '🏁' : '🎉') : '📚'}</div>
          <h1>{passed ? (isTest ? 'Passed!' : 'Lesson complete!') : 'Not quite yet'}</h1>
          <div className="muted">{item.title}</div>
          {graded > 0 && (
            <>
              <div className="big-elo">
                {score}/{graded}
              </div>
              <Stars score={score} total={graded} />
              <div className="muted small">{isTest ? `Pass mark: ${Math.ceil(graded * PASS_RATIO)}/${graded} on the first try` : 'Correct on the first try'}</div>
            </>
          )}
          {!passed && <p className="muted">Review the unit’s lessons and try again — the lessons are always open.</p>}
          <div className="row gap wrap" style={{ justifyContent: 'center', marginTop: 12 }}>
            {passed && after && (
              <button className="btn btn-primary" onClick={() => navigate(`/course/${after.id}`)}>
                Next: {after.title} →
              </button>
            )}
            <button className={passed ? 'btn' : 'btn btn-primary'} onClick={() => { setIdx(0); setResults([]); setFinished(false); }}>
              ↻ {isTest ? 'Retake' : 'Repeat lesson'}
            </button>
            <button className="btn" onClick={() => navigate('/course')}>
              Course overview
            </button>
          </div>
        </div>
      </div>
    );
  }

  const answered = results[idx] !== undefined;
  const canNext = step.kind === 'explain' || answered;

  return (
    <div className="page course-lesson">
      <div className="cl-head">
        <a className="muted small" href="#/course">
          ← Course
        </a>
        <div className="row gap wrap" style={{ alignItems: 'center' }}>
          <span className="chip" style={{ color: item.level.color, borderColor: item.level.color }}>
            {item.level.title}
          </span>
          {item.unit && <span className="chip">{item.unit.icon} {item.unit.title}</span>}
          {isTest && <span className="chip chip-mint">{item.kind === 'exam' ? 'FINAL EXAM' : 'CHECKPOINT'}</span>}
        </div>
        <h1>{item.title}</h1>
        <div className="step-dots">
          {steps.map((s, i) => (
            <button
              key={i}
              className={`dot ${i === idx ? 'current' : ''} ${results[i] === 'correct' || results[i] === 'done' ? 'ok' : ''} ${results[i] === 'wrong' || results[i] === 'skipped' ? 'bad' : ''} ${s.kind === 'explain' && i < idx ? 'ok' : ''}`}
              onClick={() => (isTest ? undefined : i <= Math.max(idx, results.length) && setIdx(i))}
              title={`Step ${i + 1}: ${s.kind}`}
            />
          ))}
        </div>
      </div>

      <StepView key={`${item.id}-${idx}`} step={step} isTest={isTest} onResult={setResult} result={results[idx]} />

      <div className="cl-foot">
        {!isTest && idx > 0 && (
          <button className="btn" onClick={() => setIdx(idx - 1)}>
            ← Back
          </button>
        )}
        <span className="spacer" />
        {!canNext && (step.kind === 'play' || isTest) && (
          <button className="btn" onClick={() => setResult(step.kind === 'play' ? 'skipped' : 'wrong')}>
            Skip
          </button>
        )}
        <button className="btn btn-primary" disabled={!canNext} onClick={next}>
          {idx + 1 < steps.length ? 'Next →' : isTest ? 'Finish test' : 'Finish lesson'}
        </button>
      </div>
    </div>
  );
}

function StepView({ step, isTest, onResult, result }: { step: CourseStep; isTest: boolean; onResult: (r: StepResult) => void; result?: StepResult }) {
  const showCoords = useStore((s) => s.settings.showCoordinates);
  const fen = stepFen(step as { fen?: string; moves?: string[] });

  if (step.kind === 'explain') {
    const marks: Partial<Record<Square, MarkTone>> = {};
    for (const h of step.highlight ?? []) marks[h as Square] = 'mint';
    return (
      <div className={`cl-body ${fen ? '' : 'text-only'}`}>
        {fen && (
          <div className="cl-board">
            <Board fen={fen} orientation={step.flip ? 'b' : 'w'} movableColor={null} arrows={toArrows(step.arrows)} marks={marks} showCoords={showCoords} />
          </div>
        )}
        <div className="cl-text card">
          {step.title && <h2>{step.title}</h2>}
          {step.text.map((t, i) => (
            <p key={i}>
              <Rich text={t} />
            </p>
          ))}
        </div>
      </div>
    );
  }

  if (step.kind === 'move' || step.kind === 'puzzle') {
    const exact = step.kind === 'move';
    return (
      <div className="cl-body">
        <div className="cl-board">
          <PuzzleBoard
            id={`${fen}-${step.prompt}`}
            fen={fen!}
            accept={step.accept}
            exactOnly={exact}
            solveMoves={step.kind === 'puzzle' ? step.solveMoves : 1}
            hint={step.hint}
            noHelp={isTest}
            onDone={(r) => {
              onResult(r.solved && r.firstTry ? 'correct' : 'wrong');
              if (r.solved) sfx.good();
            }}
          />
        </div>
        <div className="cl-text card">
          <div className="kicker">{exact ? 'YOUR MOVE' : 'PUZZLE'}</div>
          <h2>{step.prompt}</h2>
          {step.kind === 'puzzle' && (step.solveMoves ?? 1) > 1 && <p className="muted small">Find {step.solveMoves} moves in a row — the opponent answers in between.</p>}
          {result && <p className={result === 'correct' ? 'mint' : 'orange'}>{result === 'correct' ? '✓ Correct on the first try!' : isTest ? '✗ Not first try — this one counts as missed.' : 'Got there — next time on the first try!'}</p>}
          {result && step.explain && (
            <p>
              <Rich text={step.explain} />
            </p>
          )}
        </div>
      </div>
    );
  }

  if (step.kind === 'quiz') return <QuizView step={step} fen={fen} onResult={onResult} result={result} showCoords={showCoords} />;

  return <PlayView step={step} fen={fen!} onResult={onResult} result={result} />;
}

function QuizView({ step, fen, onResult, result, showCoords }: { step: Extract<CourseStep, { kind: 'quiz' }>; fen: string | null; onResult: (r: StepResult) => void; result?: StepResult; showCoords: boolean }) {
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <div className={`cl-body ${fen ? '' : 'text-only'}`}>
      {fen && (
        <div className="cl-board">
          <Board fen={fen} orientation={step.flip ? 'b' : (fen.split(' ')[1] as 'w' | 'b')} movableColor={null} arrows={toArrows(step.arrows)} showCoords={showCoords} />
        </div>
      )}
      <div className="cl-text card">
        <div className="kicker">QUIZ</div>
        <h2>{step.question}</h2>
        <div className="quiz-options">
          {step.options.map((o, i) => {
            const state = picked === null ? '' : i === step.answer ? 'right' : i === picked ? 'wrongpick' : 'dim';
            return (
              <button
                key={i}
                className={`quiz-opt ${state}`}
                disabled={picked !== null}
                onClick={() => {
                  setPicked(i);
                  const ok = i === step.answer;
                  ok ? sfx.good() : sfx.bad();
                  onResult(ok ? 'correct' : 'wrong');
                }}
              >
                <span className="qo-letter">{String.fromCharCode(65 + i)}</span>
                {o}
              </button>
            );
          })}
        </div>
        {(picked !== null || result) && (
          <p className={`quiz-explain ${picked === step.answer ? 'mint' : ''}`}>
            {picked === step.answer ? '✓ ' : '✗ '}
            <Rich text={step.explain} />
          </p>
        )}
      </div>
    </div>
  );
}

function PlayView({ step, fen, onResult, result }: { step: Extract<CourseStep, { kind: 'play' }>; fen: string; onResult: (r: StepResult) => void; result?: StepResult }) {
  const [nonce, setNonce] = useState(0);
  const [endInfo, setEndInfo] = useState<EndInfo | null>(null);
  const setup = useMemo<GameSetup>(() => {
    const elo = step.botElo ?? 2500;
    return {
      id: newGameId() + nonce,
      startFen: fen,
      preMoves: step.moves,
      userColor: fen.split(' ')[1] as 'w' | 'b',
      bot: step.botElo ? botForElo(elo) : BOTS[BOTS.length - 1],
      botElo: elo,
      mode: 'drill',
      feedback: true,
      allowTakeback: true,
      timeControl: null,
      goal: step.goal,
    };
  }, [fen, step, nonce]);

  function onFinish(f: FinishedGame) {
    const ok = !!f.result.goalMet;
    if (ok) onResult('done');
    setEndInfo({
      title: ok ? 'Exercise complete! 🎉' : 'Not this time',
      lines: [ok ? 'Press “Next” to continue the lesson.' : 'Try again — hints and takebacks are allowed.'],
      actions: !ok ? (
        <button className="btn btn-primary" onClick={() => { setEndInfo(null); setNonce((n) => n + 1); }}>
          Try again
        </button>
      ) : undefined,
    });
  }

  return (
    <div className="cl-play">
      <div className="drill-prompt">🎯 {step.prompt}</div>
      {result === 'done' && <div className="mint small">✓ Completed</div>}
      <GameView setup={setup} onFinish={onFinish} endInfo={endInfo} badge="EXERCISE" />
    </div>
  );
}
