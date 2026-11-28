import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { EloPoint, GameRecord, PlacementState, Puzzle, Settings } from './types';

const DAY = 24 * 60 * 60 * 1000;
/** Leitner intervals (days) per box. */
export const BOX_INTERVALS = [0, 1, 3, 7, 14, 30, 60];
export const MASTERED_BOX = 5;

export interface CourseItemProgress {
  done: boolean;
  /** Best score (correct first-try answers) and how many were graded. */
  best: number;
  total: number;
  attempts: number;
  at: number;
}

export interface OpeningLineProgress {
  /** Spaced-repetition box (0 = new / shaky, 5+ = mastered). */
  box: number;
  due: number;
  reps: number;
  clean: number;
  last?: number;
}

interface AppState {
  name: string;
  elo: number;
  placed: boolean;
  placement: PlacementState;
  eloHistory: EloPoint[];
  games: GameRecord[];
  puzzles: Puzzle[];
  settings: Settings;
  lessonProgress: Record<string, boolean>;
  openingProgress: Record<string, OpeningLineProgress>;
  courseProgress: Record<string, CourseItemProgress>;

  setName(n: string): void;
  setSettings(s: Partial<Settings>): void;
  addGame(g: GameRecord): void;
  applyElo(newElo: number, reason: string): void;
  setPlacement(p: Partial<PlacementState>): void;
  completePlacement(elo: number, p: Partial<PlacementState>): void;
  addPuzzles(p: Puzzle[]): void;
  reviewPuzzle(id: string, solved: boolean): void;
  markDrill(id: string): void;
  reviewOpeningLine(id: string, clean: boolean): void;
  recordCourseItem(id: string, score: number, total: number, passed: boolean): void;
  resetAll(): void;
  importData(json: string): boolean;
}

const initial = {
  name: 'You',
  elo: 800,
  placed: false,
  placement: { active: false, gameIds: [], startElo: 800, botElo: 1100 } as PlacementState,
  eloHistory: [] as EloPoint[],
  games: [] as GameRecord[],
  puzzles: [] as Puzzle[],
  settings: { sound: true, volume: 0.8, evalBar: true, mode: 'training', timeControl: 'none', showCoordinates: true } as Settings,
  lessonProgress: {} as Record<string, boolean>,
  openingProgress: {} as Record<string, OpeningLineProgress>,
  courseProgress: {} as Record<string, CourseItemProgress>,
};

export const useStore = create<AppState>()(
  persist(
    (set, get) => ({
      ...initial,
      setName: (name) => set({ name }),
      setSettings: (s) => set({ settings: { ...get().settings, ...s } }),
      addGame: (g) => set({ games: [g, ...get().games].slice(0, 300) }),
      applyElo: (elo, reason) =>
        set({ elo: Math.round(elo), eloHistory: [...get().eloHistory, { date: Date.now(), elo: Math.round(elo), reason }] }),
      setPlacement: (p) => set({ placement: { ...get().placement, ...p } }),
      completePlacement: (elo, p) =>
        set({
          placed: true,
          elo: Math.round(elo),
          placement: { ...get().placement, ...p, active: false, estimate: Math.round(elo) },
          eloHistory: [...get().eloHistory, { date: Date.now(), elo: Math.round(elo), reason: 'Placement' }],
        }),
      addPuzzles: (p) => {
        const existing = new Set(get().puzzles.map((x) => x.fen));
        const fresh = p.filter((x) => !existing.has(x.fen));
        set({ puzzles: [...fresh, ...get().puzzles].slice(0, 500) });
      },
      reviewPuzzle: (id, solved) =>
        set({
          puzzles: get().puzzles.map((p) => {
            if (p.id !== id) return p;
            const box = solved ? Math.min(BOX_INTERVALS.length - 1, p.box + 1) : 0;
            return {
              ...p,
              box,
              attempts: p.attempts + 1,
              successes: p.successes + (solved ? 1 : 0),
              lastResult: solved ? 'solved' : 'failed',
              due: Date.now() + (solved ? BOX_INTERVALS[box] * DAY : 10 * 60 * 1000),
            };
          }),
        }),
      recordCourseItem: (id, score, total, passed) => {
        const prev = get().courseProgress[id];
        const next: CourseItemProgress = {
          done: passed || !!prev?.done,
          best: Math.max(prev?.best ?? 0, score),
          total,
          attempts: (prev?.attempts ?? 0) + 1,
          at: Date.now(),
        };
        set({ courseProgress: { ...get().courseProgress, [id]: next } });
      },
      reviewOpeningLine: (id, clean) => {
        const prev = get().openingProgress[id] ?? { box: 0, due: 0, reps: 0, clean: 0 };
        const box = clean ? Math.min(BOX_INTERVALS.length - 1, prev.box + 1) : Math.max(0, prev.box - 1);
        const next: OpeningLineProgress = {
          box,
          reps: prev.reps + 1,
          clean: prev.clean + (clean ? 1 : 0),
          last: Date.now(),
          due: Date.now() + (clean ? BOX_INTERVALS[box] * DAY : 5 * 60 * 1000),
        };
        set({ openingProgress: { ...get().openingProgress, [id]: next } });
      },
      markDrill: (id) => set({ lessonProgress: { ...get().lessonProgress, [id]: true } }),
      resetAll: () => set({ ...initial }),
      importData: (json) => {
        try {
          const d = JSON.parse(json);
          const s = d.state ?? d;
          if (typeof s.elo !== 'number' || !Array.isArray(s.games)) return false;
          set({ ...initial, ...s });
          return true;
        } catch {
          return false;
        }
      },
    }),
    {
      name: 'chess-ascent:v1',
      version: 1,
      partialize: (s) => ({
        name: s.name,
        elo: s.elo,
        placed: s.placed,
        placement: s.placement,
        eloHistory: s.eloHistory,
        games: s.games,
        puzzles: s.puzzles,
        settings: s.settings,
        lessonProgress: s.lessonProgress,
        openingProgress: s.openingProgress,
        courseProgress: s.courseProgress,
      }),
    },
  ),
);

export function duePuzzles(puzzles: Puzzle[], now = Date.now()) {
  return puzzles.filter((p) => p.due <= now && p.box < MASTERED_BOX + 1).sort((a, b) => a.due - b.due);
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
