import { Chess, type Square, type PieceSymbol, type Color, type Move } from 'chess.js';
import type { MoveClass } from './evaluation';

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
export const PIECE_NAME: Record<PieceSymbol, string> = {
  p: 'pawn',
  n: 'knight',
  b: 'bishop',
  r: 'rook',
  q: 'queen',
  k: 'king',
};

export type WeaknessTag = 'hanging' | 'missedTactic' | 'kingSafety' | 'opening' | 'middlegame' | 'endgame' | 'timeTrouble';

export type Phase = 'opening' | 'middlegame' | 'endgame';

const opp = (c: Color): Color => (c === 'w' ? 'b' : 'w');

export function uciToMove(uci: string) {
  return { from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, promotion: (uci[4] as PieceSymbol) || undefined };
}

export function uciToSan(fen: string, uci: string): string {
  try {
    const c = new Chess(fen);
    return c.move(uciToMove(uci)).san;
  } catch {
    return uci;
  }
}

export function pvToSan(fen: string, pv: string[], max = 6): string[] {
  const c = new Chess(fen);
  const out: string[] = [];
  for (const u of pv.slice(0, max)) {
    try {
      out.push(c.move(uciToMove(u)).san);
    } catch {
      break;
    }
  }
  return out;
}

export function materialOf(chess: Chess, color: Color): number {
  let m = 0;
  for (const row of chess.board()) for (const p of row) if (p && p.color === color) m += PIECE_VALUE[p.type];
  return m;
}

export function materialBalance(fen: string, color: Color): number {
  const c = new Chess(fen);
  return materialOf(c, color) - materialOf(c, opp(color));
}

export function gamePhase(fen: string, ply: number): Phase {
  const c = new Chess(fen);
  const nonPawn = (col: Color) => {
    let m = 0;
    for (const row of c.board()) for (const p of row) if (p && p.color === col && p.type !== 'p' && p.type !== 'k') m += PIECE_VALUE[p.type];
    return m;
  };
  const total = nonPawn('w') + nonPawn('b');
  if (total <= 26 || (c.findPiece({ type: 'q', color: 'w' }).length === 0 && c.findPiece({ type: 'q', color: 'b' }).length === 0 && total <= 30))
    return 'endgame';
  if (ply < 20) return 'opening';
  return 'middlegame';
}

/** Pieces of `color` that can be captured profitably (undefended, or attacked by a cheaper piece). */
export function hangingPieces(chess: Chess, color: Color): { square: Square; type: PieceSymbol }[] {
  const out: { square: Square; type: PieceSymbol }[] = [];
  for (const row of chess.board()) {
    for (const p of row) {
      if (!p || p.color !== color || p.type === 'k') continue;
      const attackers = chess.attackers(p.square, opp(color));
      if (!attackers.length) continue;
      const defenders = chess.attackers(p.square, color);
      const cheapest = Math.min(...attackers.map((s) => PIECE_VALUE[chess.get(s)!.type] || 100));
      if (!defenders.length || cheapest < PIECE_VALUE[p.type]) out.push({ square: p.square, type: p.type });
    }
  }
  return out.sort((a, b) => PIECE_VALUE[b.type] - PIECE_VALUE[a.type]);
}

/** Squares of enemy pieces (worth more than a pawn, or undefended) attacked by the piece on `sq`. */
function forkTargets(chess: Chess, sq: Square): Square[] {
  const piece = chess.get(sq);
  if (!piece) return [];
  // Generate attacks by temporarily giving the move to this side.
  const fen = chess.fen().split(' ');
  fen[1] = piece.color;
  fen[3] = '-';
  let c: Chess;
  try {
    c = new Chess(fen.join(' '));
  } catch {
    return [];
  }
  const targets = new Set<Square>();
  for (const m of c.moves({ square: sq, verbose: true })) {
    if (!m.captured) continue;
    const val = PIECE_VALUE[m.captured];
    const defended = c.attackers(m.to, opp(piece.color)).length > 0;
    if (m.captured === 'k' || val > PIECE_VALUE[piece.type] || !defended) targets.add(m.to);
  }
  // King attacks show up as check rather than capture.
  if (chess.inCheck() && chess.turn() !== piece.color) {
    const k = chess.findPiece({ type: 'k', color: opp(piece.color) })[0];
    if (k && chess.attackers(k, piece.color).includes(sq)) targets.add(k);
  }
  return [...targets];
}

