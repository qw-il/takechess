import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Chess, type Square, type PieceSymbol, type Color } from 'chess.js';
import { PieceIcon } from './Pieces';
import { CLASS_META, type MoveClass } from '../lib/evaluation';

export type MarkTone = 'last' | 'select' | 'gold' | 'red' | 'orange' | 'mint' | 'hint' | 'premove' | 'check';

export interface Arrow {
  from: Square;
  to: Square;
  color: string;
}

export interface BoardProps {
  fen: string;
  orientation: Color;
  movableColor: Color | null;
  premoveColor?: Color | null;
  onMove?: (from: Square, to: Square, promotion?: PieceSymbol) => boolean;
  premove?: { from: Square; to: Square } | null;
  onPremove?: (pm: { from: Square; to: Square; promotion?: PieceSymbol } | null) => void;
  lastMove?: { from: Square; to: Square } | null;
  /** @deprecated Moves are now animated automatically by diffing positions. */
  animate?: { from: Square; to: Square; key: string | number } | null;
  marks?: Partial<Record<Square, MarkTone>>;
  /** Small move-quality badge pinned to a square's corner. */
  badge?: { square: Square; cls: MoveClass } | null;
  arrows?: Arrow[];
  hintSquare?: Square | null;
  shatter?: { square: Square; color: Color; key: string | number } | null;
  /** @deprecated Captures are detected automatically. */
  captureFx?: { square: Square; key: string | number } | null;
  showCoords?: boolean;
  children?: React.ReactNode;
}

const FILES = 'abcdefgh';
/** Pixels the pointer must travel before a press becomes a drag (keeps slightly shaky clicks as clicks). */
const DRAG_THRESHOLD = 8;

export function squareXY(sq: Square, orientation: Color): { col: number; row: number } {
  const f = FILES.indexOf(sq[0]);
  const r = Number(sq[1]) - 1;
  return orientation === 'w' ? { col: f, row: 7 - r } : { col: 7 - f, row: r };
}

function xyToSquare(col: number, row: number, orientation: Color): Square | null {
  if (col < 0 || col > 7 || row < 0 || row > 7) return null;
  return (orientation === 'w' ? `${FILES[col]}${8 - row}` : `${FILES[7 - col]}${row + 1}`) as Square;
}

function legalTargets(fen: string, from: Square, asColor: Color, pre: boolean): Square[] {
  try {
    let f = fen;
    if (pre) {
      const parts = fen.split(' ');
      parts[1] = asColor;
      parts[3] = '-';
      f = parts.join(' ');
    }
    const c = new Chess(f, { skipValidation: pre });
    const moves = c.moves({ square: from, verbose: true }).map((m) => m.to);
    if (pre) {
      // Premoves may also target squares currently occupied by own pieces (they might be recaptures).
      const piece = c.get(from);
      if (piece && piece.type !== 'p') {
        const extra: Square[] = [];
        for (const row of c.board()) for (const p of row) if (p && p.color === asColor && p.square !== from) extra.push(p.square);
        // keep only geometrically plausible ones
        const fc = FILES.indexOf(from[0]);
        const fr = Number(from[1]);
        for (const s of extra) {
          const dc = Math.abs(FILES.indexOf(s[0]) - fc);
          const dr = Math.abs(Number(s[1]) - fr);
          const ok =
            (piece.type === 'n' && ((dc === 1 && dr === 2) || (dc === 2 && dr === 1))) ||
            (piece.type === 'b' && dc === dr) ||
            (piece.type === 'r' && (dc === 0 || dr === 0)) ||
            (piece.type === 'q' && (dc === dr || dc === 0 || dr === 0)) ||
            (piece.type === 'k' && dc <= 1 && dr <= 1);
          if (ok) moves.push(s);
        }
      } else if (piece && piece.type === 'p') {
        const dir = asColor === 'w' ? 1 : -1;
        const fc = FILES.indexOf(from[0]);
        const r = Number(from[1]) + dir;
        for (const dc of [-1, 1]) if (fc + dc >= 0 && fc + dc < 8 && r >= 1 && r <= 8) moves.push(`${FILES[fc + dc]}${r}` as Square);
      }
    }
    return [...new Set(moves)];
  } catch {
    return [];
  }
}

