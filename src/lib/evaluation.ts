import type { AnalysisResult, EngineLine } from '../engine/engine';

/** A position evaluation from White's point of view. */
export interface Eval {
  cp: number | null;
  mate: number | null;
}

export type MoveClass = 'brilliant' | 'great' | 'best' | 'good' | 'inaccuracy' | 'mistake' | 'blunder' | 'book';

export const CLASS_META: Record<MoveClass, { label: string; color: string; icon: string; tone: 'gold' | 'mint' | 'cyan' | 'yellow' | 'orange' | 'red' | 'slate' }> = {
  brilliant: { label: 'Brilliant', color: '#22d3ee', icon: '!!', tone: 'cyan' },
  great: { label: 'Great Move', color: '#fbbf24', icon: '!', tone: 'gold' },
  best: { label: 'Best Move', color: '#4ade80', icon: '★', tone: 'mint' },
  good: { label: 'Good', color: '#86efac', icon: '✓', tone: 'mint' },
  book: { label: 'Book', color: '#a5b4c4', icon: '📖', tone: 'slate' },
  inaccuracy: { label: 'Inaccuracy', color: '#facc15', icon: '?!', tone: 'yellow' },
  mistake: { label: 'Mistake', color: '#fb923c', icon: '?', tone: 'orange' },
  blunder: { label: 'Blunder', color: '#f87171', icon: '??', tone: 'red' },
};

/** Convert an engine line (side-to-move perspective) to a White-perspective eval. */
export function lineToWhiteEval(line: EngineLine | undefined, sideToMove: 'w' | 'b'): Eval {
  if (!line) return { cp: 0, mate: null };
  const s = sideToMove === 'w' ? 1 : -1;
  return {
    cp: line.cp === null ? null : line.cp * s,
    mate: line.mate === null ? null : line.mate * s,
  };
}

export function resultEval(r: AnalysisResult | undefined, fen: string): Eval {
  const stm = fen.split(' ')[1] as 'w' | 'b';
  if (!r || !r.lines.length) return { cp: 0, mate: null };
  return lineToWhiteEval(r.lines[0], stm);
}

/** Centipawn-ish number for graphs/bars, mates mapped to ±(10000 - distance). */
export function evalToCp(e: Eval): number {
  if (e.mate !== null) {
    if (e.mate === 0) return 0;
    return e.mate > 0 ? 10000 - e.mate * 10 : -10000 - e.mate * 10;
  }
  return e.cp ?? 0;
}

/** Win probability (0..1) for White, logistic model used by Lichess. */
export function winProb(e: Eval): number {
  if (e.mate !== null) {
    if (e.mate === 0) return 0.5;
    return e.mate > 0 ? 1 : 0;
  }
  const cp = Math.max(-1500, Math.min(1500, e.cp ?? 0));
  return 1 / (1 + Math.exp(-0.00368208 * cp));
}

export function formatEval(e: Eval): string {
  if (e.mate !== null) return e.mate === 0 ? '#' : `${e.mate > 0 ? '' : '-'}M${Math.abs(e.mate)}`;
  if (Math.abs(e.cp ?? 0) >= MATED_CP) return (e.cp ?? 0) > 0 ? '1-0' : '0-1';
  const v = (e.cp ?? 0) / 100;
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
}

/** Per-move accuracy from win-probability drop (Lichess formula), 0..100. */
export function moveAccuracy(wpBeforeMover: number, wpAfterMover: number): number {
  const drop = Math.max(0, (wpBeforeMover - wpAfterMover) * 100);
  const acc = 103.1668 * Math.exp(-0.04354 * drop) - 3.1669;
  return Math.max(0, Math.min(100, acc));
}

export interface ClassifyInput {
  /** Analysis of the position before the move (mover to move). */
  before: AnalysisResult;
  /** Analysis of the position after the move (opponent to move). */
  after: AnalysisResult;
  moveUci: string;
  mover: 'w' | 'b';
  /** Material balance from mover's perspective before / after the move (and opponent's best reply). */
  sacrificed: boolean;
  ply: number;
  isBook: boolean;
}

