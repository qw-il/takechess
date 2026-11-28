/**
 * Thin promise-based wrapper around Stockfish (WASM) running in a Web Worker.
 * Jobs are serialised per worker: each job sends UCI commands and resolves
 * when the engine reports `bestmove`.
 */

export interface EngineLine {
  /** First move of the line, UCI notation (e.g. e2e4). */
  move: string;
  pv: string[];
  /** Score from the side-to-move's perspective. */
  cp: number | null;
  mate: number | null;
  depth: number;
}

export interface AnalysisResult {
  fen: string;
  bestmove: string | null;
  lines: EngineLine[];
  depth: number;
}

type Job = {
  commands: string[];
  onLine?: (line: string) => void;
  resolve: (lines: string[]) => void;
  reject: (e: unknown) => void;
};

const ENGINE_URL = `${import.meta.env.BASE_URL}stockfish/stockfish-18-lite-single.js`;

class EngineWorker {
  private worker: Worker | null = null;
  private ready: Promise<void> | null = null;
  private queue: Job[] = [];
  private current: { job: Job; buffer: string[] } | null = null;
  private readyResolve: (() => void) | null = null;
  failed = false;

  constructor(private name: string) {}

  start(): Promise<void> {
    if (this.ready) return this.ready;
    this.ready = new Promise<void>((resolve, reject) => {
      try {
        this.worker = new Worker(ENGINE_URL);
      } catch (e) {
        this.failed = true;
        reject(e);
        return;
      }
      this.readyResolve = resolve;
      this.worker.onmessage = (ev: MessageEvent) => this.onMessage(String(ev.data));
      this.worker.onerror = (ev) => {
        console.error(`[engine:${this.name}]`, ev.message);
        this.failed = true;
        reject(ev);
      };
      this.worker.postMessage('uci');
      this.worker.postMessage('setoption name Hash value 16');
      this.worker.postMessage('isready');
    });
    return this.ready;
  }

  private onMessage(line: string) {
    if (this.readyResolve && line.startsWith('readyok')) {
      const r = this.readyResolve;
      this.readyResolve = null;
      r();
      this.pump();
      return;
    }
    if (!this.current) return;
    this.current.buffer.push(line);
    this.current.job.onLine?.(line);
    if (line.startsWith('bestmove')) {
      const { job, buffer } = this.current;
      this.current = null;
      job.resolve(buffer);
      this.pump();
    }
  }

  private pump() {
    if (this.current || this.readyResolve || !this.worker) return;
    const job = this.queue.shift();
    if (!job) return;
    this.current = { job, buffer: [] };
    for (const c of job.commands) this.worker.postMessage(c);
  }

  run(commands: string[], onLine?: (line: string) => void): Promise<string[]> {
    return this.start().then(
      () =>
        new Promise<string[]>((resolve, reject) => {
          this.queue.push({ commands, onLine, resolve, reject });
          this.pump();
        }),
    );
  }

  /** Drop queued (not yet started) jobs; they resolve with no output. */
  clearQueue() {
    const q = this.queue;
    this.queue = [];
    q.forEach((j) => j.resolve([]));
  }

  stop() {
    this.worker?.postMessage('stop');
  }
}

function parseInfo(lines: string[], fen: string): AnalysisResult {
  const byPv = new Map<number, EngineLine>();
  let bestmove: string | null = null;
  let depth = 0;
  for (const line of lines) {
    if (line.startsWith('bestmove')) {
      const m = line.split(' ')[1];
      bestmove = m && m !== '(none)' ? m : null;
      continue;
    }
    if (!line.startsWith('info') || !line.includes(' pv ')) continue;
    if (line.includes('lowerbound') || line.includes('upperbound')) continue;
    const tok = line.split(' ');
    const get = (k: string) => {
      const i = tok.indexOf(k);
      return i >= 0 ? tok[i + 1] : undefined;
    };
    const d = Number(get('depth') ?? 0);
    const multipv = Number(get('multipv') ?? 1);
    const scoreIdx = tok.indexOf('score');
    let cp: number | null = null;
    let mate: number | null = null;
    if (scoreIdx >= 0) {
      if (tok[scoreIdx + 1] === 'cp') cp = Number(tok[scoreIdx + 2]);
      else if (tok[scoreIdx + 1] === 'mate') mate = Number(tok[scoreIdx + 2]);
    }
    const pv = tok.slice(tok.indexOf('pv') + 1);
    const prev = byPv.get(multipv);
    if (!prev || d >= prev.depth) {
      byPv.set(multipv, { move: pv[0], pv, cp, mate, depth: d });
    }
    depth = Math.max(depth, d);
  }
  const result = [...byPv.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  return { fen, bestmove, lines: result, depth };
}

export interface AnalyzeOptions {
  depth?: number;
  multipv?: number;
  movetime?: number;
}

/** Analysis engine (eval bar, move classification, puzzles). */
const analysisWorker = new EngineWorker('analysis');
/** Opponent engine (bots). Separate worker so bot thinking never blocks feedback. */
const botWorker = new EngineWorker('bot');

const cache = new Map<string, AnalysisResult>();
const inflight = new Map<string, Promise<AnalysisResult>>();
const cacheKey = (fen: string, o: AnalyzeOptions) => `${fen}|${o.depth}|${o.multipv}`;

export function analyze(fen: string, opts: AnalyzeOptions = {}): Promise<AnalysisResult> {
  const o = { depth: opts.depth ?? 12, multipv: opts.multipv ?? 2, movetime: opts.movetime ?? 2500 };
  const key = cacheKey(fen, o);
  const hit = cache.get(key);
  if (hit) return Promise.resolve(hit);
  const pending = inflight.get(key);
  if (pending) return pending;
  const p = analysisWorker
    .run([
      `setoption name MultiPV value ${o.multipv}`,
      'setoption name UCI_LimitStrength value false',
      `position fen ${fen}`,
      `go depth ${o.depth} movetime ${o.movetime}`,
    ])
    .then((lines) => {
      const r = parseInfo(lines, fen);
      if (r.lines.length) {
        cache.set(key, r);
        if (cache.size > 4000) cache.delete(cache.keys().next().value as string);
      }
      inflight.delete(key);
      return r;
    });
  inflight.set(key, p);
  return p;
}

/** Multi-PV search on the bot worker (used for human-like move sampling). */
export function botSearch(fen: string, depth: number, multipv: number, movetime = 1500): Promise<AnalysisResult> {
  return botWorker
    .run([
      'setoption name UCI_LimitStrength value false',
      `setoption name MultiPV value ${multipv}`,
      `position fen ${fen}`,
      `go depth ${depth} movetime ${movetime}`,
    ])
    .then((l) => parseInfo(l, fen));
}

/** Strength-limited search using Stockfish's own UCI_Elo (1320–3190). */
export function botLimited(fen: string, elo: number, movetime: number): Promise<AnalysisResult> {
  const clamped = Math.max(1320, Math.min(3190, Math.round(elo)));
  return botWorker
    .run([
      'setoption name MultiPV value 1',
      'setoption name UCI_LimitStrength value true',
      `setoption name UCI_Elo value ${clamped}`,
      `position fen ${fen}`,
      `go movetime ${movetime}`,
    ])
    .then((l) => parseInfo(l, fen));
}

export function warmUp() {
  analysisWorker.start().catch(() => undefined);
  botWorker.start().catch(() => undefined);
}

export function clearAnalysisQueue() {
  analysisWorker.clearQueue();
  inflight.clear();
}

export function engineFailed() {
  return analysisWorker.failed || botWorker.failed;
}
