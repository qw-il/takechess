import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js';
import { analyze } from '../engine/engine';
import { chooseBotMove, isLegalUci, type Bot } from './bots';
import { classifyMove, formatEval, resultEval, terminalResult, eloFromAccuracy, winProb, type Eval, type MoveClass } from './evaluation';
import { explainMove, gamePhase, isSacrifice, materialBalance, pvToSan, uciToMove, uciToSan } from './coach';
import { isBookLine } from '../data/openings';
import { sfx } from './sound';
import type { GameMode, MoveRecord } from '../state/types';

export const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

export interface GameSetup {
  id: string;
  startFen: string;
  /** SAN moves already played to reach startFen (used for opening/book detection). */
  preMoves?: string[];
  userColor: Color;
  bot: Bot;
  botElo: number;
  mode: GameMode;
  feedback: boolean;
  allowTakeback: boolean;
  timeControl: { base: number; inc: number } | null;
  adaptive?: boolean;
  goal?: 'mate' | 'win' | 'draw';
}

export interface GameResult {
  result: '1-0' | '0-1' | '1/2-1/2';
  reason: string;
  userResult: 'win' | 'loss' | 'draw';
  goalMet?: boolean;
}

export interface FinishedGame {
  setup: GameSetup;
  moves: MoveRecord[];
  result: GameResult;
  retracted: MoveRecord[];
  finalBotElo: number;
}

const BAD: MoveClass[] = ['mistake', 'blunder'];

