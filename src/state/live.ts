import { create } from 'zustand';
import type { MoveRecord } from './types';

/** Ephemeral state shared between the active game view and the right panel. */
interface LiveState {
  active: boolean;
  moves: MoveRecord[];
  botId: string | null;
  canTakeback: boolean;
  takeback: (() => void) | null;
  coachNonce: number;
  modeLabel: string | null;
  set(p: Partial<LiveState>): void;
  askCoach(): void;
}

export const useLive = create<LiveState>()((set, get) => ({
  active: false,
  moves: [],
  botId: null,
  canTakeback: false,
  takeback: null,
  coachNonce: 0,
  modeLabel: null,
  set: (p) => set(p),
  askCoach: () => set({ coachNonce: get().coachNonce + 1 }),
}));
