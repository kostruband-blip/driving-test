import { type Activity, activitySchema, emptyActivity, markTopicOpened } from "../domain/progress/activity.ts";
import { type QuestionProgress, emptyQuestionProgress, questionProgressSchema, recordQuestionAttempt } from "../domain/progress/questions.ts";
import { type Favorites, emptyFavorites, favoritesSchema, toggleFavorite } from "../domain/progress/favorites.ts";
import { type TopicRuns, answerInTopic, emptyTopicRuns, restartTopic, topicRunsSchema } from "../domain/progress/topic-runs.ts";
import { type CardDeck, type CardRating, cardDeckSchema, emptyCardDeck, rateCard } from "../domain/learning/cards.ts";
import { type TrainingSession, trainingSessionSchema } from "../domain/learning/training.ts";
import { type ExamSession, examSessionSchema, isActiveExam } from "../domain/exam/session.ts";
import { type ExamRun, examRunSchema } from "../domain/exam/run.ts";
import { z } from "zod";

import { type Scope, scopeKey } from "../domain/jurisdiction/schema.ts";
import { type Preferences, preferencesSchema } from "../domain/user/preferences.ts";
import { type ReadResult, STORAGE_PREFIX, readRecord, writeRecord } from "./envelope.ts";
import { type Backup, createBackup, restoreBackup } from "./backup.ts";
import type { KeyValueStore } from "./key-value-store.ts";

export const KEYS = {
  preferences: `${STORAGE_PREFIX}v1/preferences`,
  activity: (scope: Scope) => `${STORAGE_PREFIX}v1/activity/${scopeKey(scope)}`,
  questionProgress: (scope: Scope) => `${STORAGE_PREFIX}v1/question-progress/${scopeKey(scope)}`,
  currentExam: (scope: Scope) => `${STORAGE_PREFIX}v1/current-exam/${scopeKey(scope)}`,
  examRun: (scope: Scope) => `${STORAGE_PREFIX}v1/exam-run/${scopeKey(scope)}`,
  examHistory: (scope: Scope) => `${STORAGE_PREFIX}v1/exam-history/${scopeKey(scope)}`,
  favorites: (scope: Scope) => `${STORAGE_PREFIX}v1/favorites/${scopeKey(scope)}`,
  training: (scope: Scope) => `${STORAGE_PREFIX}v1/training/${scopeKey(scope)}`,
  topicRuns: (scope: Scope) => `${STORAGE_PREFIX}v1/topic-runs/${scopeKey(scope)}`,
  cards: (scope: Scope) => `${STORAGE_PREFIX}v1/cards/${scopeKey(scope)}`,
};

export interface PreferencesRepository {
  load(): Promise<ReadResult<Preferences>>;
  save(preferences: Preferences): Promise<void>;
}

export interface ActivityRepository {
  load(scope: Scope): Promise<ReadResult<Activity>>;
  recordTopicOpened(scope: Scope, topicId: string, at: Date): Promise<void>;
}

export interface GradedAnswer {
  questionId: string;
  topicId: string;
  choice: number;
  correct: boolean;
}

export interface QuestionProgressRepository {
  load(scope: Scope): Promise<ReadResult<QuestionProgress>>;
  /** All answers of a finished exam in one write. */
  recordAnswers(scope: Scope, answers: readonly GradedAnswer[], at: Date): Promise<void>;
  recordAnswer(scope: Scope, questionId: string, topicId: string, choice: number, correct: boolean, at: Date): Promise<void>;
}

export interface ExamSessionRepository {
  getActive(scope: Scope, now: Date): Promise<ExamSession | null>;
}

export interface ExamRunRepository {
  load(scope: Scope): Promise<ReadResult<ExamRun | null>>;
  history(scope: Scope): Promise<ExamRun[]>;
  save(scope: Scope, run: ExamRun | null): Promise<void>;
}

export interface FavoritesRepository {
  load(scope: Scope): Promise<ReadResult<Favorites>>;
  toggle(scope: Scope, questionId: string, topicId: string, at: Date): Promise<void>;
}

export interface TrainingRepository {
  load(scope: Scope): Promise<ReadResult<TrainingSession | null>>;
  save(scope: Scope, session: TrainingSession): Promise<void>;
}

export interface TopicRunRepository {
  load(scope: Scope): Promise<ReadResult<TopicRuns>>;
  answer(scope: Scope, topicId: string, questionId: string, choice: number, at: Date): Promise<void>;
  restart(scope: Scope, topicId: string): Promise<void>;
}

export interface CardRepository {
  load(scope: Scope): Promise<ReadResult<CardDeck>>;
  rate(scope: Scope, questionId: string, topicId: string, rating: CardRating, at: Date): Promise<void>;
}

export interface LocalDataRepository {
  clearAll(): Promise<void>;
  exportBackup(at: Date): Promise<Backup>;
  /** Replaces the saved progress with an already checked backup. */
  restoreBackup(backup: Backup): Promise<void>;
}

export interface UserRepositories {
  preferences: PreferencesRepository;
  activity: ActivityRepository;
  questionProgress: QuestionProgressRepository;
  exams: ExamSessionRepository;
  examRuns: ExamRunRepository;
  favorites: FavoritesRepository;
  training: TrainingRepository;
  topicRuns: TopicRunRepository;
  cards: CardRepository;
  localData: LocalDataRepository;
}