export function useChessGame(setup: GameSetup, onFinish?: (g: FinishedGame) => void) {
  const [moves, setMovesState] = useState<MoveRecord[]>([]);
  const movesRef = useRef<MoveRecord[]>([]);
  const [evalWhite, setEvalWhite] = useState<Eval | null>(null);
  const [botThinking, setBotThinking] = useState(false);
  const [awaiting, setAwaiting] = useState(false);
  const [coachPly, setCoachPly] = useState<number | null>(null);
  const [showWhy, setShowWhy] = useState(false);
  const [hint, setHint] = useState<Square | null>(null);
  const [premove, setPremoveState] = useState<{ from: Square; to: Square; promotion?: PieceSymbol } | null>(null);
  const premoveRef = useRef<typeof premove>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const resultRef = useRef<GameResult | null>(null);
  const [clocks, setClocks] = useState<{ w: number; b: number } | null>(null);
  const clocksRef = useRef<{ w: number; b: number } | null>(null);
  const [fx, setFx] = useState<{ animate: { from: Square; to: Square; key: number } | null; capture: { square: Square; key: number } | null; shatter: { square: Square; color: Color; key: number } | null }>({ animate: null, capture: null, shatter: null });
  const [botElo, setBotEloState] = useState(setup.botElo);
  const botEloRef = useRef(setup.botElo);
  const genRef = useRef(0);
  const pendingRef = useRef<Promise<unknown>[]>([]);
  const retractedRef = useRef<MoveRecord[]>([]);
  const turnStartRef = useRef(performance.now());
  const setupRef = useRef(setup);
  setupRef.current = setup;
  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const setMoves = useCallback((fn: (m: MoveRecord[]) => MoveRecord[]) => {
    movesRef.current = fn(movesRef.current);
    setMovesState(movesRef.current);
  }, []);

  const currentFen = () => (movesRef.current.length ? movesRef.current[movesRef.current.length - 1].fenAfter : setupRef.current.startFen);
  const fen = moves.length ? moves[moves.length - 1].fenAfter : setup.startFen;

  // ───────── reset on new game ─────────
  useEffect(() => {
    genRef.current++;
    movesRef.current = [];
    setMovesState([]);
    setEvalWhite(null);
    setBotThinking(false);
    setAwaiting(false);
    setCoachPly(null);
    setShowWhy(false);
    setHint(null);
    premoveRef.current = null;
    setPremoveState(null);
    resultRef.current = null;
    setResult(null);
    retractedRef.current = [];
    pendingRef.current = [];
    botEloRef.current = setup.botElo;
    setBotEloState(setup.botElo);
    const tc = setup.timeControl;
    clocksRef.current = tc ? { w: tc.base, b: tc.base } : null;
    setClocks(clocksRef.current);
    setFx({ animate: null, capture: null, shatter: null });
    turnStartRef.current = performance.now();
    const stm = setup.startFen.split(' ')[1] as Color;
    if (stm !== setup.userColor) {
      const g = genRef.current;
      setTimeout(() => g === genRef.current && botMove(), 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setup.id]);

  // ───────── live eval for the eval bar ─────────
  useEffect(() => {
    let alive = true;
    const c = new Chess(fen);
    if (c.isGameOver()) {
      setEvalWhite(resultEval(terminalResult(fen, c.isCheckmate()), fen));
      return;
    }
    analyze(fen).then((r) => {
      if (alive && r.lines.length) setEvalWhite(resultEval(r, fen));
    });
    return () => {
      alive = false;
    };
  }, [fen]);

  // ───────── clocks ─────────
  useEffect(() => {
    if (!setup.timeControl || result) return;
    const id = setInterval(() => {
      const c = clocksRef.current;
      if (!c || resultRef.current) return;
      if (!movesRef.current.length) return; // clock starts after the first move
      const stm = currentFen().split(' ')[1] as Color;
      const next = { ...c, [stm]: Math.max(0, c[stm] - 200) };
      clocksRef.current = next;
      setClocks(next);
      if (next[stm] <= 0) {
        const userLost = stm === setupRef.current.userColor;
        finish({ result: stm === 'w' ? '0-1' : '1-0', reason: 'Time out', userResult: userLost ? 'loss' : 'win' });
      }
    }, 200);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setup.id, result]);

  // ───────── helpers ─────────
  function finish(r: GameResult) {
    if (resultRef.current) return;
    resultRef.current = r;
    setResult(r);
    setBotThinking(false);
    setAwaiting(false);
    genRef.current++;
    sfx.gameEnd();
    // Defer so the classification of the final move (tracked right after it is played) is included.
    setTimeout(() => {
      Promise.allSettled([...pendingRef.current]).then(() => {
        onFinishRef.current?.({ setup: setupRef.current, moves: movesRef.current, result: r, retracted: retractedRef.current, finalBotElo: botEloRef.current });
      });
    }, 0);
  }

  function checkGameOver(c: Chess, mover: Color): boolean {
    const user = setupRef.current.userColor;
    if (c.isCheckmate()) {
      const kingSq = c.findPiece({ type: 'k', color: c.turn() })[0];
      setFx((f) => ({ ...f, shatter: { square: kingSq, color: c.turn(), key: Date.now() } }));
      setTimeout(() => sfx.shatter(), 120);
      const g = setupRef.current.goal;
      finish({ result: mover === 'w' ? '1-0' : '0-1', reason: 'Checkmate', userResult: mover === user ? 'win' : 'loss', goalMet: !!g && g !== 'draw' && mover === user });
      return true;
    }
    let reason: string | null = null;
    if (c.isStalemate()) reason = 'Stalemate';
    else if (c.isInsufficientMaterial()) reason = 'Insufficient material';
    else if (c.isThreefoldRepetition()) reason = 'Threefold repetition';
    else if (c.isDrawByFiftyMoves()) reason = '50-move rule';
    if (reason) {
      finish({ result: '1/2-1/2', reason, userResult: 'draw', goalMet: setupRef.current.goal === 'draw' });
      return true;
    }
    return false;
  }

  function playUci(uci: string, byUser: boolean): MoveRecord | null {
    if (resultRef.current) return null;
    const fenBefore = currentFen();
    const c = new Chess(fenBefore);
    // Threefold detection needs history: replay from start.
    const full = new Chess(setupRef.current.startFen);
    for (const m of movesRef.current) full.move(m.uci.length > 4 ? uciToMove(m.uci) : uciToMove(m.uci));
    let mv;
    try {
      mv = full.move(uciToMove(uci));
      c.move(uciToMove(uci));
    } catch {
      return null;
    }
    const now = performance.now();
    const tc = setupRef.current.timeControl;
    let clockLeftMs: number | undefined;
    if (tc && clocksRef.current) {
      const nc = { ...clocksRef.current, [mv.color]: clocksRef.current[mv.color] + (movesRef.current.length ? tc.inc : 0) };
      clocksRef.current = nc;
      setClocks(nc);
      clockLeftMs = nc[mv.color];
    }
    const rec: MoveRecord = {
      ply: movesRef.current.length,
      san: mv.san,
      uci: mv.lan,
      color: mv.color,
      fenBefore,
      fenAfter: mv.after,
      byUser,
      timeMs: Math.round(now - turnStartRef.current),
      clockLeftMs,
      lowClock: tc ? (clockLeftMs ?? tc.base) < tc.base * 0.15 : false,
      phase: gamePhase(fenBefore, movesRef.current.length),
    };
    turnStartRef.current = now;
    setMoves((m) => [...m, rec]);
    const key = Date.now();
    setFx((f) => ({ ...f, animate: byUser ? null : { from: mv.from, to: mv.to, key }, capture: mv.captured ? { square: mv.to, key } : f.capture }));
    if (full.inCheck()) sfx.check();
    else if (mv.captured) sfx.capture();
    else sfx.move();
    checkGameOver(full, mv.color);
    return rec;
  }

  async function classify(rec: MoveRecord): Promise<MoveRecord> {
    const before = await analyze(rec.fenBefore);
    const afterChess = new Chess(rec.fenAfter);
    const after = afterChess.isGameOver() ? terminalResult(rec.fenAfter, afterChess.isCheckmate()) : await analyze(rec.fenAfter);
    const s = setupRef.current;
    const sanHist = [...(s.preMoves ?? []), ...movesRef.current.slice(0, rec.ply + 1).map((m) => m.san)];
    const isBook = (s.startFen === START_FEN || !!s.preMoves) && isBookLine(sanHist);
    const out = classifyMove({ before, after, moveUci: rec.uci, mover: rec.color, sacrificed: isSacrifice(rec.fenBefore, rec.uci), ply: rec.ply, isBook });
    const replyLine = after.lines[0];
    const exp = explainMove({
      fenBefore: rec.fenBefore,
      moveUci: rec.uci,
      cls: out.cls,
      bestUci: out.bestUci,
      bestPv: before.lines[0]?.pv ?? [],
      replyPv: replyLine?.pv ?? [],
      replyMate: replyLine?.mate ?? null,
      ply: rec.ply,
    });
    const tags = [...exp.tags];
    if (rec.lowClock && BAD.includes(out.cls)) tags.push('timeTrouble');
    const updated: MoveRecord = {
      ...rec,
      cls: out.cls,
      accuracy: out.accuracy,
      evalBefore: evalCp(out.evalBefore),
      evalAfter: evalCp(out.evalAfter),
      evalText: formatEval(out.evalAfter),
      bestUci: out.bestUci,
      bestSan: out.bestUci ? uciToSan(rec.fenBefore, out.bestUci) : null,
      bestPvSan: pvToSan(rec.fenBefore, before.lines[0]?.pv ?? [], 6),
      replyPvSan: pvToSan(rec.fenAfter, replyLine?.pv ?? [], 5),
      explanation: exp.text,
      tags,
    };
    setMoves((m) => m.map((x) => (x.ply === rec.ply && x.uci === rec.uci ? updated : x)));
    return updated;
  }

  function track<T>(p: Promise<T>): Promise<T> {
    pendingRef.current.push(p);
    return p;
  }

  function adapt() {
    const s = setupRef.current;
    if (!s.adaptive) return;
    const userMoves = movesRef.current.filter((m) => m.byUser && m.accuracy !== undefined && m.cls !== 'book');
    if (userMoves.length < 3 || userMoves.length % 3 !== 0) return;
    const recent = userMoves.slice(-6);
    const avg = recent.reduce((a, m) => a + (m.accuracy ?? 0), 0) / recent.length;
    const blunders = recent.filter((m) => m.cls === 'blunder').length;
    const target = eloFromAccuracy(avg) - blunders * 80;
    const next = Math.round(Math.max(400, Math.min(2500, botEloRef.current * 0.55 + target * 0.45)) / 25) * 25;
    botEloRef.current = next;
    setBotEloState(next);
  }

  function checkGoal(rec: MoveRecord) {
    const s = setupRef.current;
    if (!s.goal || resultRef.current || !rec.byUser || rec.evalAfter === undefined) return;
    const wpUser = s.userColor === 'w' ? winProb({ cp: rec.evalAfter, mate: null }) : 1 - winProb({ cp: rec.evalAfter, mate: null });
    if (s.goal === 'win') {
      const bal = materialBalance(rec.fenAfter, s.userColor);
      if (wpUser > 0.97 && bal >= 5 && Math.abs(rec.evalAfter) >= 600) {
        finish({ result: s.userColor === 'w' ? '1-0' : '0-1', reason: 'Winning position secured', userResult: 'win', goalMet: true });
      }
    } else if (s.goal === 'draw') {
      const userMoves = movesRef.current.filter((m) => m.byUser).length;
      if (userMoves >= 25 && wpUser > 0.3) finish({ result: '1/2-1/2', reason: 'Draw held', userResult: 'draw', goalMet: true });
    }
  }

  async function botMove() {
    if (resultRef.current) return;
    const g = genRef.current;
    const s = setupRef.current;
    const fenNow = currentFen();
    if ((fenNow.split(' ')[1] as Color) === s.userColor) return;
    setBotThinking(true);
    const t0 = performance.now();
    let uci: string | null = null;
    try {
      uci = await chooseBotMove(fenNow, botEloRef.current, s.bot.style);
    } catch (e) {
      console.error(e);
    }
    if (!uci) {
      const legal = new Chess(fenNow).moves({ verbose: true });
      uci = legal.length ? legal[Math.floor(Math.random() * legal.length)].lan : null;
    }
    // Human-ish pacing.
    const minDelay = 350 + Math.random() * 500;
    const spent = performance.now() - t0;
    if (spent < minDelay) await new Promise((r) => setTimeout(r, minDelay - spent));
    if (g !== genRef.current || resultRef.current || !uci) {
      if (g === genRef.current) setBotThinking(false);
      return;
    }
    setBotThinking(false);
    const rec = playUci(uci, false);
    if (rec) track(classify(rec));
    // Execute queued premove.
    const pm = premoveRef.current;
    premoveRef.current = null;
    setPremoveState(null);
    if (pm && !resultRef.current) {
      const u = pm.from + pm.to + (pm.promotion ?? '');
      if (isLegalUci(currentFen(), u)) setTimeout(() => userMove(pm.from, pm.to, pm.promotion), 60);
    }
  }

  function userMove(from: Square, to: Square, promotion?: PieceSymbol): boolean {
    if (resultRef.current || awaitingRef.current) return false;
    const s = setupRef.current;
    const fenNow = currentFen();
    if ((fenNow.split(' ')[1] as Color) !== s.userColor) return false;
    const uci = from + to + (promotion ?? '');
    if (!isLegalUci(fenNow, uci)) {
      // Pawn to last rank without explicit promotion: default to queen.
      if (!promotion && isLegalUci(fenNow, uci + 'q')) return userMove(from, to, 'q');
      return false;
    }
    const g = genRef.current;
    setHint(null);
    setShowWhy(false);
    const rec = playUci(uci, true);
    if (!rec) return false;
    setCoachPly(s.feedback ? rec.ply : null);
    const p = track(classify(rec));
    const pauseOnMistakes = s.feedback && s.allowTakeback;
    p.then((u) => {
      if (g !== genRef.current) return;
      if (s.feedback && u.cls) {
        if (u.cls === 'brilliant' || u.cls === 'great') sfx.brilliant();
        else if (BAD.includes(u.cls)) sfx.bad();
      }
      adapt();
      checkGoal(u);
      if (pauseOnMistakes) {
        if (u.cls && BAD.includes(u.cls) && !resultRef.current) {
          awaitingRef.current = true;
          setAwaiting(true);
        } else botMove();
      }
    });
    if (!pauseOnMistakes) botMove();
    return true;
  }

  const awaitingRef = useRef(false);

  function continueGame() {
    if (!awaitingRef.current) {
      setCoachPly(null);
      return;
    }
    awaitingRef.current = false;
    setAwaiting(false);
    setCoachPly(null);
    setShowWhy(false);
    botMove();
  }

  /** Undo the last user move (and bot reply, if any). */
  function takeback() {
    const s = setupRef.current;
    if (!s.allowTakeback || resultRef.current) return;
    const ms = movesRef.current;
    if (!ms.length) return;
    let cut = ms.length - 1;
    while (cut >= 0 && !ms[cut].byUser) cut--;
    if (cut < 0) return;
    genRef.current++;
    const removed = ms.slice(cut);
    for (const r of removed) if (r.byUser && r.cls && BAD.includes(r.cls)) retractedRef.current.push(r);
    setMoves(() => ms.slice(0, cut));
    awaitingRef.current = false;
    setAwaiting(false);
    setBotThinking(false);
    setCoachPly(null);
    setShowWhy(false);
    setHint(null);
    premoveRef.current = null;
    setPremoveState(null);
    setFx({ animate: null, capture: null, shatter: null });
    turnStartRef.current = performance.now();
  }

  async function showHint() {
    const f = currentFen();
    const r = await analyze(f);
    const best = r.lines[0]?.move;
    if (best && f === currentFen()) setHint(best.slice(0, 2) as Square);
  }

  function resign() {
    if (resultRef.current) return;
    const u = setupRef.current.userColor;
    finish({ result: u === 'w' ? '0-1' : '1-0', reason: 'Resignation', userResult: 'loss' });
  }

  function setPremove(pm: { from: Square; to: Square; promotion?: PieceSymbol } | null) {
    premoveRef.current = pm;
    setPremoveState(pm);
  }

  const coachRec = coachPly !== null ? moves[coachPly] : null;

  const lastMove = useMemo(() => {
    const m = moves[moves.length - 1];
    return m ? { from: m.uci.slice(0, 2) as Square, to: m.uci.slice(2, 4) as Square } : null;
  }, [moves]);

  return {
    fen,
    moves,
    evalWhite,
    botThinking,
    awaiting,
    coachRec,
    showWhy,
    setShowWhy,
    hint,
    premove,
    setPremove,
    result,
    clocks,
    fx,
    botElo,
    lastMove,
    userMove,
    takeback,
    continueGame,
    dismissCoach: () => setCoachPly(null),
    showHint,
    resign,
  };
}

function evalCp(e: Eval): number {
  if (e.mate !== null) return e.mate > 0 ? 10000 - e.mate * 10 : -10000 - e.mate * 10;
  return Math.max(-100000, Math.min(100000, e.cp ?? 0));
}

export type ChessGame = ReturnType<typeof useChessGame>;