export function Board(props: BoardProps) {
  const { fen, orientation, movableColor, premoveColor, onMove, onPremove, premove, lastMove, marks, badge, arrows, hintSquare, shatter, showCoords = true } = props;
  const chess = useMemo(() => {
    try {
      return new Chess(fen);
    } catch {
      return new Chess(fen, { skipValidation: true });
    }
  }, [fen]);
  const boardRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<Square | null>(null);
  const [drag, setDrag] = useState<{ from: Square; x: number; y: number; type: PieceSymbol; color: Color; moved: boolean } | null>(null);
  const [promo, setPromo] = useState<{ from: Square; to: Square; color: Color; pre: boolean } | null>(null);
  const downRef = useRef<{ x: number; y: number; sq: Square; wasSelected: boolean } | null>(null);
  // Right-click planning annotations (arrows and circles), cleared when the position changes.
  const [drawn, setDrawn] = useState<{ arrows: Arrow[]; circles: { square: Square; color: string }[] }>({ arrows: [], circles: [] });
  const [drawing, setDrawing] = useState<{ from: Square; to: Square; color: string } | null>(null);

  useEffect(() => {
    setSelected(null);
    setPromo(null);
    setDrawn({ arrows: [], circles: [] });
    setDrawing(null);
  }, [fen]);

  function drawColor(e: React.PointerEvent) {
    if (e.shiftKey && e.altKey) return DRAW_COLORS.yellow;
    if (e.shiftKey) return DRAW_COLORS.red;
    if (e.altKey) return DRAW_COLORS.blue;
    return DRAW_COLORS.green;
  }

  function finishDrawing(to: Square | null) {
    const d = drawing;
    setDrawing(null);
    if (!d || !to) return;
    setDrawn((cur) => {
      if (to === d.from) {
        const exists = cur.circles.find((c) => c.square === to);
        const circles = cur.circles.filter((c) => c.square !== to);
        if (!exists || exists.color !== d.color) circles.push({ square: to, color: d.color });
        return { ...cur, circles };
      }
      const exists = cur.arrows.find((a) => a.from === d.from && a.to === to);
      const arrows = cur.arrows.filter((a) => !(a.from === d.from && a.to === to));
      if (!exists || exists.color !== d.color) arrows.push({ from: d.from, to, color: d.color });
      return { ...cur, arrows };
    });
  }

  const turn = chess.turn();
  const canMoveColor: Color | null = movableColor && turn === movableColor ? movableColor : null;
  const canPremove: Color | null = !canMoveColor && premoveColor ? premoveColor : null;
  const activeColor = canMoveColor ?? canPremove;

  const targets = useMemo(() => {
    if (!selected || !activeColor) return [] as Square[];
    return legalTargets(fen, selected, activeColor, !canMoveColor);
  }, [selected, fen, activeColor, canMoveColor]);

  const pieces = useMemo(() => {
    const list: { sq: Square; type: PieceSymbol; color: Color }[] = [];
    for (const row of chess.board()) for (const p of row) if (p) list.push({ sq: p.square, type: p.type, color: p.color });
    return list;
  }, [chess]);

  // ── Position-diff animation: slide every moved piece (incl. castling rooks),
  // fade out captured pieces, pop in promotions. Works for any fen change.
  const prevPiecesRef = useRef<PieceInfo[] | null>(null);
  const dropRef = useRef<{ from: Square; to: Square; at: number } | null>(null);
  const transition = useMemo(() => {
    const drop = dropRef.current && performance.now() - dropRef.current.at < 1500 ? dropRef.current : null;
    return computeTransition(prevPiecesRef.current, pieces, drop);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pieces]);
  useEffect(() => {
    prevPiecesRef.current = pieces;
    dropRef.current = null;
  }, [pieces]);

  function pointToSquare(clientX: number, clientY: number): Square | null {
    const el = boardRef.current;
    if (!el) return null;
    const r = el.getBoundingClientRect();
    const col = Math.floor(((clientX - r.left) / r.width) * 8);
    const row = Math.floor(((clientY - r.top) / r.height) * 8);
    return xyToSquare(col, row, orientation);
  }

  function attempt(from: Square, to: Square): boolean {
    if (from === to) return false;
    const piece = chess.get(from);
    if (!piece || !activeColor) return false;
    const isPre = !canMoveColor;
    const targetsNow = legalTargets(fen, from, activeColor, isPre);
    if (!targetsNow.includes(to)) return false;
    const lastRank = piece.color === 'w' ? '8' : '1';
    if (piece.type === 'p' && to[1] === lastRank) {
      setPromo({ from, to, color: piece.color, pre: isPre });
      return true;
    }
    if (isPre) {
      onPremove?.({ from, to });
      return true;
    }
    return onMove?.(from, to) ?? false;
  }

  function onPointerDown(e: React.PointerEvent) {
    if (e.button === 2) {
      setSelected(null);
      onPremove?.(null);
      const from = pointToSquare(e.clientX, e.clientY);
      if (from) {
        setDrawing({ from, to: from, color: drawColor(e) });
        (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      }
      return;
    }
    if (promo) return;
    const sq = pointToSquare(e.clientX, e.clientY);
    if (!sq) return;
    if (drawn.arrows.length || drawn.circles.length) setDrawn({ arrows: [], circles: [] });
    const piece = chess.get(sq);
    if (selected && sq !== selected && targets.includes(sq)) {
      attempt(selected, sq);
      setSelected(null);
      return;
    }
    if (piece && activeColor && piece.color === activeColor) {
      downRef.current = { x: e.clientX, y: e.clientY, sq, wasSelected: selected === sq };
      setSelected(sq);
      setDrag({ from: sq, x: e.clientX, y: e.clientY, type: piece.type, color: piece.color, moved: false });
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    } else {
      setSelected(null);
      if (premove) onPremove?.(null);
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    if (drawing) {
      const sq = pointToSquare(e.clientX, e.clientY);
      if (sq && sq !== drawing.to) setDrawing({ ...drawing, to: sq });
      return;
    }
    if (!drag) return;
    const d = downRef.current;
    const moved = drag.moved || (!!d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > DRAG_THRESHOLD);
    setDrag({ ...drag, x: e.clientX, y: e.clientY, moved });
  }

  function onPointerUp(e: React.PointerEvent) {
    if (drawing) {
      finishDrawing(pointToSquare(e.clientX, e.clientY));
      return;
    }
    if (!drag) return;
    const d = drag;
    setDrag(null);
    const sq = pointToSquare(e.clientX, e.clientY);
    if (d.moved && sq && sq !== d.from) {
      dropRef.current = { from: d.from, to: sq, at: performance.now() };
      attempt(d.from, sq);
      setSelected(null);
    } else if (!d.moved && downRef.current?.wasSelected) {
      setSelected(null);
    }
    downRef.current = null;
  }

  const size = 12.5;
  const pos = (sq: Square) => {
    const { col, row } = squareXY(sq, orientation);
    return { left: `${col * size}%`, top: `${row * size}%` };
  };

  const kingInCheck = chess.inCheck() ? chess.findPiece({ type: 'k', color: turn })[0] : null;

  const squares: React.ReactNode[] = [];
  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const sq = xyToSquare(col, row, orientation)!;
      const light = (FILES.indexOf(sq[0]) + Number(sq[1])) % 2 === 1;
      let tone: MarkTone | undefined = marks?.[sq];
      if (!tone && lastMove && (lastMove.from === sq || lastMove.to === sq)) tone = 'last';
      if (premove && (premove.from === sq || premove.to === sq)) tone = 'premove';
      if (selected === sq) tone = 'select';
      if (kingInCheck === sq) tone = 'check';
      squares.push(
        <div key={sq} className={`sq ${light ? 'light' : 'dark'} ${tone ? 'mark-' + tone : ''} ${hintSquare === sq ? 'hint' : ''}`} style={{ left: `${col * size}%`, top: `${row * size}%` }}>
          {showCoords && col === 0 && <span className="coord rank">{sq[1]}</span>}
          {showCoords && row === 7 && <span className="coord file">{sq[0]}</span>}
          {targets.includes(sq) && <span className={chess.get(sq) ? 'target capture' : 'target'} />}
        </div>,
      );
    }
  }

  return (
    <div className="board-wrap">
      <div
        className="board"
        ref={boardRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          setDrag(null);
          setDrawing(null);
          downRef.current = null;
        }}
        onContextMenu={(e) => e.preventDefault()}
      >
        {squares}
        {transition.ghosts.map((g) => (
          <div
            key={`ghost-${transition.key}-${g.sq}`}
            className="piece captured-ghost"
            style={{ ...pos(g.sq), animationDelay: `${g.delay}ms` }}
          >
            <PieceIcon type={g.type} color={g.color} size="100%" />
          </div>
        ))}
        {pieces.map((p) => {
          const isDragging = drag?.from === p.sq && drag.moved;
          const shattered = shatter && shatter.square === p.sq;
          const mv = transition.moves[p.sq];
          const appear = transition.appear.includes(p.sq);
          const restored = transition.restore.includes(p.sq);
          let animStyle: React.CSSProperties = {};
          if (mv) {
            const a = squareXY(mv.from, orientation);
            const b = squareXY(p.sq, orientation);
            animStyle = {
              ['--dx' as string]: `${(a.col - b.col) * 100}%`,
              ['--dy' as string]: `${(a.row - b.row) * 100}%`,
              ['--dur' as string]: `${mv.dur}ms`,
            };
          }
          const animated = mv || appear || restored;
          return (
            <div
              key={p.sq + p.color + p.type + (animated ? `-${transition.key}` : '')}
              className={`piece ${mv ? 'slide' : ''} ${appear ? 'appear' : ''} ${restored ? 'restore' : ''} ${isDragging ? 'ghosted' : ''} ${shattered ? 'shattered' : ''} ${selected === p.sq ? 'lifted' : ''} ${transition.dropped === p.sq ? 'dropped' : ''}`}
              style={{ ...pos(p.sq), ...animStyle, ...(appear && mv ? { ['--appear-delay' as string]: `${mv.dur}ms` } : {}) }}
            >
              <PieceIcon type={p.type} color={p.color} size="100%" />
            </div>
          );
        })}
        {badge && (
          <span
            key={badge.square + badge.cls}
            className={`sq-badge tone-${CLASS_META[badge.cls].tone}`}
            title={CLASS_META[badge.cls].label}
            style={{ left: `${(squareXY(badge.square, orientation).col + 1) * size}%`, top: `${squareXY(badge.square, orientation).row * size}%` }}
          >
            {CLASS_META[badge.cls].icon}
          </span>
        )}
        {arrows && arrows.length > 0 && <Arrows arrows={arrows} orientation={orientation} />}
        {(drawn.arrows.length > 0 || drawn.circles.length > 0 || (drawing && drawing.to !== drawing.from)) && (
          <Arrows
            arrows={drawing && drawing.to !== drawing.from ? [...drawn.arrows, { from: drawing.from, to: drawing.to, color: drawing.color }] : drawn.arrows}
            circles={drawn.circles}
            orientation={orientation}
            className="user-arrows"
          />
        )}
        {transition.bursts.map((bq) => (
          <Burst key={`burst-${transition.key}-${bq.sq}`} square={bq.sq} orientation={orientation} delay={bq.delay} />
        ))}
        {shatter && <Shatter key={String(shatter.key)} square={shatter.square} color={shatter.color} orientation={orientation} />}
        {promo && (
          <div className="promo" style={{ left: pos(promo.to).left }} onPointerDown={(e) => e.stopPropagation()}>
            {(['q', 'r', 'b', 'n'] as PieceSymbol[]).map((t) => (
              <button
                key={t}
                onClick={() => {
                  const pr = promo;
                  setPromo(null);
                  if (pr.pre) onPremove?.({ from: pr.from, to: pr.to, promotion: t });
                  else onMove?.(pr.from, pr.to, t);
                }}
              >
                <PieceIcon type={t} color={promo.color} size="100%" />
              </button>
            ))}
            <button className="promo-cancel" onClick={() => setPromo(null)}>
              ✕
            </button>
          </div>
        )}
        {props.children}
      </div>
      {drag &&
        drag.moved &&
        createPortal(
          // Rendered on <body> so ancestor transforms (page/card animations) can't offset it from the cursor.
          <div className="drag-ghost" style={{ left: drag.x, top: drag.y, width: (boardRef.current?.clientWidth ?? 480) / 8, height: (boardRef.current?.clientWidth ?? 480) / 8 }}>
            <PieceIcon type={drag.type} color={drag.color} size="100%" />
          </div>,
          document.body,
        )}
    </div>
  );
}

