import type { MoveClass } from '../lib/evaluation';
import type { Phase, WeaknessTag } from '../lib/coach';

export type GameMode = 'training' | 'rated' | 'placement' | 'sparring' | 'drill';

export interface MoveRecord {
  ply: number; // 0-based index in this game
  san: string;
  uci: string;
  color: 'w' | 'b';
  fenBefore: string;
  fenAfter: string;
  byUser: boolean;
  cls?: MoveClass;
  accuracy?: number;
  /** White-perspective centipawns after the move (mate mapped to ±10000). */
  evalAfter?: number;
  evalBefore?: number;
  evalText?: string;
  bestUci?: string | null;
  bestSan?: string | null;
  bestPvSan?: string[];
  replyPvSan?: string[];
  explanation?: string;
  tags?: WeaknessTag[];
  phase?: Phase;
  timeMs?: number;
  clockLeftMs?: number;
  lowClock?: boolean;
}

export interface GameRecord {
  id: string;
  date: number;
  mode: GameMode;
  pgn: string;
  startFen: string;
  userColor: 'w' | 'b';
  botId: string;
  botName: string;
  botElo: number;
  userElo: number;
  eloDelta?: number;
  result: '1-0' | '0-1' | '1/2-1/2' | '*';
  userResult: 'win' | 'loss' | 'draw' | 'none';
  termination: string;
  moves: MoveRecord[];
  accuracy: { user: number; bot: number };
  phaseAccuracy: Partial<Record<Phase, number>>;
  opening?: string;
  counts: Record<MoveClass, number>;
  retriedMistakes?: MoveRecord[];
}

export interface Puzzle {
  id: string;
  gameId: string;
  fen: string;
  bestUci: string;
  bestSan: string;
  playedSan: string;
  cls: MoveClass;
  explanation: string;
  tags: WeaknessTag[];
  created: number;
  /** Leitner box: 0 = new/failed, 5+ = mastered. */
  box: number;
  due: number;
  attempts: number;
  successes: number;
  lastResult?: 'solved' | 'failed';
}

export interface PlacementState {
  active: boolean;
  gameIds: string[];
  startElo: number;
  botElo: number;
  estimate?: number;
  strengths?: Partial<Record<Phase, number>>;
  summary?: string[];
}

export interface Settings {
  sound: boolean;
  /** 0..1 */
  volume?: number;
  soundTheme?: 'wood' | 'felt' | 'marble' | 'arcade' | 'soft';
  /** AI coach (Claude). The API key itself is stored separately, never in this object. */
  aiCoach?: { enabled: boolean; provider?: 'anthropic' | 'openai'; model: string; openaiModel?: string; mode: 'every' | 'key' };
  evalBar: boolean;
  mode: 'training' | 'rated';
  timeControl: 'none' | '10+0' | '5+3' | '15+10';
  showCoordinates: boolean;
}

export interface EloPoint {
  date: number;
  elo: number;
  reason: string;
}
