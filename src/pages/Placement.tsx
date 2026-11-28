import { useMemo, useState } from 'react';
import { GameView, type EndInfo } from '../components/GameView';
import { CALIBRATION_BOT } from '../lib/bots';
import { START_FEN, type FinishedGame, type GameSetup } from '../lib/useChessGame';
import { useStore } from '../state/store';
import { finalizeGame, newGameId } from '../lib/finish';
import { estimatePlacement } from '../lib/postgame';
import { navigate } from '../lib/router';
import { BotAvatar } from '../components/Avatar';

const LEVELS = [
  { label: 'Brand new', desc: 'I know how the pieces move', elo: 500 },
  { label: 'Casual', desc: 'I play sometimes online or with friends', elo: 900 },
  { label: 'Club player', desc: 'I know tactics and some openings', elo: 1400 },
  { label: 'Tournament', desc: 'I study and play rated events', elo: 1900 },
];

export function Placement() {
  const placement = useStore((s) => s.placement);
  const placed = useStore((s) => s.placed);
  const games = useStore((s) => s.games);
  const setPlacement = useStore((s) => s.setPlacement);
  const completePlacement = useStore((s) => s.completePlacement);
  const [setup, setSetup] = useState<GameSetup | null>(null);
  const [endInfo, setEndInfo] = useState<EndInfo | null>(null);
  const [result, setResult] = useState<ReturnType<typeof estimatePlacement> | null>(null);

  const placementGames = useMemo(() => games.filter((g) => placement.gameIds.includes(g.id)), [games, placement.gameIds]);
  const gameNo = placement.gameIds.length + 1;

  function begin(startElo: number) {
    setPlacement({ active: true, gameIds: [], startElo, botElo: Math.max(500, startElo + 100), estimate: undefined });
    setResult(null);
    startGame(Math.max(500, startElo + 100), 0);
  }

  function startGame(botElo: number, idx: number) {
    setEndInfo(null);
    setSetup({
      id: newGameId(),
      startFen: START_FEN,
      userColor: idx % 2 === 0 ? 'w' : 'b',
      bot: CALIBRATION_BOT,
      botElo,
      mode: 'placement',
      feedback: true,
      allowTakeback: false,
      timeControl: null,
      adaptive: true,
    });
  }

  function finishPlacement(ids: string[]) {
    const all = useStore.getState().games.filter((g) => ids.includes(g.id));
    const est = estimatePlacement(all);
    completePlacement(est.elo, { strengths: est.strengths, summary: est.summary, gameIds: ids });
    setResult(est);
    setSetup(null);
  }

  function onFinish(f: FinishedGame) {
    const rec = finalizeGame(f, false);
    const ids = [...useStore.getState().placement.gameIds, rec.id];
    setPlacement({ gameIds: ids, botElo: f.finalBotElo });
    const est = estimatePlacement(useStore.getState().games.filter((g) => ids.includes(g.id)));
    const lines = [`Accuracy: ${rec.accuracy.user.toFixed(1)}%`, `Calibration bot finished at ${f.finalBotElo} ELO.`, `Current estimate: ~${est.elo}`];
    setEndInfo({
      title: `Calibration game ${ids.length} complete`,
      lines,
      actions: (
        <>
          {ids.length < 3 && (
            <button className="btn btn-primary" onClick={() => startGame(f.finalBotElo, ids.length)}>
              Play game {ids.length + 1} of 3
            </button>
          )}
          <button className={ids.length >= 3 ? 'btn btn-primary' : 'btn'} onClick={() => finishPlacement(ids)}>
            {ids.length >= 3 ? 'See my rating' : 'Finish placement now'}
          </button>
        </>
      ),
    });
  }

  if (setup) {
    return (
      <div className="page-game">
        <GameView
          setup={setup}
          onFinish={onFinish}
          endInfo={endInfo}
          badge="CALIBRATION"
          userEloLabel={`${placement.estimate ?? placement.startElo}?`}
          showBotEloLive
          goalText={`Placement game ${Math.min(3, gameNo)} of 3 — Arthur adapts to your accuracy as you play. No takebacks.`}
        />
      </div>
    );
  }

  if (result || (placed && !placement.active)) {
    const est = result ?? { elo: placement.estimate ?? useStore.getState().elo, strengths: placement.strengths ?? {}, summary: placement.summary ?? [] };
    return (
      <div className="page">
        <div className="placement-result card glow">
          <div className="kicker">PLACEMENT COMPLETE</div>
          <div className="big-elo">{est.elo}</div>
          <div className="muted">Estimated starting rating</div>
          <div className="phase-bars">
            {(['opening', 'middlegame', 'endgame'] as const).map((ph) => {
              const v = est.strengths[ph];
              return (
                <div key={ph} className="phase-bar">
                  <span className="cap">{ph}</span>
                  <div className="bar">
                    <div className="bar-fill" style={{ width: `${v ?? 0}%`, background: v === undefined ? '#334155' : v >= 80 ? '#4ade80' : v >= 60 ? '#facc15' : '#f87171' }} />
                  </div>
                  <span className="val">{v === undefined ? 'n/a' : `${v.toFixed(0)}%`}</span>
                </div>
              );
            })}
          </div>
          <ul className="summary-list">
            {est.summary.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
          <div className="row gap">
            <button className="btn btn-primary" onClick={() => navigate('/')}>
              Open my training dashboard
            </button>
            <button className="btn" onClick={() => navigate('/course')}>
              🎓 Start the course at my level
            </button>
            <button className="btn" onClick={() => begin(est.elo)}>
              Redo placement
            </button>
          </div>
          {placementGames.length > 0 && (
            <div className="row gap wrap" style={{ marginTop: 12 }}>
              {placementGames.map((g, i) => (
                <a key={g.id} className="chip" href={`#/review/${g.id}`}>
                  Review game {i + 1} · {g.userResult}
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="hero card glow">
        <BotAvatar bot={CALIBRATION_BOT} size={96} />
        <div>
          <div className="kicker">ELO CALIBRATION</div>
          <h1>Find your starting rating</h1>
          <p className="muted">
            Play 1–3 games against Arthur, our adaptive calibration bot. Arthur watches your accuracy, blunder rate and tactical awareness and adjusts his strength mid-game. At the end you get an estimated rating and a breakdown of
            your opening, middlegame and endgame play.
          </p>
          {placement.active && placement.gameIds.length > 0 && (
            <div className="row gap">
              <button className="btn btn-primary" onClick={() => startGame(placement.botElo, placement.gameIds.length)}>
                Continue: game {placement.gameIds.length + 1} of 3
              </button>
              <button className="btn" onClick={() => finishPlacement(placement.gameIds)}>
                Finish with {placement.gameIds.length} game{placement.gameIds.length > 1 ? 's' : ''}
              </button>
            </div>
          )}
        </div>
      </div>
      <h3 className="section-title">How experienced are you?</h3>
      <div className="level-grid">
        {LEVELS.map((l) => (
          <button key={l.label} className="level-card" onClick={() => begin(l.elo)}>
            <div className="level-label">{l.label}</div>
            <div className="muted small">{l.desc}</div>
            <div className="chip">Arthur starts ≈ {l.elo + 100}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