function center(sq: Square, orientation: Color) {
  const { col, row } = squareXY(sq, orientation);
  return { x: col * 100 + 50, y: row * 100 + 50 };
}

export const DRAW_COLORS = { green: '#4ade80', red: '#f87171', blue: '#38bdf8', yellow: '#fbbf24' };

function Arrows({ arrows, circles = [], orientation, className = '' }: { arrows: Arrow[]; circles?: { square: Square; color: string }[]; orientation: Color; className?: string }) {
  const uid = useId().replace(/:/g, '');
  return (
    <svg className={`arrows ${className}`} viewBox="0 0 800 800">
      {circles.map((c) => {
        const p = center(c.square, orientation);
        return <circle key={c.square} cx={p.x} cy={p.y} r="44" fill="none" stroke={c.color} strokeWidth="7" opacity="0.85" />;
      })}
      <defs>
        {arrows.map((a, i) => (
          <marker key={i} id={`ah-${uid}-${i}`} markerWidth="4" markerHeight="4" refX="2.2" refY="2" orient="auto">
            <path d="M0,0 L4,2 L0,4 Z" fill={a.color} />
          </marker>
        ))}
      </defs>
      {arrows.map((a, i) => {
        const p1 = center(a.from, orientation);
        const p2 = center(a.to, orientation);
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const len = Math.hypot(dx, dy) || 1;
        const end = { x: p2.x - (dx / len) * 28, y: p2.y - (dy / len) * 28 };
        return <line key={i} x1={p1.x} y1={p1.y} x2={end.x} y2={end.y} stroke={a.color} strokeWidth="16" strokeLinecap="round" markerEnd={`url(#ah-${uid}-${i})`} opacity="0.85" />;
      })}
    </svg>
  );
}

