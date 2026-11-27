import { useStore } from '../state/store';
import type { GameRecord } from '../state/types';
import type { FinishedGame } from './useChessGame';
import { buildRecord, eloChange, extractPuzzles } from './postgame';

/** Persist a finished game: record + PGN, ELO update (if rated) and mistake puzzles. */
export function finalizeGame(f: FinishedGame, rated: boolean): GameRecord {
  const st = useStore.getState();
  let delta: number | undefined;
  if (rated) {
    const score = f.result.userResult === 'win' ? 1 : f.result.userResult === 'draw' ? 0.5 : 0;
    const ratedGames = st.games.filter((g) => g.mode === 'rated').length;
    delta = eloChange(st.elo, f.finalBotElo, score, ratedGames);
  }
  const rec = buildRecord(f, st.name, st.elo, delta);
  st.addGame(rec);
  if (delta !== undefined) st.applyElo(Math.max(100, st.elo + delta), `vs ${f.setup.bot.name}`);
  st.addPuzzles(extractPuzzles(rec));
  return rec;
}

export function newGameId() {
  return Math.random().toString(36).slice(2);
}