export interface ClassifyOutput {
  cls: MoveClass;
  wpBefore: number; // mover perspective
  wpAfter: number; // mover perspective
  accuracy: number;
  evalBefore: Eval; // white perspective
  evalAfter: Eval; // white perspective
  bestUci: string | null;
  cpLoss: number;
}

export function classifyMove(i: ClassifyInput): ClassifyOutput {
  const fenBefore = i.before.fen;
  const fenAfter = i.after.fen;
  const evalBefore = resultEval(i.before, fenBefore);
  const evalAfter = resultEval(i.after, fenAfter);
  const sign = i.mover === 'w' ? 1 : -1;
  const toMover = (wp: number) => (i.mover === 'w' ? wp : 1 - wp);
  const wpBefore = toMover(winProb(evalBefore));
  const wpAfter = toMover(winProb(evalAfter));
  const bestUci = i.before.lines[0]?.move ?? i.before.bestmove;
  const isBest = bestUci === i.moveUci;
  const drop = wpBefore - wpAfter;
  const cpLoss = Math.max(0, sign * (evalToCp(evalBefore) - evalToCp(evalAfter)));
  const accuracy = moveAccuracy(wpBefore, wpAfter);

  let cls: MoveClass;
  if (i.isBook) cls = 'book';
  else if (isBest || drop < 0.02) {
    cls = isBest ? 'best' : 'good';
    // Was it the only good move? (big gap to the second line)
    const second = i.before.lines[1];
    if (second && (isBest || drop < 0.01)) {
      const stm = fenBefore.split(' ')[1] as 'w' | 'b';
      const wpSecond = toMover(winProb(lineToWhiteEval(second, stm)));
      const gap = wpBefore - wpSecond;
      if (gap > 0.15 && wpAfter > 0.45) cls = i.sacrificed && wpAfter > 0.55 ? 'brilliant' : 'great';
      else if (i.sacrificed && wpAfter > 0.6 && gap > 0.05) cls = 'brilliant';
    }
  } else if (drop < 0.05) cls = 'good';
  else if (drop < 0.1) cls = 'inaccuracy';
  else if (drop < 0.2) cls = 'mistake';
  else cls = 'blunder';

  // Missing a forced mate while still winning comfortably is not a blunder.
  if ((cls === 'mistake' || cls === 'blunder') && wpAfter > 0.9) cls = 'inaccuracy';

  return { cls, wpBefore, wpAfter, accuracy, evalBefore, evalAfter, bestUci, cpLoss };
}

/** Synthetic analysis for game-over positions (engines return no lines there). */
export function terminalResult(fen: string, mated: boolean): AnalysisResult {
  return {
    fen,
    bestmove: null,
    depth: 99,
    lines: [{ move: '', pv: [], cp: mated ? -MATED_CP : 0, mate: null, depth: 99 }],
  };
}
export const MATED_CP = 100000;

export function gameAccuracy(accs: number[]): number {
  if (!accs.length) return 0;
  // Blend arithmetic and harmonic means so a single blunder hurts, like human perception.
  const mean = accs.reduce((a, b) => a + b, 0) / accs.length;
  const harm = accs.length / accs.reduce((a, b) => a + 1 / Math.max(1, b), 0);
  return Math.round(((mean + harm) / 2) * 10) / 10;
}

/** Approximate rating from average centipawn loss (clamped), used by calibration. */
export function eloFromAcpl(acpl: number): number {
  const elo = 3100 * Math.exp(-0.0125 * acpl) - 200;
  return Math.round(Math.max(400, Math.min(2600, elo)));
}

export function eloFromAccuracy(acc: number): number {
  // Rough mapping: 50% ≈ 500, 70% ≈ 1100, 80% ≈ 1550, 90% ≈ 2100, 95% ≈ 2500
  const pts: [number, number][] = [
    [0, 300],
    [50, 500],
    [60, 800],
    [70, 1100],
    [80, 1550],
    [88, 1950],
    [92, 2250],
    [96, 2550],
    [100, 2800],
  ];
  for (let k = 1; k < pts.length; k++) {
    if (acc <= pts[k][0]) {
      const [a0, e0] = pts[k - 1];
      const [a1, e1] = pts[k];
      return Math.round(e0 + ((acc - a0) / (a1 - a0)) * (e1 - e0));
    }
  }
  return 2800;
}