function Burst({ square, orientation, delay = 0 }: { square: Square; orientation: Color; delay?: number }) {
  const { col, row } = squareXY(square, orientation);
  const parts = useMemo(
    () =>
      Array.from({ length: 12 }, (_, i) => {
        const ang = (i / 12) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 40 + Math.random() * 50;
        return { dx: Math.cos(ang) * dist, dy: Math.sin(ang) * dist, s: 4 + Math.random() * 5, d: Math.random() * 80 };
      }),
    [],
  );
  return (
    <div className="fx-burst" style={{ left: `${col * 12.5 + 6.25}%`, top: `${row * 12.5 + 6.25}%` }}>
      <span className="ring" style={{ animationDelay: `${delay}ms` }} />
      {parts.map((p, i) => (
        <span key={i} className="spark" style={{ ['--dx' as string]: `${p.dx}%`, ['--dy' as string]: `${p.dy}%`, width: p.s, height: p.s, animationDelay: `${delay + p.d}ms` } as React.CSSProperties} />
      ))}
    </div>
  );
}

/** Checkmate: the mated king breaks into stone shards. */
function Shatter({ square, color, orientation }: { square: Square; color: Color; orientation: Color }) {
  const { col, row } = squareXY(square, orientation);
  const shards = useMemo(
    () =>
      Array.from({ length: 26 }, () => {
        const ang = Math.random() * Math.PI * 2;
        const dist = 60 + Math.random() * 180;
        const nPts = 3 + Math.floor(Math.random() * 3);
        const pts = Array.from({ length: nPts }, (_, k) => {
          const a = (k / nPts) * Math.PI * 2 + Math.random() * 0.6;
          const r = 30 + Math.random() * 50;
          return `${50 + Math.cos(a) * r}% ${50 + Math.sin(a) * r}%`;
        });
        return {
          dx: Math.cos(ang) * dist,
          dy: Math.sin(ang) * dist - 40,
          rot: (Math.random() - 0.5) * 720,
          size: 8 + Math.random() * 16,
          clip: `polygon(${pts.join(',')})`,
          delay: Math.random() * 120,
          ox: (Math.random() - 0.5) * 50,
          oy: (Math.random() - 0.5) * 60,
        };
      }),
    [],
  );
  const fill = color === 'w' ? ['#e2e8f0', '#b3c2d4', '#94a3b8'] : ['#3d4c59', '#64748b', '#2a3641'];
  return (
    <div className="fx-shatter" style={{ left: `${col * 12.5}%`, top: `${row * 12.5}%` }}>
      <span className="shock" />
      {shards.map((s, i) => (
        <span
          key={i}
          className="shard"
          style={
            {
              ['--dx' as string]: `${s.dx}px`,
              ['--dy' as string]: `${s.dy}px`,
              ['--rot' as string]: `${s.rot}deg`,
              width: s.size,
              height: s.size,
              left: `calc(50% + ${s.ox}%)`,
              top: `calc(50% + ${s.oy}%)`,
              clipPath: s.clip,
              background: fill[i % 3],
              animationDelay: `${s.delay}ms`,
            } as React.CSSProperties
          }
        />
      ))}
      {Array.from({ length: 14 }).map((_, i) => (
        <span key={'d' + i} className="dust" style={{ ['--dx' as string]: `${(Math.random() - 0.5) * 160}px`, ['--dy' as string]: `${-Math.random() * 80 - 10}px`, animationDelay: `${Math.random() * 200}ms` } as React.CSSProperties} />
      ))}
    </div>
  );
}

