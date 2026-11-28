import { COURSE, COURSE_ITEMS, recommendedLevel, type CourseItem, type CourseLevel, type CourseStep } from '../data/course';
import type { CourseItemProgress } from '../state/store';

export const PASS_RATIO = 0.7;

export function gradedSteps(steps: CourseStep[]) {
  return steps.filter((s) => s.kind === 'move' || s.kind === 'puzzle' || s.kind === 'quiz').length;
}

export function unitDone(unitId: string, p: Record<string, CourseItemProgress>) {
  return !!p[`${unitId}-checkpoint`]?.done;
}

/** Lessons unlock in order; a unit's checkpoint can always be taken to "test out". */
export function isUnlocked(item: CourseItem, p: Record<string, CourseItemProgress>): boolean {
  if (item.kind === 'checkpoint' || item.kind === 'exam') return true;
  const level = item.level;
  const unitIdx = level.units.findIndex((u) => u.id === item.unit?.id);
  const lessonIdx = item.unit!.lessons.findIndex((l) => l.id === item.id);
  if (lessonIdx > 0) {
    const prev = item.unit!.lessons[lessonIdx - 1];
    return !!p[prev.id]?.done || unitDone(item.unit!.id, p);
  }
  if (unitIdx === 0) return true;
  const prevUnit = level.units[unitIdx - 1];
  return unitDone(prevUnit.id, p) || prevUnit.lessons.every((l) => p[l.id]?.done);
}

export function levelProgress(level: CourseLevel, p: Record<string, CourseItemProgress>) {
  const items = COURSE_ITEMS.filter((x) => x.level.id === level.id);
  const done = items.filter((x) => p[x.id]?.done || (x.kind === 'lesson' && unitDone(x.unit!.id, p))).length;
  return { done, total: items.length, pct: Math.round((done / items.length) * 100), examPassed: !!p[`${level.id}-exam`]?.done };
}

export function overallProgress(p: Record<string, CourseItemProgress>) {
  const all = COURSE.map((l) => levelProgress(l, p));
  const done = all.reduce((a, b) => a + b.done, 0);
  const total = all.reduce((a, b) => a + b.total, 0);
  return { done, total, pct: Math.round((done / total) * 100) };
}

/** Next thing to do: first unfinished, unlocked item — starting at the recommended level. */
export function nextItem(p: Record<string, CourseItemProgress>, elo: number, placed = true): CourseItem | null {
  const rec = placed ? recommendedLevel(elo) : 'beginner';
  const startLevel = COURSE.findIndex((l) => l.id === rec);
  const ordered = [...COURSE.slice(startLevel), ...COURSE.slice(0, startLevel)];
  for (const level of ordered) {
    for (const item of COURSE_ITEMS.filter((x) => x.level.id === level.id)) {
      const done = p[item.id]?.done || (item.kind === 'lesson' && unitDone(item.unit!.id, p));
      if (!done && isUnlocked(item, p)) return item;
    }
  }
  return null;
}

export function itemAfter(id: string): CourseItem | null {
  const i = COURSE_ITEMS.findIndex((x) => x.id === id);
  return i >= 0 && i + 1 < COURSE_ITEMS.length ? COURSE_ITEMS[i + 1] : null;
}
