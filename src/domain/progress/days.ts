import { z } from "zod";

const dayRecordSchema = z.object({
  /** Graded answers of that day; `correct` of them were right. */
  answers: z.number().int().nonnegative(),
  correct: z.number().int().nonnegative(),
  /** Questions met for the first time. */
  fresh: z.number().int().nonnegative(),
  /** Cards the learner rated without choosing an answer. */
  cards: z.number().int().nonnegative(),
  exams: z.number().int().nonnegative(),
  passed: z.number().int().nonnegative(),
}).strict();
export type DayRecord = z.infer<typeof dayRecordSchema>;

/** Keys are calendar days of the learner: "2026-12-23". */
export const dayHistorySchema = z.object({ days: z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/), dayRecordSchema) }).strict();
export type DayHistory = z.infer<typeof dayHistorySchema>;

export const emptyDayHistory = (): DayHistory => ({ days: {} });
export const emptyDay = (): DayRecord => ({ answers: 0, correct: 0, fresh: 0, cards: 0, exams: 0, passed: 0 });

const DAYS_KEPT = 400;
const two = (n: number) => String(n).padStart(2, "0");

/** The calendar day where the learner is, not the one in Greenwich. */
export const dayKey = (at: Date): string => `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`;

/** Midnight at the start of the day `days` later. */
export function dayStart(at: Date, days = 0): Date {
  return new Date(at.getFullYear(), at.getMonth(), at.getDate() + days);
}

/** Whole calendar days from one day to another; a day with 23 or 25 hours counts as one. */
export function daysBetween(from: string, to: string): number {
  const number = (key: string) => Date.parse(`${key}T00:00:00Z`) / 86_400_000;
  return number(to) - number(from);
}

export function addToDay(history: DayHistory, at: Date, done: Partial<DayRecord>): DayHistory {
  const key = dayKey(at);
  const day = { ...emptyDay(), ...history.days[key] };
  for (const [name, count] of Object.entries(done)) day[name as keyof DayRecord] += count;
  const days = { ...history.days, [key]: day };
  const old = Object.keys(days).sort().slice(0, -DAYS_KEPT);
  for (const name of old) delete days[name];
  return { days };
}

export const isActiveDay = (day: DayRecord | undefined): boolean => day !== undefined && day.answers + day.cards + day.exams > 0;

/** Days in a row with some study, up to today; a day that has only begun does not break the row. */
export function studyStreak(history: DayHistory, now: Date): number {
  let back = isActiveDay(history.days[dayKey(now)]) ? 0 : 1;
  let streak = 0;
  while (isActiveDay(history.days[dayKey(dayStart(now, -back))])) {
    streak += 1;
    back += 1;
  }
  return streak;
}

/** The latest calendar days, today first, those without study included. */
export function latestDays(history: DayHistory, now: Date, count: number): { key: string; day: DayRecord }[] {
  return Array.from({ length: count }, (_, back) => {
    const key = dayKey(dayStart(now, -back));
    return { key, day: history.days[key] ?? emptyDay() };
  });
}
