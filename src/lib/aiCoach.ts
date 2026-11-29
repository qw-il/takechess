/**
 * AI coach: turns Stockfish's facts about a move into a short, plain-English
 * comment from Claude. The engine stays the source of truth — Claude only
 * explains. Any move Claude mentions that isn't in the provided lines or legal
 * in the position causes the comment to be discarded.
 *
 * Runs in the browser with the user's own API key (stored only in this
 * browser's localStorage, sent only to the Anthropic API).
 */
import Anthropic from '@anthropic-ai/sdk';
import { Chess } from 'chess.js';
import { CLASS_META } from './evaluation';
import type { MoveRecord } from '../state/types';

export interface AiModelOption {
  id: string;
  name: string;
  note: string;
  /** Server-side refusal fallback is available for this model. */
  serverFallback: boolean;
}

export const AI_MODELS: AiModelOption[] = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', note: 'Best explanations (recommended) · ≈ $0.01 per comment', serverFallback: true },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', note: 'Very good and quicker · ≈ $0.005 per comment', serverFallback: true },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'Fastest and cheapest · ≈ $0.0003 per comment', serverFallback: false },
];
export const DEFAULT_AI_MODEL = AI_MODELS[0].id;

const KEY_STORAGE = 'chess-ascent:anthropic-key';

export function getApiKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}

export function setApiKey(key: string) {
  try {
    if (key) localStorage.setItem(KEY_STORAGE, key.trim());
    else localStorage.removeItem(KEY_STORAGE);
  } catch {
    /* storage unavailable */
  }
  client = null;
}

let client: Anthropic | null = null;
let clientKey = '';
function getClient(): Anthropic | null {
  const key = getApiKey();
  if (!key) return null;
  if (!client || clientKey !== key) {
    // The key belongs to the user and lives only in their browser.
    client = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1 });
    clientKey = key;
  }
  return client;
}

const SYSTEM = `You are a warm, encouraging chess coach inside a training app. The student has just played a move in a practice game against a computer opponent, and you comment on it.

A chess engine (Stockfish) has already analysed the position. Its facts are given to you and are ground truth: agree with its verdict, and do not calculate new variations yourself.

Write 2-3 short sentences of plain English, pitched at the student's rating:
1. What the move does or aims for.
2. Whether it was good or bad and why, consistent with the engine's verdict.
3. How it may affect the game from here: the plan to follow next, or the threat or weakness to watch.

Rules:
- Only mention moves that appear in the facts (the move played, the engine's best line, the opponent's best reply line). Write them in standard algebraic notation exactly as given (for example Nf3, exd5, O-O).
- No evaluation numbers, no percentages, no headings, no bullet points.
- Be specific about squares and pieces; avoid generic advice.`;

export interface AiCoachInput {
  rec: MoveRecord;
  userColor: 'w' | 'b';
  rating: number;
}

function pawns(cp: number | undefined, userColor: 'w' | 'b') {
  if (cp === undefined) return 'unknown';
  const v = (userColor === 'w' ? cp : -cp) / 100;
  if (Math.abs(v) > 50) return v > 0 ? 'forced mate for the student' : 'forced mate for the opponent';
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
}