interface PieceInfo {
  sq: Square;
  type: PieceSymbol;
  color: Color;
}

interface Transition {
  key: number;
  moves: Partial<Record<Square, { from: Square; dur: number }>>;
  ghosts: (PieceInfo & { delay: number })[];
  bursts: { sq: Square; delay: number }[];
  appear: Square[];
  restore: Square[];
  dropped: Square | null;
}

let transitionSeq = 0;
const EMPTY_TRANSITION: Transition = { key: 0, moves: {}, ghosts: [], bursts: [], appear: [], restore: [], dropped: null };

function sqDist(a: Square, b: Square) {
  const df = FILES.indexOf(a[0]) - FILES.indexOf(b[0]);
  const dr = Number(a[1]) - Number(b[1]);
  return Math.hypot(df, dr);
}

function computeTransition(prev: PieceInfo[] | null, next: PieceInfo[], drop: { from: Square; to: Square } | null): Transition {
  if (!prev) return EMPTY_TRANSITION;
  const prevAt = new Map(prev.map((p) => [p.sq, p]));
  const nextAt = new Map(next.map((p) => [p.sq, p]));
  const same = (a?: PieceInfo, b?: PieceInfo) => !!a && !!b && a.type === b.type && a.color === b.color;
  const departures = prev.filter((p) => !same(p, nextAt.get(p.sq)));
  const arrivals = next.filter((p) => !same(p, prevAt.get(p.sq)));
  if (!departures.length && !arrivals.length) return EMPTY_TRANSITION;

  const used = new Set<Square>();
  const moves: Transition['moves'] = {};
  const appear: Square[] = [];
  const restore: Square[] = [];
  let maxDur = 0;
  const durFor = (from: Square, to: Square) => Math.round(Math.min(340, 160 + sqDist(from, to) * 26));

  for (const a of arrivals) {
    let best: PieceInfo | null = null;
    for (const d of departures) {
      if (used.has(d.sq) || d.color !== a.color || d.type !== a.type) continue;
      if (!best || sqDist(d.sq, a.sq) < sqDist(best.sq, a.sq)) best = d;
    }
    if (!best && a.type !== 'p') {
      // Promotion: the new piece comes from a pawn of the same colour on the adjacent rank.
      best = departures.find((d) => !used.has(d.sq) && d.color === a.color && d.type === 'p' && sqDist(d.sq, a.sq) < 1.5) ?? null;
      if (best) appear.push(a.sq);
    }
    if (best) {
      used.add(best.sq);
      const dur = durFor(best.sq, a.sq);
      maxDur = Math.max(maxDur, dur);
      if (!(drop && drop.from === best.sq && drop.to === a.sq)) moves[a.sq] = { from: best.sq, dur };
    } else restore.push(a.sq); // a piece coming back (takeback, undone move, stepping back in history)
  }
  const captured = departures.filter((d) => !used.has(d.sq));
  // Captured piece fades after the attacker is mostly there; dropped moves capture immediately.
  const hitDelay = (sq: Square) => {
    const m = moves[sq];
    if (m) return Math.round(m.dur * 0.7);
    return drop ? 0 : Math.round(maxDur * 0.7);
  };
  const ghosts = captured.map((c) => ({ ...c, delay: hitDelay(c.sq) }));
  return {
    key: ++transitionSeq,
    moves,
    ghosts,
    bursts: captured.length <= 2 ? ghosts.map((g) => ({ sq: g.sq, delay: g.delay })) : [],
    appear,
    restore,
    dropped: drop ? drop.to : null,
  };
}
