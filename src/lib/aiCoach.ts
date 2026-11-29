/**
 * AI coach: turns Stockfish's facts about a move into a short, plain-English
 * comment from Claude. The engine stays the source of truth — Claude only
 * explains. Any move Claude mentions that isn't in the provided lines or legal
 * in the position causes the comment to be discarded.
 *
 * Two providers: Anthropic (Claude) and OpenAI (GPT). Runs in the browser with
 * the user's own API key, stored only in this browser's localStorage and sent
 * only to that provider's API.
 */

export type AiProvider = 'anthropic' | 'openai';

export const AI_PROVIDERS: { id: AiProvider; name: string; keyHint: string; console: string }[] = [
  { id: 'anthropic', name: 'Claude (Anthropic)', keyHint: 'sk-ant-…', console: 'console.anthropic.com' },
  { id: 'openai', name: 'GPT (OpenAI)', keyHint: 'sk-…', console: 'platform.openai.com' },
];
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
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

const KEY_STORAGE: Record<AiProvider, string> = {
  anthropic: 'chess-ascent:anthropic-key',
  openai: 'chess-ascent:openai-key',
};

export function getApiKey(provider: AiProvider = 'anthropic'): string {
  try {
    return localStorage.getItem(KEY_STORAGE[provider]) ?? '';
  } catch {
    return '';
  }
}

export function setApiKey(provider: AiProvider, key: string) {
  try {
    if (key) localStorage.setItem(KEY_STORAGE[provider], key.trim());
    else localStorage.removeItem(KEY_STORAGE[provider]);
  } catch {
    /* storage unavailable */
  }
  anthropicClient = null;
  openaiClient = null;
}

// The keys belong to the user and live only in their browser, hence the browser flags.
let anthropicClient: Anthropic | null = null;
let anthropicKey = '';
function getAnthropic(): Anthropic | null {
  const key = getApiKey('anthropic');
  if (!key) return null;
  if (!anthropicClient || anthropicKey !== key) {
    anthropicClient = new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1 });
    anthropicKey = key;
  }
  return anthropicClient;
}

let openaiClient: OpenAI | null = null;
let openaiKey = '';
function getOpenAI(): OpenAI | null {
  const key = getApiKey('openai');
  if (!key) return null;
  if (!openaiClient || openaiKey !== key) {
    openaiClient = new OpenAI({ apiKey: key, dangerouslyAllowBrowser: true, maxRetries: 1 });
    openaiKey = key;
  }
  return openaiClient;
}

/** Chat-capable GPT models this key can use, newest first. */
export async function listOpenAiModels(): Promise<string[]> {
  const c = getOpenAI();
  if (!c) throw new AiCoachError('No OpenAI key saved.', 'no-key');
  try {
    const all: { id: string; created: number }[] = [];
    for await (const m of c.models.list()) all.push({ id: m.id, created: m.created });
    return all
      .filter((m) => /^(gpt-|o\d|chatgpt)/.test(m.id) && !/(audio|realtime|transcribe|tts|image|search|embedding|moderation|instruct|codex)/.test(m.id))
      .sort((a, b) => b.created - a.created)
      .map((m) => m.id);
  } catch (e) {
    throw mapOpenAiError(e, 'models');
  }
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

export interface AiChoice {
  provider: AiProvider;
  model: string;
}

/** Stream a coach comment for a move. `onText` receives the text so far. */
export async function streamMoveComment(input: AiCoachInput, choice: AiChoice, onText: (text: string) => void, signal?: AbortSignal): Promise<string> {
  const key = `${choice.provider}|${choice.model}|${input.rec.fenBefore}|${input.rec.uci}`;
  const hit = cache.get(key);
  if (hit) {
    onText(hit);
    return hit;
  }
  const raw = choice.provider === 'openai' ? await streamOpenAi(input, choice.model, onText, signal) : await streamAnthropic(input, choice.model, onText, signal);
  const text = raw.trim();
  const invented = findInventedMoves(text, input.rec);
  if (invented.length) {
    console.warn('[ai-coach] discarded comment mentioning moves not in the analysis:', invented);
    throw new AiCoachError('The AI comment referenced a move that isn’t in the analysis, so it was hidden.', 'invalid');
  }
  cache.set(key, text);
  return text;
}

async function streamAnthropic(input: AiCoachInput, model: string, onText: (text: string) => void, signal?: AbortSignal): Promise<string> {
  const c = getAnthropic();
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
      throw new AiCoachError('Your Anthropic API key was rejected. Check it in Settings.', 'auth');
    if (e instanceof Anthropic.NotFoundError) throw new AiCoachError(`${opt.name} isn't available for this API key. Pick another model in Settings.`, 'model');
    if (e instanceof Anthropic.RateLimitError) throw new AiCoachError('The AI coach is rate-limited right now. Try again in a moment.', 'rate');
    if (e instanceof Anthropic.APIConnectionError) throw new AiCoachError('Couldn’t reach the AI service. Check your connection.', 'network');
    if (e instanceof Anthropic.APIError) throw new AiCoachError(`AI coach error (${e.status ?? 'unknown'}).`, 'other');
    throw e;
  }
  return text;
}