export function buildFacts({ rec, userColor, rating }: AiCoachInput): string {
  const moveNo = Math.floor(rec.ply / 2) + 1;
  const verdict = rec.cls ? CLASS_META[rec.cls].label : 'unknown';
  return [
    `Student plays ${userColor === 'w' ? 'White' : 'Black'} and is rated about ${rating}.`,
    `Game phase: ${rec.phase ?? 'unknown'}. Move ${moveNo}.`,
    `Position before the move (FEN): ${rec.fenBefore}`,
    `Move played: ${rec.san}`,
    `Engine verdict: ${verdict}.`,
    `Engine evaluation from the student's side, in pawns: before ${pawns(rec.evalBefore, userColor)}, after ${pawns(rec.evalAfter, userColor)}.`,
    rec.bestSan && rec.bestSan !== rec.san ? `Engine's best move instead: ${rec.bestSan}. Best line: ${(rec.bestPvSan ?? []).join(' ')}` : `This was the engine's top choice. Engine line from here: ${(rec.bestPvSan ?? []).join(' ')}`,
    rec.replyPvSan?.length ? `Opponent's best reply now: ${rec.replyPvSan[0]}. Line: ${rec.replyPvSan.join(' ')}` : '',
    rec.explanation ? `Pattern notes from the app: ${rec.explanation}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

/** Moves the comment may mention: legal moves around the position plus the engine lines. */
function allowedMoves(rec: MoveRecord): Set<string> {
  const strip = (s: string) => s.replace(/[+#!?]/g, '');
  const set = new Set<string>();
  for (const fen of [rec.fenBefore, rec.fenAfter]) {
    try {
      for (const m of new Chess(fen).moves()) set.add(strip(m));
    } catch {
      /* ignore */
    }
  }
  for (const m of [rec.san, rec.bestSan ?? '', ...(rec.bestPvSan ?? []), ...(rec.replyPvSan ?? [])]) if (m) set.add(strip(m));
  return set;
}

// Piece moves, pawn captures and castling. Bare squares ("e4") are left alone:
// they are normal in prose ("the knight on e4").
const MOVE_TOKEN = /\b(?:[KQRBN][a-h]?[1-8]?x?[a-h][1-8]|[a-h]x[a-h][1-8](?:=[QRBN])?)\b|O-O(?:-O)?/g;

export function findInventedMoves(text: string, rec: MoveRecord): string[] {
  const ok = allowedMoves(rec);
  return (text.match(MOVE_TOKEN) ?? []).filter((t) => !ok.has(t));
}

export class AiCoachError extends Error {
  constructor(
    message: string,
    public kind: 'no-key' | 'auth' | 'rate' | 'model' | 'network' | 'refusal' | 'invalid' | 'other',
  ) {
    super(message);
  }
}

const cache = new Map<string, string>();

/** Stream a coach comment for a move. `onText` receives the text so far. */
export async function streamMoveComment(input: AiCoachInput, model: string, onText: (text: string) => void, signal?: AbortSignal): Promise<string> {
  const key = `${model}|${input.rec.fenBefore}|${input.rec.uci}`;
  const hit = cache.get(key);
  if (hit) {
    onText(hit);
    return hit;
  }
  const c = getClient();
  if (!c) throw new AiCoachError('Add your Anthropic API key in Settings to turn on the AI coach.', 'no-key');
  const opt = AI_MODELS.find((m) => m.id === model) ?? AI_MODELS[0];

  let text = '';
  try {
    const stream = c.beta.messages.stream(
      {
        model: opt.id,
        max_tokens: 2000,
        // Short commentary: low effort keeps it quick; thinking stays adaptive (the default).
        output_config: { effort: 'low' },
        system: SYSTEM,
        messages: [{ role: 'user', content: buildFacts(input) }],
        // On a safety decline, let the API retry on a suitable model inside the same call.
        ...(opt.serverFallback ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const } : {}),
      },
      { signal },
    );
    for await (const event of stream) {
      if (event.type === 'content_block_delta' && event.delta.type === 'text_delta') {
        text += event.delta.text;
        onText(text);
      }
    }
    const final = await stream.finalMessage();
    if (final.stop_reason === 'refusal') throw new AiCoachError('The AI coach declined to comment on this move.', 'refusal');
  } catch (e) {
    if (e instanceof AiCoachError) throw e;
    if (e instanceof Anthropic.APIUserAbortError) throw e;
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError)
      throw new AiCoachError('Your API key was rejected. Check it in Settings.', 'auth');
    if (e instanceof Anthropic.NotFoundError) throw new AiCoachError(`${opt.name} isn't available for this API key. Pick another model in Settings.`, 'model');
    if (e instanceof Anthropic.RateLimitError) throw new AiCoachError('The AI coach is rate-limited right now. Try again in a moment.', 'rate');
    if (e instanceof Anthropic.APIConnectionError) throw new AiCoachError('Couldn’t reach the AI service. Check your connection.', 'network');
    if (e instanceof Anthropic.APIError) throw new AiCoachError(`AI coach error (${e.status ?? 'unknown'}).`, 'other');
    throw e;
  }

  text = text.trim();
  const invented = findInventedMoves(text, input.rec);
  if (invented.length) {
    console.warn('[ai-coach] discarded comment mentioning moves not in the analysis:', invented);
    throw new AiCoachError('The AI comment referenced a move that isn’t in the analysis, so it was hidden.', 'invalid');
  }
  cache.set(key, text);
  return text;
}

/** Minimal request to check a key + model. */
export async function testAiKey(model: string): Promise<void> {
  const c = getClient();
  if (!c) throw new AiCoachError('No API key saved.', 'no-key');
  try {
    await c.messages.create({ model, max_tokens: 256, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Reply with the single word: ready' }] });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AiCoachError('The API key was rejected.', 'auth');
    if (e instanceof Anthropic.NotFoundError) throw new AiCoachError('This model isn’t available for this key.', 'model');
    if (e instanceof Anthropic.RateLimitError) throw new AiCoachError('Rate-limited — the key works, try again shortly.', 'rate');
    if (e instanceof Anthropic.APIConnectionError) throw new AiCoachError('Couldn’t reach api.anthropic.com.', 'network');
    if (e instanceof Anthropic.APIError) throw new AiCoachError(`API error ${e.status ?? ''}`.trim(), 'other');
    throw e;
  }
}
