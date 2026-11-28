import { useState } from 'react';
import { Chess, type Color } from 'chess.js';
import { OPENINGS } from '../data/openings';
import { ENDGAMES } from '../data/curriculum';
import { GameView, type EndInfo } from '../components/GameView';
import { Board } from '../components/Board';
import { useStore } from '../state/store';
import { BOTS, botForElo } from '../lib/bots';
import { finalizeGame, newGameId } from '../lib/finish';
import type { FinishedGame, GameSetup } from '../lib/useChessGame';
import { navigate } from '../lib/router';

export function Sparring({ query }: { query: URLSearchParams }) {
  const elo = useStore((s) => s.elo);
  const [tab, setTab] = useState<'openings' | 'endgames'>((query.get('tab') as 'openings') ?? 'openings');
  const [setup, setSetup] = useState<GameSetup | null>(null);
  const [endInfo, setEndInfo] = useState<EndInfo | null>(null);
  const [botElo, setBotElo] = useState(Math.round(elo / 100) * 100);
  const [side, setSide] = useState<Record<string, Color>>({});
  const [customFen, setCustomFen] = useState(query.get('fen') ?? '');
  const [fenError, setFenError] = useState('');

  function startCustom() {
    let fen: string;
    try {
      fen = new Chess(customFen.trim()).fen();
    } catch (e) {
      setFenError((e as Error).message);
      return;
    }
    setFenError('');
    setEndInfo(null);
    setSetup({
      id: newGameId(),
      startFen: fen,
      userColor: fen.split(' ')[1] as Color,
      bot: botForElo(botElo),
      botElo,
      mode: 'sparring',
      feedback: true,
      allowTakeback: true,
      timeControl: null,
    });
  }

  function startOpening(id: string) {
    const o = OPENINGS.find((x) => x.id === id)!;
    const c = new Chess();
    for (const m of o.moves) c.move(m);
    const userColor = side[id] ?? o.side;
    setEndInfo(null);
    setSetup({
      id: newGameId(),
      startFen: c.fen(),
      preMoves: o.moves,
      userColor,
      bot: botForElo(botElo),
      botElo,
      mode: 'sparring',
      feedback: true,
      allowTakeback: true,
      timeControl: null,
    });
  }

  function startEndgame(id: string, strong: boolean) {
    const e = ENDGAMES.find((x) => x.id === id)!;
    setEndInfo(null);
    setSetup({
      id: newGameId(),
      startFen: e.fen,
      userColor: e.side,
      bot: strong ? BOTS[BOTS.length - 1] : botForElo(botElo),
      botElo: strong ? 2500 : botElo,
      mode: 'sparring',
      feedback: true,
      allowTakeback: true,
      timeControl: null,
      goal: e.goal,
    });
  }

  function onFinish(f: FinishedGame) {
    const rec = finalizeGame(f, false);
    setEndInfo({
      lines: [`Accuracy: ${rec.accuracy.user.toFixed(1)}%`, f.result.goalMet ? 'Goal achieved!' : ''].filter(Boolean),
      actions: (
        <>
          <button className="btn btn-primary" onClick={() => navigate(`/review/${rec.id}`)}>
            Review
          </button>
          <button className="btn" onClick={() => setSetup(null)}>
            Back to sparring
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
            ← Sparring menu
          </button>
        </div>
        <GameView setup={setup} onFinish={onFinish} endInfo={endInfo} badge="SPARRING" goalText={setup.goal ? `Goal: ${setup.goal === 'draw' ? 'hold the draw' : setup.goal === 'mate' ? 'deliver checkmate' : 'convert to a win'}` : undefined} />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Opening &amp; Endgame Sparring</h1>
        <p className="muted">Start from an exact opening tabiya or theoretical endgame and play it out against a bot.</p>
      </div>
      <div className="row gap wrap" style={{ alignItems: 'center' }}>
        <div className="seg">
          <button className={tab === 'openings' ? 'on' : ''} onClick={() => setTab('openings')}>
            Openings
          </button>
          <button className={tab === 'endgames' ? 'on' : ''} onClick={() => setTab('endgames')}>
            Endgames
          </button>
        </div>
        <label className="muted small">Bot strength</label>
        <input type="range" min={400} max={2500} step={100} value={botElo} onChange={(e) => setBotElo(Number(e.target.value))} />
        <b>{botElo}</b>
      </div>
      {tab === 'openings' ? (
        <div className="spar-grid">
          {OPENINGS.map((o) => {
            const c = new Chess();
            for (const m of o.moves) c.move(m);
            const s = side[o.id] ?? o.side;
            return (
              <div key={o.id} className="spar-card card">
                <div className="mini-board">
                  <Board fen={c.fen()} orientation={s} movableColor={null} showCoords={false} />
                </div>
                <div className="spar-body">
                  <div className="row gap" style={{ justifyContent: 'space-between' }}>
                    <b>{o.name}</b>
                    <span className="chip">{o.eco}</span>
                  </div>
                  <div className="muted small mono">{o.moves.map((m, i) => (i % 2 === 0 ? `${i / 2 + 1}.${m}` : m)).join(' ')}</div>
                  <p className="small">{o.idea}</p>
                  <div className="row gap">
                    <div className="seg sm">
                      <button className={s === 'w' ? 'on' : ''} onClick={() => setSide({ ...side, [o.id]: 'w' })}>
                        White
                      </button>
                      <button className={s === 'b' ? 'on' : ''} onClick={() => setSide({ ...side, [o.id]: 'b' })}>
                        Black
                      </button>
                    </div>
                    <button className="btn btn-primary sm" onClick={() => startOpening(o.id)}>
                      Spar ▶
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <>
        <div className="card row gap wrap">
          <b>Custom position</b>
          <input className="grow mono" placeholder="Paste a FEN to play from (you take the side to move)" value={customFen} onChange={(e) => setCustomFen(e.target.value)} />
          <button className="btn btn-primary sm" disabled={!customFen.trim()} onClick={startCustom}>
            Play from FEN ▶
          </button>
          {fenError && <span className="red small">{fenError}</span>}
        </div>
        <div className="spar-grid">
          {ENDGAMES.map((e) => (
            <div key={e.id} className="spar-card card">
              <div className="mini-board">
                <Board fen={e.fen} orientation={e.side} movableColor={null} showCoords={false} />
              </div>
              <div className="spar-body">
                <b>{e.name}</b>
                <div className="chip">Goal: {e.goal}</div>
                <p className="small">{e.idea}</p>
                <div className="row gap">
                  <button className="btn btn-primary sm" onClick={() => startEndgame(e.id, true)}>
                    vs perfect defence
                  </button>
                  <button className="btn sm" onClick={() => startEndgame(e.id, false)}>
                    vs {botElo}
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
        </>
      )}
    </div>
  );
}
