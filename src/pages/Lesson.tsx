import { useMemo, useState } from 'react';
import { Chess } from 'chess.js';
import { LESSONS, TIERS, type Drill } from '../data/curriculum';
import { PuzzleBoard } from '../components/PuzzleBoard';
import { GameView, type EndInfo } from '../components/GameView';
import { useStore } from '../state/store';
import { BOTS, botForElo } from '../lib/bots';
import { newGameId } from '../lib/finish';
import type { FinishedGame, GameSetup } from '../lib/useChessGame';
import { navigate } from '../lib/router';

export function drillFen(d: Drill): string {
  if (d.fen) return d.fen;
  const c = new Chess();
  for (const m of d.moves ?? []) c.move(m);
  return c.fen();
}

export function LessonPage({ id }: { id?: string }) {
  const lesson = LESSONS.find((l) => l.id === id);
  const progress = useStore((s) => s.lessonProgress);
  const markDrill = useStore((s) => s.markDrill);
  const [drillIdx, setDrillIdx] = useState(0);
  const [result, setResult] = useState<string | null>(null);
  const [setupNonce, setSetupNonce] = useState(0);
  const [endInfo, setEndInfo] = useState<EndInfo | null>(null);

  const drill = lesson?.drills[drillIdx];
  const setup = useMemo<GameSetup | null>(() => {
    if (!drill || drill.kind !== 'play') return null;
    const fen = drillFen(drill);
    const elo = drill.botElo ?? 2500;
    const bot = drill.botElo ? botForElo(elo) : BOTS[BOTS.length - 1];
    return {
      id: newGameId() + setupNonce,
      startFen: fen,
      preMoves: drill.moves,
      userColor: fen.split(' ')[1] as 'w' | 'b',
      bot,
      botElo: elo,
      mode: 'drill',
      feedback: true,
      allowTakeback: true,
      timeControl: null,
      goal: drill.goal,
    };
  }, [drill, setupNonce]);

  if (!lesson || !drill) {
    return (
      <div className="page">
        <p>Lesson not found.</p>
        <button className="btn" onClick={() => navigate('/training')}>
          Back to lessons
        </button>
      </div>
    );
  }
  const tier = TIERS.find((t) => t.id === lesson.tier)!;

  function selectDrill(i: number) {
    setDrillIdx(i);
    setResult(null);
    setEndInfo(null);
  }

  function next() {
    if (drillIdx + 1 < lesson!.drills.length) selectDrill(drillIdx + 1);
    else navigate('/training');
  }

  function onPlayFinish(f: FinishedGame) {
    const ok = !!f.result.goalMet;
    if (ok) markDrill(drill!.id);
    setEndInfo({
      title: ok ? 'Drill complete! 🎉' : 'Not this time',
      lines: [ok ? 'Great technique — this drill is marked as done.' : `Goal: ${drill!.goal}. Try again — use hints and takebacks freely.`],
      actions: (
        <>
          {ok && (
            <button className="btn btn-primary" onClick={next}>
              Next drill
            </button>
          )}
          <button className={ok ? 'btn' : 'btn btn-primary'} onClick={() => { setEndInfo(null); setSetupNonce((n) => n + 1); }}>
            Try again
          </button>
        </>
      ),
    });
  }

  return (
    <div className="page lesson-page">
      <div className="lesson-layout">
        <div className="lesson-info">
          <a className="muted small" href="#/training">
            ← All lessons
          </a>
          <div className="row gap" style={{ alignItems: 'center' }}>
            <span className="tier-dot" style={{ background: tier.color }} />
            <span className="muted small">
              {tier.name} · {tier.range}
            </span>
          </div>
          <h1>{lesson.title}</h1>
          {lesson.body.map((p, i) => (
            <p key={i} className="lesson-p">
              {p}
            </p>
          ))}
          <h3 className="section-title">Drills</h3>
          <div className="drill-list">
            {lesson.drills.map((d, i) => (
              <button key={d.id} className={`drill-item ${i === drillIdx ? 'active' : ''}`} onClick={() => selectDrill(i)}>
                <span className={`drill-check ${progress[d.id] ? 'done' : ''}`}>{progress[d.id] ? '✓' : i + 1}</span>
                <span>
                  {d.prompt}
                  <span className="muted small"> · {d.kind === 'find' ? 'find the move' : `play it out (${d.goal})`}</span>
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="lesson-board">
          <div className="drill-prompt">🎯 {drill.prompt}</div>
          {drill.kind === 'find' ? (
            <>
              <PuzzleBoard
                id={drill.id}
                fen={drillFen(drill)}
                solveMoves={drill.solveMoves}
                accept={drill.accept}
                hint={drill.hint}
                onDone={(r) => {
                  if (r.solved) {
                    markDrill(drill.id);
                    setResult(r.firstTry ? 'Perfect! Solved first try.' : 'Solved.');
                  } else setResult('Study the solution, then try the next drill.');
                }}
              />
              {result && (
                <div className="row gap" style={{ marginTop: 10 }}>
                  <span className="mint">{result}</span>
                  <button className="btn btn-primary sm" onClick={next}>
                    {drillIdx + 1 < lesson.drills.length ? 'Next drill →' : 'Back to lessons'}
                  </button>
                </div>
              )}
            </>
          ) : (
            setup && <GameView setup={setup} onFinish={onPlayFinish} endInfo={endInfo} badge="DRILL" goalText={drill.prompt} />
          )}
        </div>
      </div>
    </div>
  );
}
