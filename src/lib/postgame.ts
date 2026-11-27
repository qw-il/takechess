import { Chess } from 'chess.js';
import { gameAccuracy, eloFromAccuracy, type MoveClass } from './evaluation';
import { uciToMove, type Phase, type WeaknessTag } from './coach';
import { detectOpening } from '../data/openings';
import type { FinishedGame } from './useChessGame';
import type { GameRecord, MoveRecord, Puzzle } from '../state/types';
import { uid } from '../state/store';

export function emptyCounts(): Record<MoveClass, number> {
  return { brilliant: 0, great: 0, best: 0, good: 0, book: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
}

export function countClasses(moves: MoveRecord[], byUser = true) {
  const c = emptyCounts();
  for (const m of moves) if (m.byUser === byUser && m.cls) c[m.cls]++;
  return c;
}

export function phaseAccuracy(moves: MoveRecord[]): Partial<Record<Phase, number>> {
  const out: Partial<Record<Phase, number>> = {};
  for (const ph of ['opening', 'middlegame', 'endgame'] as Phase[]) {
    const accs = moves.filter((m) => m.byUser && m.phase === ph && m.accuracy !== undefined).map((m) => m.accuracy!);
    if (accs.length >= 2) out[ph] = gameAccuracy(accs);
  }
  return out;
}

export function buildPgn(f: FinishedGame, userName: string): string {
  const c = new Chess(f.setup.startFen);
  for (const m of f.moves) c.move(uciToMove(m.uci));
  const white = f.setup.userColor === 'w' ? userName : `${f.setup.bot.name} (${f.finalBotElo})`;
  const black = f.setup.userColor === 'b' ? userName : `${f.setup.bot.name} (${f.finalBotElo})`;
  c.setHeader('Event', `Chess Ascent ${f.setup.mode}`);
  c.setHeader('Site', 'Chess Ascent');
  c.setHeader('Date', new Date().toISOString().slice(0, 10).replace(/-/g, '.'));
  c.setHeader('White', white);
  c.setHeader('Black', black);
  c.setHeader('Result', f.result.result);
  c.setHeader('Termination', f.result.reason);
  if (f.setup.startFen !== 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1') {
    c.setHeader('SetUp', '1');
    c.setHeader('FEN', f.setup.startFen);
  }
  return c.pgn();
}

/** Standard Elo expectation. */
export function expected(a: number, b: number) {
  return 1 / (1 + Math.pow(10, (b - a) / 400));
}

export function eloChange(userElo: number, botElo: number, score: number, games: number) {
  const k = games < 10 ? 40 : games < 30 ? 32 : 24;
  return Math.round(k * (score - expected(userElo, botElo)));
}

export function buildRecord(f: FinishedGame, userName: string, userElo: number, eloDelta?: number): GameRecord {
  const userAccs = f.moves.filter((m) => m.byUser && m.accuracy !== undefined).map((m) => m.accuracy!);
  const botAccs = f.moves.filter((m) => !m.byUser && m.accuracy !== undefined).map((m) => m.accuracy!);
  const op = detectOpening([...(f.setup.preMoves ?? []), ...f.moves.map((m) => m.san)]);
  return {
    id: uid(),
    date: Date.now(),
    mode: f.setup.mode,
    pgn: buildPgn(f, userName),
    startFen: f.setup.startFen,
    userColor: f.setup.userColor,
    botId: f.setup.bot.id,
    botName: f.setup.bot.name,
    botElo: f.finalBotElo,
    userElo,
    eloDelta,
    result: f.result.result,
    userResult: f.result.userResult,
    termination: f.result.reason,
    moves: f.moves,
    accuracy: { user: gameAccuracy(userAccs), bot: gameAccuracy(botAccs) },
    phaseAccuracy: phaseAccuracy(f.moves),
    opening: op?.name,
    counts: countClasses(f.moves),
    retriedMistakes: f.retracted,
  };
}

export function extractPuzzles(rec: GameRecord): Puzzle[] {
  const src = [...rec.moves.filter((m) => m.byUser), ...(rec.retriedMistakes ?? [])];
  const out: Puzzle[] = [];
  const seen = new Set<string>();
  for (const m of src) {
    if (!m.cls || (m.cls !== 'mistake' && m.cls !== 'blunder') || !m.bestUci || seen.has(m.fenBefore)) continue;
    seen.add(m.fenBefore);
    out.push({
      id: uid(),
      gameId: rec.id,
      fen: m.fenBefore,
      bestUci: m.bestUci,
      bestSan: m.bestSan ?? m.bestUci,
      playedSan: m.san,
      cls: m.cls,
      explanation: m.explanation ?? '',
      tags: m.tags ?? [],
      created: Date.now(),
      box: 0,
      due: Date.now(),
      attempts: 0,
      successes: 0,
    });
  }
  return out;
}

/** Turning points: biggest win-probability swings in the game. */
export function keyMoments(moves: MoveRecord[], n = 5): MoveRecord[] {
  const wp = (cp: number | undefined) => 1 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp ?? 0))));
  const scored = moves
    .filter((m) => m.evalAfter !== undefined && m.evalBefore !== undefined)
    .map((m) => ({ m, swing: Math.abs(wp(m.evalAfter) - wp(m.evalBefore)) }))
    .filter((x) => x.swing > 0.08 || (x.m.cls && ['brilliant', 'great', 'blunder', 'mistake'].includes(x.m.cls)));
  scored.sort((a, b) => b.swing - a.swing);
  return scored
    .slice(0, n)
    .map((x) => x.m)
    .sort((a, b) => a.ply - b.ply);
}