function mapOpenAiError(e: unknown, what: 'models' | 'chat', model?: string): unknown {
  if (e instanceof AiCoachError || e instanceof OpenAI.APIUserAbortError) return e;
  if (e instanceof OpenAI.AuthenticationError || e instanceof OpenAI.PermissionDeniedError) return new AiCoachError('Your OpenAI API key was rejected. Check it in Settings.', 'auth');
  if (e instanceof OpenAI.NotFoundError) return new AiCoachError(what === 'models' ? 'Couldn’t list models for this key.' : `${model} isn't available for this API key. Pick another model in Settings.`, 'model');
  if (e instanceof OpenAI.RateLimitError) return new AiCoachError('OpenAI is rate-limiting this key (or it has no credit). Try again later.', 'rate');
  if (e instanceof OpenAI.BadRequestError) return new AiCoachError(`OpenAI rejected the request for ${model ?? 'this model'} — try another model.`, 'model');
  if (e instanceof OpenAI.APIConnectionError) return new AiCoachError('Couldn’t reach the OpenAI API. Check your connection.', 'network');
  if (e instanceof OpenAI.APIError) return new AiCoachError(`OpenAI error (${e.status ?? 'unknown'}).`, 'other');
  return e;
}

async function streamOpenAi(input: AiCoachInput, model: string, onText: (text: string) => void, signal?: AbortSignal): Promise<string> {
  const c = getOpenAI();
  if (!c) throw new AiCoachError('Add your OpenAI API key in Settings to turn on the AI coach.', 'no-key');
  if (!model) throw new AiCoachError('Choose a GPT model in Settings.', 'model');
  let text = '';
  try {
    const stream = await c.chat.completions.create(
      {
        model,
        stream: true,
        // Room for reasoning models' hidden reasoning plus the short answer.
        max_completion_tokens: 4000,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: buildFacts(input) },
        ],
      },
      { signal },
    );
    let finish: string | null = null;
    for await (const chunk of stream) {
      const choice = chunk.choices[0];
      const delta = choice?.delta?.content;
      if (delta) {
        text += delta;
        onText(text);
      }
      if (choice?.finish_reason) finish = choice.finish_reason;
    }
    if (finish === 'content_filter') throw new AiCoachError('The AI coach declined to comment on this move.', 'refusal');
    if (!text.trim()) throw new AiCoachError('The model returned an empty comment — try another model.', 'model');
  } catch (e) {
    throw mapOpenAiError(e, 'chat', model);
  }
  return text;
}

/** Minimal request to check a key + model. */
export async function testAiKey(choice: AiChoice): Promise<void> {
  if (choice.provider === 'openai') {
    const c = getOpenAI();
    if (!c) throw new AiCoachError('No OpenAI key saved.', 'no-key');
    if (!choice.model) throw new AiCoachError('Choose a GPT model first.', 'model');
    try {
      await c.chat.completions.create({ model: choice.model, max_completion_tokens: 2000, messages: [{ role: 'user', content: 'Reply with the single word: ready' }] });
    } catch (e) {
      throw mapOpenAiError(e, 'chat', choice.model);
    }
    return;
  }
  const c = getAnthropic();
  if (!c) throw new AiCoachError('No Anthropic key saved.', 'no-key');
  try {
    await c.messages.create({ model: choice.model, max_tokens: 256, output_config: { effort: 'low' }, messages: [{ role: 'user', content: 'Reply with the single word: ready' }] });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) throw new AiCoachError('The API key was rejected.', 'auth');
    if (e instanceof Anthropic.NotFoundError) throw new AiCoachError('This model isn’t available for this key.', 'model');
    if (e instanceof Anthropic.RateLimitError) throw new AiCoachError('Rate-limited — the key works, try again shortly.', 'rate');
    if (e instanceof Anthropic.APIConnectionError) throw new AiCoachError('Couldn’t reach api.anthropic.com.', 'network');
    if (e instanceof Anthropic.APIError) throw new AiCoachError(`API error ${e.status ?? ''}`.trim(), 'other');
    throw e;
  }
}
