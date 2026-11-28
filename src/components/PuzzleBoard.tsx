import { useEffect, useRef, useState } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { Board, type Arrow, type MarkTone } from './Board';
import { analyze, type EngineLine } from '../engine/engine';
import { lineToWhiteEval, winProb } from '../lib/evaluation';
import { uciToMove, uciToSan } from '../lib/coach';
import { sfx } from '../lib/sound';
import { useStore } from '../state/store';

export interface PuzzleProps {
  id: string;
  fen: string;
  solveMoves?: number;
  /** SAN moves accepted for the first move regardless of engine opinion. */
  accept?: string[];
  /** Known best move (UCI), always accepted. */
  bestUci?: string;
  hint?: string;
  /** Only the `accept` moves count (no engine) — for rules drills like "castle kingside". */
  exactOnly?: boolean;
  /** Extra text shown after a wrong attempt. */
  wrongText?: string;
  /** Hide the hint / solution buttons (tests). */
  noHelp?: boolean;
  onDone: (r: { solved: boolean; firstTry: boolean }) => void;
}

type Status = 'idle' | 'checking' | 'correct' | 'wrong' | 'solved' | 'revealed';

export function PuzzleBoard({ id, fen: startFen, solveMoves = 1, accept, bestUci, hint, exactOnly, wrongText, noHelp, onDone }: PuzzleProps) {
  const [fen, setFen] = useState(startFen);
  const [status, setStatus] = useState<Status>('idle');
  const [msg, setMsg] = useState('');
  const [solvedCount, setSolvedCount] = useState(0);
  const [lastMove, setLastMove] = useState<{ from: Square; to: Square } | null>(null);
  const [marks, setMarks] = useState<Partial<Record<Square, MarkTone>>>({});
  const [arrows, setArrows] = useState<Arrow[]>([]);
  const [hintSq, setHintSq] = useState<Square | null>(null);
  const [showHintText, setShowHintText] = useState(false);
  const failedRef = useRef(false);
  const genRef = useRef(0);
  const showCoords = useStore((s) => s.settings.showCoordinates);
  const userColor = startFen.split(' ')[1] as Color;

  useEffect(() => {
    genRef.current++;
    setFen(startFen);
    setStatus('idle');
    setMsg('');
    setSolvedCount(0);
    setLastMove(null);
    setMarks({});
    setArrows([]);
    setHintSq(null);
    setShowHintText(false);
    failedRef.current = false;
    if (!exactOnly) analyze(startFen, { depth: 14, multipv: 3 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, startFen]);

  /** UCI of the first accepted SAN move (used for hints in exact mode). */
  function acceptedUci(): string | null {
    if (!accept?.length) return null;
    for (const a of accept) {
      try {
        return new Chess(fen).move(a).lan;
      } catch {
        /* try next */
      }
    }
    return null;
  }

  async function onMove(from: Square, to: Square, promotion?: PieceSymbol): Promise<void> {
    const g = genRef.current;
    const before = fen;
    const c = new Chess(before);
    let mv;
    try {
      mv = c.move({ from, to, promotion: promotion ?? 'q' });
    } catch {
      return;
    }
    sfx.forMove(mv);
    setFen(mv.after);
    setLastMove({ from, to });
    setArrows([]);
    setHintSq(null);
    setStatus('checking');
    setMsg('Checking…');

    let ok = false;
    const isFirst = solvedCount === 0;
    if (isFirst && accept?.includes(mv.san.replace(/[+#]/g, ''))) ok = true;
    if (isFirst && bestUci && mv.lan === bestUci) ok = true;
    const a = exactOnly ? { lines: [] as EngineLine[] } : await analyze(before, { depth: 14, multipv: 3 });
    if (g !== genRef.current) return;
    if (!ok && !exactOnly) {
      if (c.isCheckmate()) ok = true;
      else if (a.lines[0]?.move === mv.lan) ok = true;
      else {
        const after = await analyze(mv.after, { depth: 14, multipv: 1 });
        if (g !== genRef.current) return;
        const toMover = (wp: number) => (userColor === 'w' ? wp : 1 - wp);
        const wpBest = toMover(winProb(lineToWhiteEval(a.lines[0], userColor)));
        const wpAfter = toMover(winProb(lineToWhiteEval(after.lines[0], userColor === 'w' ? 'b' : 'w')));
        const hadMate = (a.lines[0]?.mate ?? 0) > 0;
        const keepsMate = (after.lines[0]?.mate ?? 0) < 0;
        ok = hadMate ? keepsMate : wpBest - wpAfter < 0.035;
      }
    }

    if (!ok) {
      failedRef.current = true;
      sfx.bad();
      setStatus('wrong');
      setMarks({ [to]: 'red' });
      setMsg(`${mv.san} isn’t it. Try again!${wrongText ? ' ' + wrongText : ''}`);
      setTimeout(() => {
        if (g !== genRef.current) return;
        setFen(before);
        setLastMove(null);
        setMarks({});
        setStatus('idle');
      }, 900);
      return;
    }

    const n = solvedCount + 1;
    setSolvedCount(n);
    setMarks({ [to]: 'gold' });
    if (n >= solveMoves || c.isGameOver()) {
      sfx.brilliant();
      setStatus('solved');
      setMsg(failedRef.current ? 'Solved — but not on the first try. It will come back sooner.' : 'Solved on the first try!');
      onDone({ solved: true, firstTry: !failedRef.current });
      return;
    }
    sfx.good();
    setStatus('correct');
    setMsg('Correct! Keep going…');
    // Engine reply.
    const reply = await analyze(mv.after, { depth: 14, multipv: 1 });
    if (g !== genRef.current) return;
    const r = reply.lines[0]?.move;
    if (!r) return;
    setTimeout(() => {
      if (g !== genRef.current) return;
      const c2 = new Chess(mv.after);
      const rm = c2.move(uciToMove(r));
      sfx.forMove(rm);
      setFen(rm.after);
      setLastMove({ from: rm.from, to: rm.to });
      setMarks({});
      setStatus('idle');
      setMsg(`Opponent played ${rm.san}. Your move.`);
      analyze(rm.after, { depth: 14, multipv: 3 });
    }, 450);
  }

  async function solutionMove(): Promise<string | null> {
    if (solvedCount === 0) {
      const pre = acceptedUci() ?? bestUci;
      if (pre) return pre;
    }
    if (exactOnly) return null;
    const a = await analyze(fen, { depth: 14, multipv: 1 });
    return a.lines[0]?.move ?? null;
  }

  async function reveal() {
    const b = await solutionMove();
    if (!b) return;
    failedRef.current = true;
    setArrows([{ from: b.slice(0, 2) as Square, to: b.slice(2, 4) as Square, color: '#4ade80' }]);
    setStatus('revealed');
    setMsg(`Solution: ${uciToSan(fen, b)}`);
    onDone({ solved: false, firstTry: false });
  }

  async function showHint() {
    setShowHintText(true);
    const b = await solutionMove();
    if (b) setHintSq(b.slice(0, 2) as Square);
    failedRef.current = true;
  }

  const done = status === 'solved' || status === 'revealed';
  return (
    <div className="puzzle">
      <div className={`puzzle-status st-${status}`}>
        <span className="turn-dot" style={{ background: userColor === 'w' ? '#e2e8f0' : '#3d4c59' }} />
        {msg || `${userColor === 'w' ? 'White' : 'Black'} to move${solveMoves > 1 ? ` — find ${solveMoves} moves` : ''}`}
      </div>
      <div className="board-row single">
        <Board
          fen={fen}
          orientation={userColor}
          movableColor={!done && status !== 'checking' && status !== 'wrong' && new Chess(fen).turn() === userColor ? userColor : null}
          onMove={(f, t, p) => {
            onMove(f, t, p);
            return true;
          }}
          lastMove={lastMove}
          marks={marks}
          arrows={arrows}
          hintSquare={hintSq}
          showCoords={showCoords}
        />
      </div>
      <div className="row gap">
        {!done && !noHelp && (
          <>
            <button className="btn sm" onClick={showHint}>
              💡 Hint
            </button>
            <button className="btn sm" onClick={reveal}>
              Show solution
            </button>
          </>
        )}
        {showHintText && hint && <span className="muted small">{hint}</span>}
      </div>
    </div>
  );
}