const CENTER = new Set(['d4', 'e4', 'd5', 'e5']);
const EXT_CENTER = new Set(['c3', 'd3', 'e3', 'f3', 'c4', 'f4', 'c5', 'f5', 'c6', 'd6', 'e6', 'f6']);

export interface Explanation {
  headline: string;
  text: string;
  tags: WeaknessTag[];
}

/** Describe positive features of a move in plain English. */
function positiveReasons(before: Chess, move: Move, after: Chess, ply: number): string[] {
  const r: string[] = [];
  const mover = move.color;
  if (after.isCheckmate()) return ['Checkmate! The enemy king has no escape.'];
  if (move.isPromotion()) r.push(`Promotes the pawn to a ${PIECE_NAME[move.promotion!]}.`);
  if (move.captured) {
    const defended = after.attackers(move.to, opp(mover)).length > 0;
    if (!defended) r.push(`Wins the ${PIECE_NAME[move.captured]} on ${move.to} for free.`);
    else if (PIECE_VALUE[move.captured] > PIECE_VALUE[move.piece]) r.push(`Trades up: your ${PIECE_NAME[move.piece]} takes a more valuable ${PIECE_NAME[move.captured]}.`);
    else r.push(`Captures on ${move.to}, keeping the material balance in your favour.`);
  }
  const targets = forkTargets(after, move.to).filter((s) => s !== move.to);
  if (targets.length >= 2) {
    const names = targets.map((s) => `${PIECE_NAME[after.get(s)!.type]} on ${s}`);
    r.push(`Forks the ${names.slice(0, 2).join(' and the ')} — they can't both be saved.`);
  } else if (after.inCheck()) {
    r.push('Gives check, forcing your opponent to respond.');
  } else if (targets.length === 1) {
    const t = after.get(targets[0]);
    if (t) r.push(`Attacks the ${PIECE_NAME[t.type]} on ${targets[0]}.`);
  }
  if (move.isKingsideCastle() || move.isQueensideCastle()) r.push('Castles: tucks your king to safety and connects your rooks.');
  if (move.piece === 'p' && CENTER.has(move.to) && ply < 20) {
    const frees = move.from[0] === 'e' || move.from[0] === 'd';
    r.push(`Controls the center squares${frees ? ' and frees your ' + (move.from[0] === 'e' ? 'light-squared bishop and queen' : 'dark-squared bishop') : ''}.`);
  }
  if ((move.piece === 'n' || move.piece === 'b') && ply < 24 && (move.from[1] === '1' || move.from[1] === '8')) {
    const center = EXT_CENTER.has(move.to) || CENTER.has(move.to);
    r.push(`Develops your ${PIECE_NAME[move.piece]}${center ? ' toward the center' : ''}, getting it into the game.`);
  }
  if (move.piece === 'r') {
    const file = move.to[0];
    let pawns = 0;
    for (let rank = 1; rank <= 8; rank++) {
      const p = after.get(`${file}${rank}` as Square);
      if (p && p.type === 'p') pawns++;
    }
    if (pawns === 0) r.push(`Puts the rook on the open ${file}-file.`);
  }
  if (move.piece === 'p' && !move.captured) {
    const rank = Number(move.to[1]);
    if ((mover === 'w' && rank >= 6) || (mover === 'b' && rank <= 3)) r.push('Pushes the passed pawn closer to promotion.');
  }
  if (move.piece === 'k' && gamePhase(after.fen(), ply) === 'endgame') r.push('Activates your king — in the endgame the king is a fighting piece.');
  // Defending a previously hanging piece
  const hangBefore = hangingPieces(before, mover);
  const hangAfter = hangingPieces(after, mover);
  if (hangBefore.length > hangAfter.length && !move.captured) {
    const saved = hangBefore.find((h) => !hangAfter.some((a) => a.square === h.square) && h.square !== move.from);
    if (saved) r.push(`Protects your ${PIECE_NAME[saved.type]} on ${saved.square}.`);
    else if (hangBefore.some((h) => h.square === move.from)) r.push(`Moves your ${PIECE_NAME[move.piece]} out of danger.`);
  }
  return r;
}

