import { type Activity, activitySchema, emptyActivity, markTopicOpened } from "../domain/progress/activity.ts";
import { type ExamSession, examSessionSchema, isActiveExam } from "../domain/exam/session.ts";
import { type Scope, scopeKey } from "../domain/jurisdiction/schema.ts";
import { type Preferences, preferencesSchema } from "../domain/user/preferences.ts";
import { type ReadResult, STORAGE_PREFIX, readRecord, writeRecord } from "./envelope.ts";
import type { KeyValueStore } from "./key-value-store.ts";

export const KEYS = {
  preferences: `${STORAGE_PREFIX}v1/preferences`,
  activity: (scope: Scope) => `${STORAGE_PREFIX}v1/activity/${scopeKey(scope)}`,
  currentExam: (scope: Scope) => `${STORAGE_PREFIX}v1/current-exam/${scopeKey(scope)}`,
};

export interface PreferencesRepository {
  load(): Promise<ReadResult<Preferences>>;
  save(preferences: Preferences): Promise<void>;
}

export interface ActivityRepository {
  load(scope: Scope): Promise<ReadResult<Activity>>;
  recordTopicOpened(scope: Scope, topicId: string, at: Date): Promise<void>;
}

export interface ExamSessionRepository {
  getActive(scope: Scope, now: Date): Promise<ExamSession | null>;
}

export interface LocalDataRepository {
  clearAll(): Promise<void>;
}

export interface UserRepositories {
  preferences: PreferencesRepository;
  activity: ActivityRepository;
  exams: ExamSessionRepository;
  localData: LocalDataRepository;
}

export function createUserRepositories(store: KeyValueStore): UserRepositories {
  const loadActivity = (scope: Scope) => readRecord(store, KEYS.activity(scope), activitySchema, 1, emptyActivity);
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
    exams: {
      getActive: async (scope, now) => {
        const { value } = readRecord(store, KEYS.currentExam(scope), examSessionSchema.nullable(), 1, () => null);
        return value && isActiveExam(value, now) ? value : null;
      },
    },
    localData: {
      clearAll: async () => {
        for (const key of store.keys()) if (key.startsWith(STORAGE_PREFIX)) store.remove(key);
      },
    },
  };
}
