import { type ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { browserStore } from "@/data/key-value-store";
import type { Backup } from "@/data/backup";
import { type GradedAnswer, createUserRepositories } from "@/data/user-repositories";
import type { ExamRun } from "@/domain/exam/run";
import type { CardDeck, CardRating } from "@/domain/learning/cards";
import type { TrainingSession } from "@/domain/learning/training";
import type { Activity } from "@/domain/progress/activity";
import type { Favorites } from "@/domain/progress/favorites";
import type { DayHistory } from "@/domain/progress/days";
import type { TopicRuns } from "@/domain/progress/topic-runs";
import type { QuestionProgress } from "@/domain/progress/questions";
import { type Scope, scopeKey } from "@/domain/jurisdiction/schema";
import type { Preferences } from "@/domain/user/preferences";
import { DEFAULT_SCOPE, type ScopeInfo, findScope, preferredScope } from "./scope";

/** Everything the learner's browser remembers. A server can replace this later. */
export const repositories = createUserRepositories(browserStore());

interface AppState {
  /** null until the browser storage has been read. */
  preferences: Preferences | null;
  /** True when saved preferences could not be read and were set aside. */
  corrupted: boolean;
  savePreferences: (changes: Preferences) => void;
  recordTopicOpened: (scope: Scope, topicId: string) => void;
  recordQuestionAnswer: (scope: Scope, questionId: string, topicId: string, choice: number, correct: boolean) => Promise<void>;
  /** One answer of a pass through a topic: counted in the progress and kept for the next visit. */
  recordTopicAnswer: (scope: Scope, topicId: string, questionId: string, choice: number, correct: boolean) => Promise<void>;
  restartTopic: (scope: Scope, topicId: string) => Promise<void>;
  /** Saves an exam; the answers of a finished one also count for the progress and the mistakes, once. */
  saveExamRun: (scope: Scope, run: ExamRun, answers: readonly GradedAnswer[]) => Promise<void>;
  saveTraining: (scope: Scope, session: TrainingSession) => Promise<void>;
  saveCardSitting: (scope: Scope, session: TrainingSession) => Promise<void>;
  toggleFavorite: (scope: Scope, questionId: string, topicId: string) => Promise<void>;
  rateCard: (scope: Scope, questionId: string, topicId: string, rating: CardRating) => Promise<void>;
  /** Grows with every change of the saved data, so that views read it again. */
  revision: number;
  /** Forget everything that was saved on this device. */
  clearData: () => Promise<void>;
  exportBackup: () => Promise<Backup>;
  restoreBackup: (backup: Backup) => Promise<void>;
}

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [corrupted, setCorrupted] = useState(false);
  const [revision, setRevision] = useState(0);
  // Saves run one after another so that two changes never overwrite each other.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback(<T,>(task: () => Promise<T>): Promise<T> => {
    const result = queue.current.then(task);
    // One failed save must not stop the next ones; whoever asked for it learns about the failure.
    queue.current = result.catch(() => undefined);
    return result;
  }, []);
  /** A save after which the views read the data again. */
  const change = useCallback(
    (task: () => Promise<void>) => enqueue(async () => {
      await task();
      setRevision((n) => n + 1);
    }),
    [enqueue],
  );

  const read = useCallback(async () => {
    const { value, status } = await repositories.preferences.load();
    if (status === "corrupted") setCorrupted(true);
    return value;
  }, []);

  useEffect(() => {
    void enqueue(async () => setPreferences(await read()));
  }, [enqueue, read]);

  const savePreferences = useCallback(
    (changes: Preferences) => {
      void enqueue(async () => {
        const next = { ...(await read()), ...changes };
        // Without storage the choice still holds until the page is closed.
        await repositories.preferences.save(next).catch(() => undefined);
        setPreferences(next);
      });
    },
    [enqueue, read],
  );

  const recordTopicOpened = useCallback((scope: Scope, topicId: string) => {
    // Opening a page is not an action to complain about when it cannot be saved.
    change(() => repositories.activity.recordTopicOpened(scope, topicId, new Date())).catch(() => undefined);
  }, [change]);

  const recordQuestionAnswer = useCallback(
    (scope: Scope, questionId: string, topicId: string, choice: number, correct: boolean) =>
      change(() => repositories.questionProgress.recordAnswer(scope, questionId, topicId, choice, correct, new Date())),
    [change],
  );

  const recordTopicAnswer = useCallback(
    (scope: Scope, topicId: string, questionId: string, choice: number, correct: boolean) =>
      change(async () => {
        const now = new Date();
        await repositories.questionProgress.recordAnswer(scope, questionId, topicId, choice, correct, now);
        await repositories.topicRuns.answer(scope, topicId, questionId, choice, now);
      }),
    [change],
  );
  const restartTopic = useCallback(
    (scope: Scope, topicId: string) => change(() => repositories.topicRuns.restart(scope, topicId)),
    [change],
  );

  const saveExamRun = useCallback(
    (scope: Scope, run: ExamRun, answers: readonly GradedAnswer[]) =>
      change(async () => {
        const counted = run.status !== "completed" || (await repositories.examRuns.history(scope)).some((item) => item.id === run.id);
        await repositories.examRuns.save(scope, run);
        if (!counted) await repositories.questionProgress.recordAnswers(scope, answers, new Date());
      }),
    [change],
  );

  const saveTraining = useCallback(
    (scope: Scope, session: TrainingSession) => enqueue(() => repositories.training.save(scope, session)),
    [enqueue],
  );
  const saveCardSitting = useCallback(
    (scope: Scope, session: TrainingSession) => enqueue(() => repositories.cardSitting.save(scope, session)),
    [enqueue],
  );
  const toggleFavorite = useCallback(
    (scope: Scope, questionId: string, topicId: string) =>
      change(() => repositories.favorites.toggle(scope, questionId, topicId, new Date())),
    [change],
  );
  const rateCard = useCallback(
    (scope: Scope, questionId: string, topicId: string, rating: CardRating) =>
      change(() => repositories.cards.rate(scope, questionId, topicId, rating, new Date())),
    [change],
  );

  const clearData = useCallback(
    () => change(async () => {
      await repositories.localData.clearAll();
      setPreferences({});
    }),
    [change],
  );
  const exportBackup = useCallback(() => enqueue(() => repositories.localData.exportBackup(new Date())), [enqueue]);
  const restoreBackup = useCallback(
    (backup: Backup) => change(async () => {
      await repositories.localData.restoreBackup(backup);
      setPreferences(await read());
    }),
    [change, read],
  );

  const value = {
    preferences, corrupted, savePreferences, recordTopicOpened, recordQuestionAnswer, recordTopicAnswer, restartTopic, saveExamRun, saveTraining, saveCardSitting,
    toggleFavorite, rateCard, revision, clearData, exportBackup, restoreBackup,
  };
  return <AppStateContext value={value}>{children}</AppStateContext>;
}