/** Placement estimate combining performance rating with move accuracy. */
export function estimatePlacement(games: GameRecord[]): { elo: number; strengths: Partial<Record<Phase, number>>; summary: string[] } {
  if (!games.length) return { elo: 800, strengths: {}, summary: [] };
  let perfSum = 0;
  for (const g of games) {
    const score = g.userResult === 'win' ? 1 : g.userResult === 'draw' ? 0.5 : 0;
    perfSum += g.botElo + 400 * (2 * score - 1) * 0.75;
  }
  const perf = perfSum / games.length;
  const accs = games.map((g) => g.accuracy.user).filter((a) => a > 0);
  const accElo = accs.length ? eloFromAccuracy(accs.reduce((a, b) => a + b, 0) / accs.length) : perf;
  const allMoves = games.flatMap((g) => g.moves.filter((m) => m.byUser));
  const blunderRate = allMoves.length ? allMoves.filter((m) => m.cls === 'blunder').length / allMoves.length : 0;
  let elo = perf * 0.5 + accElo * 0.5 - blunderRate * 400;
  elo = Math.round(Math.max(400, Math.min(2500, elo)) / 25) * 25;

  const strengths = phaseAccuracy(allMoves);
  const summary: string[] = [];
  const entries = Object.entries(strengths) as [Phase, number][];
  if (entries.length) {
    entries.sort((a, b) => b[1] - a[1]);
    summary.push(`Strongest phase: ${entries[0][0]} (${entries[0][1].toFixed(0)}% accuracy).`);
    if (entries.length > 1) summary.push(`Needs work: ${entries[entries.length - 1][0]} (${entries[entries.length - 1][1].toFixed(0)}% accuracy).`);
  }
  const tagCounts = weaknessCounts(games);
  const topTag = Object.entries(tagCounts)
    .filter(([k]) => !['opening', 'middlegame', 'endgame'].includes(k))
    .sort((a, b) => b[1] - a[1])[0];
  if (topTag && topTag[1] > 0) summary.push(`Most common error: ${TAG_LABEL[topTag[0] as WeaknessTag].toLowerCase()}.`);
  summary.push(`Blunder rate: ${(blunderRate * 100).toFixed(1)}% of moves.`);
  return { elo, strengths, summary };
}

export const TAG_LABEL: Record<WeaknessTag, string> = {
  hanging: 'Hanging Pieces',
  missedTactic: 'Missed Tactics',
  kingSafety: 'King Safety',
  opening: 'Opening',
  middlegame: 'Middlegame',
  endgame: 'Endgame',
  timeTrouble: 'Time Trouble',
};

export function weaknessCounts(games: GameRecord[]): Record<WeaknessTag, number> {
  const out: Record<WeaknessTag, number> = { hanging: 0, missedTactic: 0, kingSafety: 0, opening: 0, middlegame: 0, endgame: 0, timeTrouble: 0 };
  for (const g of games) for (const m of [...g.moves, ...(g.retriedMistakes ?? [])]) if (m.byUser && m.cls && ['inaccuracy', 'mistake', 'blunder'].includes(m.cls)) for (const t of m.tags ?? []) out[t]++;
  return out;
}

/** Radar scores 0..100 (higher = stronger) per weakness axis. */
export function weaknessRadar(games: GameRecord[]): { axis: string; value: number }[] {
  const recent = games.slice(0, 20);
  const userMoves = recent.flatMap((g) => g.moves.filter((m) => m.byUser));
  const n = Math.max(1, userMoves.length);
  const counts = weaknessCounts(recent);
  const timed = userMoves.filter((m) => m.lowClock).length;
  // Bayesian-smoothed error rate so a couple of games don't swing the radar to extremes.
  const score = (errors: number, scale: number) => Math.round(Math.max(5, Math.min(100, 100 - (errors / (n + 30)) * scale)));
  const phase = phaseAccuracy(userMoves);
  return [
    { axis: 'Hanging Pieces', value: score(counts.hanging, 700) },
    { axis: 'Missed Tactics', value: score(counts.missedTactic, 700) },
    { axis: 'King Safety', value: score(counts.kingSafety, 700) },
    { axis: 'Time Trouble', value: timed ? score(counts.timeTrouble, 700 * Math.min(4, n / timed)) : 90 },
    { axis: 'Opening', value: Math.round(phase.opening ?? 70) },
    { axis: 'Endgame', value: Math.round(phase.endgame ?? 70) },
  ];
}
