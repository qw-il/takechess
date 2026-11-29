import { useEffect, useMemo, useState } from 'react';
import { Chess, type Color, type Square } from 'chess.js';
import { Board, type Arrow, type MarkTone } from './Board';
import { BotAvatar, UserAvatar } from './Avatar';
import { Clock, CoachCard, CoachIdle, EvalBar, MoveList } from './GameParts';
import { AiCoachLine } from './AiCoachLine';
import { useChessGame, type FinishedGame, type GameSetup, type GameResult } from '../lib/useChessGame';
import { useStore } from '../state/store';
import { useLive } from '../state/live';
import { analyze } from '../engine/engine';
import { describePosition, nullMoveFen, uciToSan } from '../lib/coach';
import { formatEval, resultEval, winProb } from '../lib/evaluation';
import { tierLabel } from '../lib/bots';

export interface EndInfo {
  title?: string;
  lines?: string[];
  actions?: React.ReactNode;
}

interface Props {
  setup: GameSetup;
  onFinish?: (g: FinishedGame) => void;
  endInfo?: EndInfo | null;
  badge?: string;
  goalText?: string;
  userEloLabel?: string;
  showBotEloLive?: boolean;
}

export function GameView({ setup, onFinish, endInfo, badge, goalText, userEloLabel, showBotEloLive }: Props) {
  const game = useChessGame(setup, onFinish);
  const settings = useStore((s) => s.settings);
  const name = useStore((s) => s.name);
  const elo = useStore((s) => s.elo);
  const [orientation, setOrientation] = useState<Color>(setup.userColor);
  const [viewPly, setViewPly] = useState<number | null>(null);
  const [coach, setCoach] = useState<{ lines: string[]; loading: boolean } | null>(null);
  const [endOpen, setEndOpen] = useState(true);
  const live = useLive();

  useEffect(() => {
    setOrientation(setup.userColor);
    setViewPly(null);
    setCoach(null);
    setEndOpen(true);
  }, [setup.id, setup.userColor]);

  // Publish to the right panel.
  useEffect(() => {
    live.set({
      active: true,
      moves: game.moves,
      botId: setup.bot.id,
      canTakeback: setup.allowTakeback && !game.result && game.moves.some((m) => m.byUser),
      takeback: game.takeback,
      modeLabel: badge ?? null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.moves, game.result, setup.id]);
  useEffect(() => () => useLive.getState().set({ active: false, moves: [], takeback: null, canTakeback: false, modeLabel: null }), []);

  // "Ask Coach" from the right panel.
  const coachNonce = useLive((s) => s.coachNonce);
  useEffect(() => {
    if (coachNonce) askCoach();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coachNonce]);

  // Keyboard navigation through the move list.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      const n = game.moves.length;
      if (e.key === 'ArrowLeft') setViewPly((v) => Math.max(-1, (v ?? n - 1) - 1));
      else if (e.key === 'ArrowRight') setViewPly((v) => (v === null || v + 1 >= n - 1 ? null : v + 1));
      else if (e.key === 'f') setOrientation((o) => (o === 'w' ? 'b' : 'w'));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game.moves.length]);

  async function askCoach() {
    const fen = game.fen;
    setCoach({ lines: [], loading: true });
    const r = await analyze(fen, { depth: 14, multipv: 2 });
    const ev = resultEval(r, fen);
    const c = new Chess(fen);
    const best = c.turn() === setup.userColor && r.lines[0] ? uciToSan(fen, r.lines[0].move) : null;
    let threat: string | null = null;
    const nf = c.turn() === setup.userColor && !c.inCheck() ? nullMoveFen(fen) : null;
    if (nf) {
      const t = await analyze(nf, { depth: 10, multipv: 1 });
      const tl = t.lines[0];
      if (tl) {
        const tm = new Chess(nf).move({ from: tl.move.slice(0, 2), to: tl.move.slice(2, 4), promotion: tl.move[4] || undefined });
        const sideCp = (tl.cp ?? 0) * 1;
        if (tm.captured || tm.san.includes('+') || tl.mate !== null || sideCp > 150) threat = tm.san;
      }
    }
    const showEval = setup.feedback ? formatEval(ev) : 'hidden in rated mode';
    const lines = describePosition(fen, showEval, winProb(ev), setup.feedback || setup.mode === 'drill' ? best : null, threat, setup.userColor);
    if (!setup.feedback) lines.push('Rated mode: the coach only points out threats. Full analysis unlocks in the post-game review.');
    setCoach({ lines, loading: false });
  }

  const viewing = viewPly !== null && viewPly < game.moves.length - 1;
  const shownFen = viewing ? (viewPly! >= 0 ? game.moves[viewPly!].fenAfter : setup.startFen) : game.fen;
  const shownMove = viewing && viewPly! >= 0 ? game.moves[viewPly!] : null;
  const shownLast = shownMove ? { from: shownMove.uci.slice(0, 2) as Square, to: shownMove.uci.slice(2, 4) as Square } : viewing ? null : game.lastMove;

  const marks = useMemo(() => {
    const m: Partial<Record<Square, MarkTone>> = {};
    const rec = viewing ? shownMove : game.coachRec;
    if (rec?.cls && (setup.feedback || game.result)) {
      const to = rec.uci.slice(2, 4) as Square;
      if (rec.cls === 'brilliant' || rec.cls === 'great') m[to] = 'gold';
      else if (rec.cls === 'blunder') m[to] = 'red';
      else if (rec.cls === 'mistake') m[to] = 'orange';
    }
    return m;
  }, [viewing, shownMove, game.coachRec, setup.feedback, game.result]);

  const qualityBadge = useMemo(() => {
    const rec = viewing ? shownMove : game.coachRec;
    if (!rec?.cls || !(setup.feedback || game.result)) return null;
    return { square: rec.uci.slice(2, 4) as Square, cls: rec.cls };
  }, [viewing, shownMove, game.coachRec, setup.feedback, game.result]);

  const arrows = useMemo(() => {
    const a: Arrow[] = [];
    const rec = game.coachRec;
    if (!viewing && game.showWhy && rec) {
      if (rec.bestUci && rec.bestUci !== rec.uci) a.push({ from: rec.bestUci.slice(0, 2) as Square, to: rec.bestUci.slice(2, 4) as Square, color: '#4ade80' });
      const bad = rec.cls === 'mistake' || rec.cls === 'blunder';
      const reply = rec.replyPvSan?.[0];
      if (reply && rec.fenAfter) {
        try {
          const mv = new Chess(rec.fenAfter).move(reply);
          a.push({ from: mv.from, to: mv.to, color: bad ? '#f87171' : '#94a3b8' });
        } catch {
          /* ignore */
        }
      }
    }
    return a;
  }, [game.coachRec, game.showWhy, viewing]);

  const userTurn = !game.result && !viewing && new Chess(game.fen).turn() === setup.userColor && !game.awaiting;
  const botColor: Color = setup.userColor === 'w' ? 'b' : 'w';
  const stm = game.fen.split(' ')[1] as Color;
  const topIsBot = orientation === setup.userColor;
  const botEloShown = showBotEloLive ? game.botElo : setup.botElo;

  const botBar = (
    <div className="player">
      <BotAvatar bot={setup.bot} size={46} />
      <div>
        <div className="player-kicker">PLAYING BOT:</div>
        <div className="player-name">
          {setup.bot.name} <span className="muted">(ELO {botEloShown})</span>
          {badge && <span className="chip chip-mint">{badge}</span>}
          {game.botThinking && <span className="thinking">thinking…</span>}
        </div>
      </div>
      {game.clocks && <Clock ms={game.clocks[botColor]} active={stm === botColor && !game.result} />}
    </div>
  );
  const userBar = (
    <div className="player user">
      {game.clocks && <Clock ms={game.clocks[setup.userColor]} active={stm === setup.userColor && !game.result} />}
      <div className="right">
        <div className="player-name">{name}</div>
        <div className="muted small">(ELO: {userEloLabel ?? `${elo} · ${tierLabel(elo)}`})</div>
      </div>
      <UserAvatar size={46} />
    </div>
  );

  return (
    <div className={`stage ${setup.feedback && !game.result ? 'has-coach' : ''}`}>
      <div className="players-bar">
        {topIsBot ? botBar : userBar}
        {topIsBot ? userBar : botBar}
      </div>
      {goalText && <div className="goal-banner">🎯 {goalText}</div>}
      <div className="board-row">
        <EvalBar evalWhite={game.evalWhite} orientation={orientation} hidden={!setup.feedback || !settings.evalBar} />
        <Board
          fen={shownFen}
          orientation={orientation}
          movableColor={userTurn ? setup.userColor : null}
          premoveColor={!game.result && !viewing && !game.awaiting ? setup.userColor : null}
          onMove={(f, t, p) => game.userMove(f, t, p)}
          premove={game.premove}
          onPremove={game.setPremove}
          lastMove={shownLast}
          shatter={viewing ? null : game.fx.shatter}
          marks={marks}
          badge={qualityBadge}
          arrows={arrows}
          hintSquare={viewing ? null : game.hint}
          showCoords={settings.showCoordinates}
        >
          {game.result && endOpen && <EndCard result={game.result} info={endInfo} onClose={() => setEndOpen(false)} />}
        </Board>
      </div>

      <div className="under-board">
        {setup.feedback && !game.result && (
          game.coachRec && !viewing ? (
            <CoachCard
              key={`${game.coachRec.ply}-${game.coachRec.cls ?? 'pending'}`}
              rec={game.coachRec}
              showWhy={game.showWhy}
              awaiting={game.awaiting}
              allowTakeback={setup.allowTakeback}
              onNext={game.continueGame}
              onWhy={() => game.setShowWhy(!game.showWhy)}
              onRetry={game.takeback}
              onHint={async () => {
                game.takeback();
                setTimeout(() => game.showHint(), 30);
              }}
              extra={<AiCoachLine rec={game.coachRec} userColor={setup.userColor} />}
            />
          ) : (
            <CoachIdle text={viewing ? 'Browsing earlier moves — press “Back to game” to continue.' : 'Make a move — the coach will comment here.'} />
          )
        )}
        <div className="controls">
          <button className="btn icon" title="Flip board (F)" onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}>
            ⇅
          </button>
          <button className="btn icon" title="Previous move (←)" onClick={() => setViewPly((v) => Math.max(-1, (v ?? game.moves.length - 1) - 1))}>
            ‹
          </button>
          <button className="btn icon" title="Next move (→)" onClick={() => setViewPly((v) => (v === null || v + 1 >= game.moves.length - 1 ? null : v + 1))}>
            ›
          </button>
          {viewing && (
            <button className="btn sm" onClick={() => setViewPly(null)}>
              Back to game
            </button>
          )}
          <span className="spacer" />
          {setup.allowTakeback && !game.result && (
            <>
              <button className="btn sm" onClick={() => game.showHint()} disabled={!userTurn}>
                💡 Hint
              </button>
              <button className="btn sm" onClick={game.takeback} disabled={!game.moves.some((m) => m.byUser)}>
                ↺ Takeback
              </button>
            </>
          )}
          {!game.result ? (
            <button className="btn sm danger" onClick={() => confirm('Resign this game?') && game.resign()}>
              ⚑ Resign
            </button>
          ) : (
            !endOpen && (
              <button className="btn sm" onClick={() => setEndOpen(true)}>
                Show result
              </button>
            )
          )}
          {game.premove && <span className="chip">premove set · right-click to cancel</span>}
          <span className="muted small draw-tip" title="Hold Shift for red, Alt for blue, Shift+Alt for yellow. Left-click the board to clear.">
            Right-click &amp; drag to draw arrows
          </span>
        </div>
        <MoveList moves={game.moves} viewPly={viewing ? viewPly : null} onSelect={(p) => setViewPly(p === game.moves.length - 1 ? null : p)} showClasses={setup.feedback || !!game.result} startColor={setup.startFen.split(' ')[1] as Color} startPly={Number(setup.startFen.split(' ')[5] ?? 1) - 1} />
      </div>

      {coach && (
        <div className="modal-backdrop" onClick={() => setCoach(null)}>
          <div className="modal coach-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <span className="coach-icon">🎓</span>
              <h3>Coach</h3>
              <button className="btn icon" onClick={() => setCoach(null)}>
                ✕
              </button>
            </div>
            {coach.loading ? (
              <p className="muted">
                <span className="spinner" /> Looking at the position…
              </p>
            ) : (
              <ul className="coach-list">
                {coach.lines.map((l, i) => (
                  <li key={i}>{l}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function EndCard({ result, info, onClose }: { result: GameResult; info?: EndInfo | null; onClose: () => void }) {
  const title = info?.title ?? (result.goalMet ? 'Goal complete!' : result.userResult === 'win' ? 'You won!' : result.userResult === 'loss' ? 'You lost' : 'Draw');
  return (
    <div className="end-card" onPointerDown={(e) => e.stopPropagation()}>
      <button className="btn icon close" onClick={onClose} title="Close">
        ✕
      </button>
      <div className={`end-title ${result.userResult}`}>{title}</div>
      <div className="muted">
        {result.reason} · {result.result}
      </div>
      {info?.lines?.map((l, i) => (
        <div key={i} className="end-line">
          {l}
        </div>
      ))}
      {!info && (
        <div className="muted small">
          <span className="spinner" /> Finishing analysis…
        </div>
      )}
      <div className="end-actions">{info?.actions}</div>
    </div>
  );
}
