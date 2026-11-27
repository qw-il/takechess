import { useMemo } from 'react';
import { useStore } from '../state/store';
import { EloChart, Radar, Sparkline } from '../components/Charts';
import { weaknessRadar, weaknessCounts, TAG_LABEL } from '../lib/postgame';
import { GameList } from './Review';
import { tierLabel } from '../lib/bots';
import type { Phase, WeaknessTag } from '../lib/coach';
import { LESSONS } from '../data/curriculum';
import { navigate } from '../lib/router';

const TAG_LESSON: Partial<Record<WeaknessTag, string>> = {
  hanging: 'piece-safety',
  missedTactic: 'forks',
  kingSafety: 'basic-mates',
  opening: 'opening-principles',
  endgame: 'opposition',
  middlegame: 'calculation',
};

export function Stats() {
  const games = useStore((s) => s.games);
  const history = useStore((s) => s.eloHistory);
  const elo = useStore((s) => s.elo);
  const radar = useMemo(() => weaknessRadar(games), [games]);
  const counts = useMemo(() => weaknessCounts(games.slice(0, 20)), [games]);

  const phaseTrend = useMemo(() => {
    const out: Record<Phase, number[]> = { opening: [], middlegame: [], endgame: [] };
    for (const g of [...games].reverse()) for (const ph of Object.keys(out) as Phase[]) if (g.phaseAccuracy[ph] !== undefined) out[ph].push(g.phaseAccuracy[ph]!);
    return out;
  }, [games]);

  const accTrend = [...games].reverse().map((g) => g.accuracy.user);
  const wins = games.filter((g) => g.userResult === 'win').length;
  const losses = games.filter((g) => g.userResult === 'loss').length;
  const draws = games.filter((g) => g.userResult === 'draw').length;
  const peak = Math.max(elo, ...history.map((h) => h.elo));
  const topWeak = (Object.entries(counts) as [WeaknessTag, number][]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 3);

  return (
    <div className="page">
      <div className="page-head">
        <h1>Progress Stats</h1>
      </div>
      <div className="kpis">
        <div className="kpi card">
          <span className="muted small">Rating</span>
          <b>{elo}</b>
          <span className="small mint">{tierLabel(elo)}</span>
        </div>
        <div className="kpi card">
          <span className="muted small">Peak</span>
          <b>{peak}</b>
        </div>
        <div className="kpi card">
          <span className="muted small">Games</span>
          <b>{games.length}</b>
          <span className="small muted">
            {wins}W · {draws}D · {losses}L
          </span>
        </div>
        <div className="kpi card">
          <span className="muted small">Avg accuracy (last 10)</span>
          <b>{accTrend.length ? (accTrend.slice(-10).reduce((a, b) => a + b, 0) / Math.min(10, accTrend.length)).toFixed(1) + '%' : '—'}</b>
          <Sparkline values={accTrend.slice(-20)} />
        </div>
      </div>

      <div className="stats-grid">
        <div className="card">
          <div className="card-title">ELO over time</div>
          <EloChart history={history} current={elo} height={220} />
        </div>
        <div className="card">
          <div className="card-title">Weakness radar</div>
          {games.length ? <Radar data={radar} /> : <div className="muted small">Play a few games to build your profile.</div>}
          <div className="muted small">Higher = stronger. Based on your last 20 games.</div>
        </div>
        <div className="card">
          <div className="card-title">Accuracy by game phase</div>
          {(['opening', 'middlegame', 'endgame'] as Phase[]).map((ph) => {
            const v = phaseTrend[ph];
            const avg = v.length ? v.slice(-10).reduce((a, b) => a + b, 0) / Math.min(10, v.length) : null;
            return (
              <div key={ph} className="phase-trend">
                <span className="cap">{ph}</span>
                <Sparkline values={v.slice(-20)} width={140} color={ph === 'opening' ? '#818cf8' : ph === 'middlegame' ? '#38bdf8' : '#4ade80'} />
                <b>{avg === null ? '—' : avg.toFixed(0) + '%'}</b>
              </div>
            );
          })}
        </div>
        <div className="card">
          <div className="card-title">Recommended focus</div>
          {topWeak.length === 0 && <div className="muted small">No recurring weaknesses detected yet.</div>}
          {topWeak.map(([t, n]) => {
            const lesson = LESSONS.find((l) => l.id === TAG_LESSON[t]);
            return (
              <div key={t} className="focus-row">
                <span>
                  <b>{TAG_LABEL[t]}</b> <span className="muted small">· {n} errors</span>
                </span>
                {lesson && (
                  <button className="btn sm" onClick={() => navigate(`/lesson/${lesson.id}`)}>
                    {lesson.title} →
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      <h3 className="section-title">Game history</h3>
      {games.length ? <GameList /> : <div className="muted">No games yet.</div>}
    </div>
  );
}
