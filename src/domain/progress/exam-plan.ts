import { type CardDeck, dueQuestions } from "../learning/cards.ts";
import { type DayHistory, dayKey, dayStart, daysBetween, isActiveDay } from "./days.ts";

/** The last days before the exam are for repetition, when there are enough days. */
const REPETITION_DAYS = 3;
/** More new questions a day than this is cramming, not learning. */
export const MOST_NEW_PER_DAY = 150;
/** The pace is judged by the days before today, a week at most. */
const PACE_DAYS = 7;

export type PlanVerdict =
  /** The date is behind. */
  | "past"
  /** Too late for anything new. */
  | "today"
  /** Every question has been met; what is left is repetition. */
  | "allSeen"
  /** Even a hard-working learner would not meet every question in time. */
  | "tooMuch"
  /** No day of study before today: nothing to judge by. */
  | "start"
  | "onTime"
  | "behind";

export interface ExamPlan {
  verdict: PlanVerdict;
  daysLeft: number;
  /** New questions for each day so that all are met before the last repetition. */
  newPerDay: number;
  newToday: number;
  /** New questions a day so far. */
  pace: number;
}

export interface TodayCounts {
  due: number;
  seen: number;
  unseen: number;
  newToday: number;
}

export function todayCounts(deck: CardDeck, history: DayHistory, total: number, now: Date): TodayCounts {
  const seen = Math.min(total, Object.keys(deck.cards).length);
  return { due: dueQuestions(deck, now).length, seen, unseen: total - seen, newToday: history.days[dayKey(now)]?.fresh ?? 0 };
}

export function examPlan({ unseen, newToday }: TodayCounts, history: DayHistory, examDate: string, now: Date): ExamPlan {
  const today = dayKey(now);
  const daysLeft = daysBetween(today, examDate);
  const reserve = daysLeft > REPETITION_DAYS * 2 ? REPETITION_DAYS : 0;
  // The goal of the day is set in the morning and does not shrink with every answer.
  const newPerDay = Math.ceil((unseen + newToday) / Math.max(1, daysLeft - reserve));

  const before = Array.from({ length: PACE_DAYS }, (_, back) => history.days[dayKey(dayStart(now, -back - 1))]);
  const first = before.findLastIndex(isActiveDay);
  const pace = first < 0 ? 0 : before.slice(0, first + 1).reduce((sum, day) => sum + (day?.fresh ?? 0), 0) / (first + 1);

  const verdict: PlanVerdict = daysLeft < 0 ? "past"
    : daysLeft === 0 ? "today"
    : unseen === 0 ? "allSeen"
    : newPerDay > MOST_NEW_PER_DAY ? "tooMuch"
    : first < 0 ? "start"
    : pace >= newPerDay || newToday >= newPerDay ? "onTime"
    : "behind";
  return { verdict, daysLeft, newPerDay, newToday, pace: Math.round(pace) };
}