export interface ExplainInput {
  fenBefore: string;
  moveUci: string;
  cls: MoveClass;
  bestUci: string | null;
  bestPv: string[];
  /** Opponent's best reply line (from analysis of the position after the move). */
  replyPv: string[];
  replyMate: number | null; // from opponent's perspective (positive = opponent mates)
  ply: number;
}

export function explainMove(i: ExplainInput): Explanation {
  const before = new Chess(i.fenBefore);
  let move: Move;
  try {
    move = before.move(uciToMove(i.moveUci));
  } catch {
    return { headline: '', text: '', tags: [] };
  }
  const after = new Chess(move.after);
  const beforeCopy = new Chess(i.fenBefore);
  const mover = move.color;
  const phase = gamePhase(i.fenBefore, i.ply);
  const tags: WeaknessTag[] = [];
  const good = ['brilliant', 'great', 'best', 'good', 'book'].includes(i.cls);

  if (good) {
    const reasons = positiveReasons(beforeCopy, move, after, i.ply);
    let text = reasons.slice(0, 2).join(' ');
    if (!text) {
      if (i.cls === 'book') text = 'A well-known theory move in this opening.';
      else if (i.cls === 'best') text = 'The engine’s top choice — it keeps every option open and improves your position.';
      else text = 'A solid move that keeps the position balanced.';
    }
    if (i.cls === 'brilliant') text = 'A sacrifice that works! ' + text;
    else if (i.cls === 'great') text = 'The only move that holds the advantage. ' + text;
    return { headline: move.san, text, tags };
  }

  // Bad move: work out the concrete reason.
  const reasons: string[] = [];
  const reply = i.replyPv[0];
  const bestSan = i.bestUci ? uciToSan(i.fenBefore, i.bestUci) : null;

  if (i.replyMate !== null && i.replyMate > 0) {
    reasons.push(`Allows a forced checkmate in ${i.replyMate}${reply ? `, starting with ${uciToSan(move.after, reply)}` : ''}.`);
    tags.push('kingSafety');
  }

  // What does the opponent's best reply capture?
  if (reply && !reasons.length) {
    const replyMove = (() => {
      try {
        return new Chess(move.after).move(uciToMove(reply));
      } catch {
        return null;
      }
    })();
    if (replyMove?.captured) {
      const sq = replyMove.to;
      const hung = hangingPieces(after, mover).find((h) => h.square === sq);
      if (hung) {
        reasons.push(`Leaves your ${PIECE_NAME[hung.type]} undefended on ${sq} — ${replyMove.san} wins it.`);
        tags.push('hanging');
      } else {
        reasons.push(`Allows ${replyMove.san}, winning material.`);
        tags.push('hanging');
      }
    } else if (replyMove) {
      const t = forkTargets(new Chess(replyMove.after), replyMove.to);
      if (t.length >= 2) {
        reasons.push(`Allows ${replyMove.san}, a fork that wins material.`);
        tags.push('missedTactic');
      } else if (new Chess(replyMove.after).inCheck()) {
        reasons.push(`Allows ${replyMove.san} with a strong attack on your king.`);
        tags.push('kingSafety');
      }
    }
  }

  // Did the player miss a winning tactic?
  if (i.bestUci) {
    try {
      const b = new Chess(i.fenBefore).move(uciToMove(i.bestUci));
      if (b.captured && !move.captured && PIECE_VALUE[b.captured] >= 3) {
        reasons.push(`You missed ${b.san}, which wins the ${PIECE_NAME[b.captured]} on ${b.to}.`);
        tags.push('missedTactic');
      } else if (new Chess(b.after).isCheckmate()) {
        reasons.push(`You missed ${b.san} — checkmate!`);
        tags.push('missedTactic');
      } else if (forkTargets(new Chess(b.after), b.to).length >= 2 && !reasons.length) {
        reasons.push(`${b.san} was a fork you could have used.`);
        tags.push('missedTactic');
      }
    } catch {
      /* ignore */
    }
  }

  // Positional / principle-based fallbacks.
  if (!reasons.length) {
    const hang = hangingPieces(after, mover);
    if (hang.length) {
      reasons.push(`Your ${PIECE_NAME[hang[0].type]} on ${hang[0].square} is now loose.`);
      tags.push('hanging');
    } else if (move.piece === 'k' && phase !== 'endgame' && !move.isKingsideCastle() && !move.isQueensideCastle()) {
      reasons.push('Moving the king early gives up castling and leaves it exposed.');
      tags.push('kingSafety');
    } else if (move.piece === 'q' && i.ply < 12) {
      reasons.push('Bringing the queen out early lets your opponent gain time by attacking it.');
    } else if (move.piece === 'p' && ['f', 'g', 'h'].includes(move.from[0]) && phase !== 'endgame') {
      reasons.push('This pawn move weakens the squares around your king.');
      tags.push('kingSafety');
    } else if (bestSan) {
      reasons.push(`It lets your opponent take over the initiative. ${bestSan} was stronger.`);
    }
  }
  if (bestSan && !reasons.some((r) => r.includes(bestSan))) reasons.push(`Better was ${bestSan}.`);
  tags.push(phase);
  return { headline: move.san, text: reasons.slice(0, 2).join(' '), tags: [...new Set(tags)] };
}

