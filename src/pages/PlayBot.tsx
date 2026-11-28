import { useEffect, useMemo, useState } from 'react';
import type { Color } from 'chess.js';
import { BOTS, botForElo, type Bot } from '../lib/bots';
import { BotAvatar } from '../components/Avatar';
import { GameView, type EndInfo } from '../components/GameView';
import { START_FEN, type FinishedGame, type GameSetup } from '../lib/useChessGame';
import { useStore } from '../state/store';
import { finalizeGame, newGameId } from '../lib/finish';
import { navigate } from '../lib/router';
import { TIERS } from '../data/curriculum';

export const TIME_CONTROLS: Record<string, { base: number; inc: number } | null> = {
  none: null,
  '10+0': { base: 600000, inc: 0 },
  '5+3': { base: 300000, inc: 3000 },
  '15+10': { base: 900000, inc: 10000 },
};

export function PlayBot({ query }: { query: URLSearchParams }) {
  const elo = useStore((s) => s.elo);
  const settings = useStore((s) => s.settings);
  const setSettings = useStore((s) => s.setSettings);
  const [botId, setBotId] = useState<string>(query.get('bot') ?? botForElo(elo).id);
  const [color, setColor] = useState<'w' | 'b' | 'random'>('w');
  const [setup, setSetup] = useState<GameSetup | null>(null);
  const [endInfo, setEndInfo] = useState<EndInfo | null>(null);

  useEffect(() => {
    const q = query.get('bot');
    if (q) {
      setBotId(q);
      setSetup(null);
    }
  }, [query]);

  const bot = BOTS.find((b) => b.id === botId) ?? BOTS[0];

  function start(b: Bot = bot, c: typeof color = color) {
    const userColor: Color = c === 'random' ? (Math.random() < 0.5 ? 'w' : 'b') : c;
    const training = settings.mode === 'training';
    setEndInfo(null);
    setSetup({
      id: newGameId(),
      startFen: START_FEN,
      userColor,
      bot: b,
      botElo: b.elo,
      mode: training ? 'training' : 'rated',
      feedback: training,
      allowTakeback: training,
      timeControl: training ? null : TIME_CONTROLS[settings.timeControl],
    });
  }

  function onFinish(f: FinishedGame) {
    const rated = f.setup.mode === 'rated';
    const rec = finalizeGame(f, rated);
    const lines = [`Accuracy: ${rec.accuracy.user.toFixed(1)}% (bot ${rec.accuracy.bot.toFixed(1)}%)`];
    if (rec.eloDelta !== undefined) lines.push(`Rating: ${rec.userElo} → ${rec.userElo + rec.eloDelta} (${rec.eloDelta >= 0 ? '+' : ''}${rec.eloDelta})`);
    else lines.push('Training game — rating unchanged.');
    const puzzles = rec.counts.mistake + rec.counts.blunder + (rec.retriedMistakes?.length ?? 0);
    if (puzzles) lines.push(`${puzzles} mistake${puzzles > 1 ? 's' : ''} added to your puzzle deck.`);
    setEndInfo({
      lines,
      actions: (
        <>
          <button className="btn btn-primary" onClick={() => navigate(`/review/${rec.id}`)}>
            Review game
          </button>
          <button className="btn" onClick={() => start(f.setup.bot, f.setup.userColor === 'w' ? 'b' : 'w')}>
            Rematch
          </button>
          <button className="btn" onClick={() => setSetup(null)}>
            New opponent
          </button>
        </>
      ),
    });
  }

  if (setup) {
    return (
      <div className="page-game">
        <GameView setup={setup} onFinish={onFinish} endInfo={endInfo} badge={setup.mode === 'rated' ? 'RATED' : 'TRAINING'} />
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-head">
        <h1>Play a Bot</h1>
        <p className="muted">22 human-like opponents from 400 to 2500. Lower-rated bots make realistic, plausible mistakes rather than random blunders.</p>
      </div>
      <div className="setup-grid">
        <div className="card">
          <div className="card-title">Selected opponent</div>
          <div className="selected-bot">
            <BotAvatar bot={bot} size={84} />
            <div>
              <h2>{bot.name}</h2>
              <div className="chip chip-mint">{bot.elo} ELO · {bot.tier}</div>
              <p className="muted">{bot.blurb}</p>
              <div className="muted small">Style: {bot.style}</div>
            </div>
          </div>
          <div className="form-row">
            <label>Mode</label>
            <div className="seg">
              <button className={settings.mode === 'training' ? 'on' : ''} onClick={() => setSettings({ mode: 'training' })}>
                Training
              </button>
              <button className={settings.mode === 'rated' ? 'on' : ''} onClick={() => setSettings({ mode: 'rated' })}>
                Rated Match
              </button>
            </div>
          </div>
          <p className="muted small">
            {settings.mode === 'training'
              ? 'Live coach feedback, eval bar, hints and takebacks. Rating is not affected.'
              : 'Tournament conditions: no feedback, no takebacks. Your rating changes. Full analysis in the post-game review.'}
          </p>
          <div className="form-row">
            <label>Play as</label>
            <div className="seg">
              {(['w', 'random', 'b'] as const).map((c) => (
                <button key={c} className={color === c ? 'on' : ''} onClick={() => setColor(c)}>
                  {c === 'w' ? 'White' : c === 'b' ? 'Black' : 'Random'}
                </button>
              ))}
            </div>
          </div>
          {settings.mode === 'rated' && (
            <div className="form-row">
              <label>Clock</label>
              <div className="seg">
                {Object.keys(TIME_CONTROLS).map((t) => (
                  <button key={t} className={settings.timeControl === t ? 'on' : ''} onClick={() => setSettings({ timeControl: t as typeof settings.timeControl })}>
                    {t === 'none' ? 'None' : t}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button className="btn btn-primary big" onClick={() => start()}>
            ▶ Start game
          </button>
        </div>
        <div className="bot-groups">
          {TIERS.map((t) => (
            <BotGroup key={t.id} title={`${t.name} · ${t.range}`} color={t.color} bots={BOTS.filter((b) => b.elo >= t.min && b.elo < t.max)} selected={botId} onPick={setBotId} />
          ))}
        </div>
      </div>
    </div>
  );
}

function BotGroup({ title, bots, selected, onPick, color }: { title: string; bots: Bot[]; selected: string; onPick: (id: string) => void; color: string }) {
  const sorted = useMemo(() => [...bots].sort((a, b) => a.elo - b.elo), [bots]);
  return (
    <div className="bot-group">
      <div className="bot-group-title" style={{ color }}>
        {title}
      </div>
      <div className="bot-grid">
        {sorted.map((b) => (
          <button key={b.id} className={`bot-tile ${selected === b.id ? 'active' : ''}`} onClick={() => onPick(b.id)}>
            <BotAvatar bot={b} size={44} />
            <div>
              <div className="bot-tile-name">{b.name}</div>
              <div className="muted small">{b.elo} · {b.tier}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