export const examHistorySchema = z.array(examRunSchema).max(20);

export function createUserRepositories(store: KeyValueStore): UserRepositories {
  const loadActivity = (scope: Scope) => readRecord(store, KEYS.activity(scope), activitySchema, 1, emptyActivity);
  const loadFavorites = (scope: Scope) => readRecord(store, KEYS.favorites(scope), favoritesSchema, 1, emptyFavorites);
  const loadCards = (scope: Scope) => readRecord(store, KEYS.cards(scope), cardDeckSchema, 1, emptyCardDeck);
  const loadTopicRuns = (scope: Scope) => readRecord(store, KEYS.topicRuns(scope), topicRunsSchema, 1, emptyTopicRuns);
  return {
    preferences: {
      load: async () => readRecord(store, KEYS.preferences, preferencesSchema, 1, (): Preferences => ({})),
      save: async (preferences) => writeRecord(store, KEYS.preferences, 1, preferences),
    },
    activity: {
      load: async (scope) => loadActivity(scope),
      recordTopicOpened: async (scope, topicId, at) => {
        const current = loadActivity(scope).value;
        writeRecord(store, KEYS.activity(scope), 1, markTopicOpened(current, topicId, at));
      },
    },
    questionProgress: {
      load: async (scope) => readRecord(store, KEYS.questionProgress(scope), questionProgressSchema, 1, emptyQuestionProgress),
      recordAnswer: async (scope, questionId, topicId, choice, correct, at) => {
        const current = readRecord(store, KEYS.questionProgress(scope), questionProgressSchema, 1, emptyQuestionProgress).value;
        await writeRecord(store, KEYS.questionProgress(scope), 1, recordQuestionAttempt(current, questionId, topicId, choice, correct, at));
      },
      recordAnswers: async (scope, answers, at) => {
        const current = readRecord(store, KEYS.questionProgress(scope), questionProgressSchema, 1, emptyQuestionProgress).value;
        const next = answers.reduce((progress, answer) =>
          recordQuestionAttempt(progress, answer.questionId, answer.topicId, answer.choice, answer.correct, at), current);
        writeRecord(store, KEYS.questionProgress(scope), 1, next);
      },
    },
    exams: {
      getActive: async (scope, now) => {
        const { value } = readRecord(store, KEYS.currentExam(scope), examSessionSchema.nullable(), 1, () => null);
        return value && isActiveExam(value, now) ? value : null;
      },
    },
    examRuns: {
      load: async (scope) => readRecord(store, KEYS.examRun(scope), examRunSchema.nullable(), 1, () => null),
      history: async (scope) => readRecord(store, KEYS.examHistory(scope), examHistorySchema, 1, () => []).value,
      save: async (scope, run) => {
        await writeRecord(store, KEYS.examRun(scope), 1, run);
        await writeRecord(store, KEYS.currentExam(scope), 1, run ? {
          id: run.id,
          jurisdictionId: run.jurisdictionId,
          categoryCode: run.categoryCode,
          startedAt: run.startedAt,
          deadlineAt: run.deadlineAt,
          ...(run.finishedAt ? { finishedAt: run.finishedAt } : {}),
        } : null);
        if (run?.status === "completed") {
          const history = readRecord(store, KEYS.examHistory(scope), examHistorySchema, 1, () => []).value;
          const next = [run, ...history.filter((item) => item.id !== run.id)].slice(0, 20);
          await writeRecord(store, KEYS.examHistory(scope), 1, next);
        }
      },
    },
    favorites: {
      load: async (scope) => loadFavorites(scope),
      toggle: async (scope, questionId, topicId, at) =>
        writeRecord(store, KEYS.favorites(scope), 1, toggleFavorite(loadFavorites(scope).value, questionId, topicId, at)),
    },
    training: {
      load: async (scope) => readRecord(store, KEYS.training(scope), trainingSessionSchema.nullable(), 1, () => null),
      save: async (scope, session) => writeRecord(store, KEYS.training(scope), 1, session),
    },
    topicRuns: {
      load: async (scope) => loadTopicRuns(scope),
      answer: async (scope, topicId, questionId, choice, at) =>
        writeRecord(store, KEYS.topicRuns(scope), 1, answerInTopic(loadTopicRuns(scope).value, topicId, questionId, choice, at)),
      restart: async (scope, topicId) => writeRecord(store, KEYS.topicRuns(scope), 1, restartTopic(loadTopicRuns(scope).value, topicId)),
    },
    cards: {
      load: async (scope) => loadCards(scope),
      rate: async (scope, questionId, topicId, rating, at) =>
        writeRecord(store, KEYS.cards(scope), 1, rateCard(loadCards(scope).value, questionId, topicId, rating, at)),
    },
    localData: {
      clearAll: async () => {
        for (const key of store.keys()) if (key.startsWith(STORAGE_PREFIX)) store.remove(key);
      },
      exportBackup: async (at) => createBackup(store, at),
      restoreBackup: async (backup) => restoreBackup(store, backup),
    },
  };
}