/** Explain the current position for "Ask Coach". */
export function describePosition(fen: string, evalText: string, wpWhite: number, bestSan: string | null, threatSan: string | null, me: Color): string[] {
  const c = new Chess(fen);
  const lines: string[] = [];
  const myWp = me === 'w' ? wpWhite : 1 - wpWhite;
  const verdict =
    myWp > 0.9 ? 'You are winning' : myWp > 0.7 ? 'You are clearly better' : myWp > 0.57 ? 'You are slightly better' : myWp > 0.43 ? 'The position is roughly equal' : myWp > 0.3 ? 'Your opponent is slightly better' : myWp > 0.1 ? 'Your opponent is clearly better' : 'You are in serious trouble';
  lines.push(`${verdict} (${evalText}).`);
  const myHang = hangingPieces(c, me);
  if (myHang.length) lines.push(`Watch out: your ${myHang.map((h) => `${PIECE_NAME[h.type]} on ${h.square}`).join(', ')} ${myHang.length > 1 ? 'are' : 'is'} under-protected.`);
  const theirHang = hangingPieces(c, opp(me));
  if (theirHang.length && c.turn() === me) lines.push(`Opportunity: the enemy ${PIECE_NAME[theirHang[0].type]} on ${theirHang[0].square} looks loose.`);
  if (threatSan) lines.push(`Your opponent is threatening ${threatSan}.`);
  if (bestSan && c.turn() === me) lines.push(`Consider ${bestSan}.`);
  const myMat = materialOf(c, me) - materialOf(c, opp(me));
  if (myMat !== 0) lines.push(myMat > 0 ? `You are up ${myMat} point${myMat > 1 ? 's' : ''} of material — trade pieces to simplify.` : `You are down ${-myMat} point${myMat < -1 ? 's' : ''} of material — look for active play.`);
  return lines;
}

/** Was the move a material sacrifice (piece left en prise and not immediately regained)? */
export function isSacrifice(fenBefore: string, moveUci: string): boolean {
  try {
    const c = new Chess(fenBefore);
    const m = c.move(uciToMove(moveUci));
    const after = new Chess(m.after);
    if (after.isCheckmate()) return false;
    const hang = hangingPieces(after, m.color);
    const capturedVal = m.captured ? PIECE_VALUE[m.captured] : 0;
    return hang.some((h) => PIECE_VALUE[h.type] >= 3 && PIECE_VALUE[h.type] > capturedVal);
  } catch {
    return false;
  }
}

export function nullMoveFen(fen: string): string | null {
  const parts = fen.split(' ');
  parts[1] = parts[1] === 'w' ? 'b' : 'w';
  parts[3] = '-';
  const f = parts.join(' ');
  try {
    const c = new Chess(f);
    // Illegal if the side not to move is in check now.
    if (c.isGameOver()) return null;
    return f;
  } catch {
    return null;
  }
}