export function useAppState(): AppState {
  const state = useContext(AppStateContext);
  if (!state) throw new Error("useAppState must be used inside AppStateProvider");
  return state;
}

/** Saved data of one jurisdiction and category; null while it is being read. `load` must be a stable function. */
function useSaved<T>(scope: Scope, load: (scope: Scope) => Promise<{ value: T }>): T | null {
  const { revision } = useAppState();
  const [loaded, setLoaded] = useState<{ key: string; value: T } | null>(null);
  const { jurisdictionId, categoryCode } = scope;

  useEffect(() => {
    let active = true;
    const wanted = { jurisdictionId, categoryCode };
    void load(wanted).then(({ value }) => {
      if (active) setLoaded({ key: scopeKey(wanted), value });
    });
    return () => { active = false; };
  }, [jurisdictionId, categoryCode, revision, load]);

  return loaded?.key === scopeKey(scope) ? loaded.value : null;
}

const { questionProgress, activity, favorites, cards, topicRuns, examRuns, days } = repositories;
const loadExamHistory = async (scope: Scope) => ({ value: await examRuns.history(scope) });
export const useQuestionProgress = (scope: Scope): QuestionProgress | null => useSaved(scope, questionProgress.load);
export const useActivity = (scope: Scope): Activity | null => useSaved(scope, activity.load);
export const useFavorites = (scope: Scope): Favorites | null => useSaved(scope, favorites.load);
export const useTopicRuns = (scope: Scope): TopicRuns | null => useSaved(scope, topicRuns.load);
export const useExamHistory = (scope: Scope): ExamRun[] | null => useSaved(scope, loadExamHistory);
export const useDayHistory = (scope: Scope): DayHistory | null => useSaved(scope, days.load);
/** The schedule of repetitions of every question met so far. */
export const useCardDeck = (scope: Scope): CardDeck | null => useSaved(scope, cards.load);

/** The study context for pages whose address has no country (profile, settings). */
export function useCurrentScope(): ScopeInfo {
  const { preferences } = useAppState();
  const scope = preferredScope(preferences) ?? DEFAULT_SCOPE;
  return findScope(scope.jurisdictionId, scope.categoryCode) as ScopeInfo;
}
