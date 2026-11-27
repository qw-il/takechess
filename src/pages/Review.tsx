import { useEffect, useMemo, useState } from 'react';
import { Chess, type Color, type Square } from 'chess.js';
import { useStore } from '../state/store';
import { Board, type Arrow, type MarkTone } from '../components/Board';
import { EvalGraph } from '../components/Charts';
import { ClassBadge, EvalBar, MoveList } from '../components/GameParts';
import { CLASS_META, type MoveClass } from '../lib/evaluation';
import { keyMoments, countClasses } from '../lib/postgame';
import { navigate } from '../lib/router';

export function Review({ id }: { id?: string }) {
  const games = useStore((s) => s.games);
  const showCoords = useStore((s) => s.settings.showCoordinates);
  const game = games.find((g) => g.id === id) ?? (id ? undefined : games[0]);
  const [ply, setPly] = useState(-1);
  const [orientation, setOrientation] = useState<Color>(game?.userColor ?? 'w');

  useEffect(() => {
    setPly(-1);
    if (game) setOrientation(game.userColor);
  }, [game?.id]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!game) return;
      if (e.key === 'ArrowLeft') setPly((p) => Math.max(-1, p - 1));
      if (e.key === 'ArrowRight') setPly((p) => Math.min(game.moves.length - 1, p + 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game]);

  const moments = useMemo(() => (game ? keyMoments(game.moves) : []), [game]);

  if (!game) {
    return (
      <div className="page">
        <div className="page-head">
          <h1>Game Review</h1>
        </div>
        {games.length ? (
          <GameList />
        ) : (
          <div className="card empty-state">
            <p>No games yet.</p>
            <button className="btn btn-primary" onClick={() => navigate('/play')}>
              Play a game
            </button>
          </div>
        )}
      </div>
    );
  }

  const m = ply >= 0 ? game.moves[ply] : null;
  const fen = m ? m.fenAfter : game.startFen;
  const marks: Partial<Record<Square, MarkTone>> = {};
  const arrows: Arrow[] = [];
  if (m?.cls) {
    const to = m.uci.slice(2, 4) as Square;
    if (m.cls === 'brilliant' || m.cls === 'great') marks[to] = 'gold';
    else if (m.cls === 'blunder') marks[to] = 'red';
    else if (m.cls === 'mistake') marks[to] = 'orange';
    if (m.bestUci && m.bestUci !== m.uci) arrows.push({ from: m.bestUci.slice(0, 2) as Square, to: m.bestUci.slice(2, 4) as Square, color: '#4ade80' });
  }
  const evalW = m?.evalAfter !== undefined ? { cp: m.evalAfter, mate: null } : { cp: 0, mate: null };
  const user = countClasses(game.moves, true);
  const bot = countClasses(game.moves, false);
  const order: MoveClass[] = ['brilliant', 'great', 'best', 'good', 'book', 'inaccuracy', 'mistake', 'blunder'];

  return (
    <div className="page review-page">
      <div className="review-head">
        <div>
          <h1>
            Game Review <span className={`result-chip ${game.userResult}`}>{game.userResult.toUpperCase()}</span>
          </h1>
          <div className="muted">
            vs {game.botName} ({game.botElo}) · {game.mode} · {game.termination} · {new Date(game.date).toLocaleString()}
            {game.opening && <> · {game.opening}</>}
          </div>
        </div>
        <div className="row gap">
          <button
            className="btn sm"
            onClick={() => {
              navigator.clipboard?.writeText(game.pgn);
            }}
          >
            Copy PGN
          </button>
          <button
            className="btn sm"
            onClick={() => {
              const blob = new Blob([game.pgn], { type: 'application/x-chess-pgn' });
              const a = document.createElement('a');
              a.href = URL.createObjectURL(blob);
              a.download = `chess-ascent-${game.id}.pgn`;
              a.click();
            }}
          >
            Download PGN
          </button>
        </div>
      </div>

      <div className="review-layout">
        <div>
          <div className="board-row">
            <EvalBar evalWhite={evalW} orientation={orientation} />
            <Board fen={fen} orientation={orientation} movableColor={null} lastMove={m ? { from: m.uci.slice(0, 2) as Square, to: m.uci.slice(2, 4) as Square } : null} marks={marks} arrows={arrows} showCoords={showCoords} />
          </div>
          <div className="controls">
            <button className="btn icon" onClick={() => setPly(-1)}>
              ⏮
            </button>
            <button className="btn icon" onClick={() => setPly((p) => Math.max(-1, p - 1))}>
              ‹
            </button>
            <button className="btn icon" onClick={() => setPly((p) => Math.min(game.moves.length - 1, p + 1))}>
              ›
            </button>
            <button className="btn icon" onClick={() => setPly(game.moves.length - 1)}>
              ⏭
            </button>
            <button className="btn icon" onClick={() => setOrientation((o) => (o === 'w' ? 'b' : 'w'))}>
              ⇅
            </button>
          </div>
          {m && (
            <div className={`review-explain card tone-border-${m.cls ? CLASS_META[m.cls].tone : 'slate'}`}>
              <div className="row gap" style={{ alignItems: 'center' }}>
                <ClassBadge cls={m.cls} />
                <b>
                  {Math.floor(m.ply / 2) + 1}
                  {m.color === 'w' ? '.' : '...'} {m.san}
                </b>
                {m.cls && <span style={{ color: CLASS_META[m.cls].color }}>{CLASS_META[m.cls].label}</span>}
                <span className="muted">{m.evalText}</span>
                {!m.byUser && <span className="chip">bot</span>}
              </div>
              <p>{m.explanation}</p>
              {m.bestSan && m.bestSan !== m.san && (
                <div className="small">
                  <span className="muted">Best line: </span>
                  <b className="mint">{m.bestPvSan?.join(' ')}</b>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="review-side">
          <div className="card">
            <div className="acc-row">
              <div className="acc">
                <div className="acc-val">{game.accuracy.user.toFixed(1)}%</div>
                <div className="muted small">Your accuracy</div>
              </div>
              <div className="acc">
                <div className="acc-val dim">{game.accuracy.bot.toFixed(1)}%</div>
                <div className="muted small">{game.botName}</div>
              </div>
              {game.eloDelta !== undefined && (
                <div className="acc">
                  <div className={`acc-val ${game.eloDelta >= 0 ? 'mint' : 'red'}`}>
                    {game.eloDelta >= 0 ? '+' : ''}
                    {game.eloDelta}
                  </div>
                  <div className="muted small">ELO</div>
                </div>
              )}
            </div>
            <EvalGraph moves={game.moves} current={ply >= 0 ? ply : null} onSelect={setPly} />
          </div>

          <div className="card">
            <div className="card-title">Key Moments</div>
            {moments.length === 0 && <div className="muted small">A smooth game — no major turning points.</div>}
            <div className="moments">
              {moments.map((k, i) => (
                <button key={k.ply} className={`moment ${ply === k.ply ? 'active' : ''}`} onClick={() => setPly(k.ply)}>
                  <span className="moment-n">{i + 1}</span>
                  <ClassBadge cls={k.cls} small />
                  <span>
                    <b>
                      {Math.floor(k.ply / 2) + 1}
                      {k.color === 'w' ? '.' : '...'} {k.san}
                    </b>{' '}
                    <span className="muted small">{k.byUser ? 'you' : game.botName}</span>
                    <div className="muted small clamp2">{k.explanation}</div>
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="card-title">Move quality</div>
            <table className="cls-table">
              <thead>
                <tr>
                  <th />
                  <th>You</th>
                  <th>{game.botName}</th>
                </tr>
              </thead>
              <tbody>
                {order.map((c) => (
                  <tr key={c}>
                    <td>
                      <ClassBadge cls={c} small /> {CLASS_META[c].label}
                    </td>
                    <td>{user[c]}</td>
                    <td className="muted">{bot[c]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <div className="card-title">Moves</div>
            <MoveList moves={game.moves} viewPly={ply} onSelect={(p) => setPly(p ?? -1)} showClasses startColor={new Chess(game.startFen).turn()} startPly={Number(game.startFen.split(' ')[5] ?? 1) - 1} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function GameList({ limit }: { limit?: number }) {
  const games = useStore((s) => s.games);
  const list = limit ? games.slice(0, limit) : games;
  return (
    <div className="game-list">
      {list.map((g) => (
        <a key={g.id} className="game-row" href={`#/review/${g.id}`}>
          <span className={`result-dot ${g.userResult}`} />
          <span className="grow">
            vs <b>{g.botName}</b> <span className="muted">({g.botElo})</span>
            <div className="muted small">
              {g.mode} · {g.opening ?? 'Custom start'} · {new Date(g.date).toLocaleDateString()}
            </div>
          </span>
          <span className="small">{g.accuracy.user.toFixed(0)}%</span>
          {g.eloDelta !== undefined && <span className={`small ${g.eloDelta >= 0 ? 'mint' : 'red'}`}>{g.eloDelta >= 0 ? '+' : ''}{g.eloDelta}</span>}
        </a>
      ))}
    </div>
  );
}
