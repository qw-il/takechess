import { useEffect, useRef } from 'react';
import type { Color, Square } from 'chess.js';
import { CLASS_META, formatEval, winProb, type Eval } from '../lib/evaluation';
import type { MoveRecord } from '../state/types';
import { squareXY } from './Board';

export function EvalBar({ evalWhite, orientation, hidden }: { evalWhite: Eval | null; orientation: Color; hidden?: boolean }) {
  const wp = evalWhite ? winProb(evalWhite) : 0.5;
  const pct = Math.round(wp * 1000) / 10;
  const text = evalWhite ? formatEval(evalWhite) : '0.0';
  const whiteBottom = orientation === 'w';
  return (
    <div className={`evalbar ${hidden ? 'evalbar-hidden' : ''}`} title={hidden ? 'Evaluation hidden in rated mode' : `Evaluation ${text}`}>
      <div className="evalbar-track">
        <div className="evalbar-fill" style={{ height: `${whiteBottom ? pct : 100 - pct}%`, [whiteBottom ? 'bottom' : 'top']: 0 } as React.CSSProperties} />
      </div>
      {!hidden && <span className={`evalbar-text ${wp >= 0.5 ? 'pos' : 'neg'}`}>{text}</span>}
    </div>
  );
}

export function ClassBadge({ cls, small }: { cls: MoveRecord['cls']; small?: boolean }) {
  if (!cls) return null;
  const m = CLASS_META[cls];
  return (
    <span className={`cls-badge tone-${m.tone} ${small ? 'small' : ''}`} title={m.label}>
      {m.icon}
    </span>
  );
}

export function CoachPopover({
  rec,
  orientation,
  showWhy,
  awaiting,
  allowTakeback,
  onNext,
  onWhy,
  onRetry,
  onHint,
}: {
  rec: MoveRecord;
  orientation: Color;
  showWhy: boolean;
  awaiting: boolean;
  allowTakeback: boolean;
  onNext: () => void;
  onWhy: () => void;
  onRetry: () => void;
  onHint: () => void;
}) {
  const to = rec.uci.slice(2, 4) as Square;
  const { col, row } = squareXY(to, orientation);
  const right = col <= 3;
  const style: React.CSSProperties = {
    top: `${Math.min(row, 5) * 12.5}%`,
    ...(right ? { left: `${(col + 1) * 12.5 + 1}%` } : { right: `${(8 - col) * 12.5 + 1}%` }),
  };
  if (!rec.cls) {
    return (
      <div className="coach-pop pending" style={style}>
        <div className="coach-head">
          <span className="spinner" /> Coach is thinking…
        </div>
      </div>
    );
  }
  const meta = CLASS_META[rec.cls];
  const bad = rec.cls === 'mistake' || rec.cls === 'blunder';
  return (
    <div className={`coach-pop tone-${meta.tone} ${right ? 'from-left' : 'from-right'}`} style={style} onPointerDown={(e) => e.stopPropagation()}>
      <div className="coach-head">
        <span className={`cls-dot tone-${meta.tone}`}>{meta.icon}</span>
        <strong>{meta.label.toUpperCase()}</strong>
        <span className="muted">• {rec.san}</span>
        {rec.evalText && <span className="coach-eval">{rec.evalText}</span>}
      </div>
      <p className="coach-text">{rec.explanation}</p>
      {showWhy && (
        <div className="coach-why">
          {rec.bestSan && rec.bestSan !== rec.san && (
            <div>
              <span className="muted">Best: </span>
              <b className="mint">{rec.bestPvSan?.slice(0, 5).join(' ') || rec.bestSan}</b>
            </div>
          )}
          {rec.replyPvSan && rec.replyPvSan.length > 0 && (
            <div>
              <span className="muted">{bad ? 'Punishment: ' : 'Expected reply: '}</span>
              <b className={bad ? 'red' : ''}>{rec.replyPvSan.slice(0, 4).join(' ')}</b>
            </div>
          )}
        </div>
      )}
      <div className="coach-actions">
        {bad && allowTakeback && awaiting ? (
          <>
            <button className="btn btn-primary sm" onClick={onRetry}>
              ↺ Retry
            </button>
            <button className="btn sm" onClick={onHint}>
              💡 Hint
            </button>
            <button className="btn sm" onClick={onNext}>
              Keep move
            </button>
          </>
        ) : (
          <button className="btn btn-primary sm" onClick={onNext}>
            Next Move
          </button>
        )}
        <button className="btn sm" onClick={onWhy}>
          {showWhy ? 'Hide' : 'Show why'}
        </button>
      </div>
    </div>
  );
}

export function MoveList({ moves, startPly = 0, viewPly, onSelect, showClasses, startColor = 'w' }: { moves: MoveRecord[]; startPly?: number; viewPly: number | null; onSelect: (ply: number | null) => void; showClasses: boolean; startColor?: Color }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (viewPly === null && ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [moves.length, viewPly]);
  const rows: { num: number; w?: MoveRecord; b?: MoveRecord }[] = [];
  const offset = startColor === 'b' ? 1 : 0;
  moves.forEach((m, i) => {
    const idx = Math.floor((i + offset) / 2);
    if (!rows[idx]) rows[idx] = { num: idx + 1 + startPly };
    if (m.color === 'w') rows[idx].w = m;
    else rows[idx].b = m;
  });
  const cell = (m?: MoveRecord) =>
    m ? (
      <button className={`mv ${viewPly === m.ply ? 'active' : ''}`} onClick={() => onSelect(m.ply)}>
        {m.san}
        {showClasses && m.cls && m.cls !== 'good' && m.cls !== 'best' && m.cls !== 'book' && <ClassBadge cls={m.cls} small />}
      </button>
    ) : (
      <span className="mv empty">…</span>
    );
  return (
    <div className="movelist" ref={ref}>
      {rows.length === 0 && <div className="muted small pad">No moves yet.</div>}
      {rows.map((r, i) =>
        r ? (
          <div className="mv-row" key={i}>
            <span className="mv-num">{r.num}.</span>
            {cell(r.w)}
            {cell(r.b)}
          </div>
        ) : null,
      )}
    </div>
  );
}

export function Clock({ ms, active }: { ms: number; active: boolean }) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, '0');
  return <span className={`clock ${active ? 'active' : ''} ${ms < 20000 ? 'low' : ''}`}>{`${m}:${ss}`}</span>;
}
