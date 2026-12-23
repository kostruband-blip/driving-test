import { type ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

import { browserStore } from "@/data/key-value-store";
import { createUserRepositories } from "@/data/user-repositories";
import type { Activity } from "@/domain/progress/activity";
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
  /** Grows with every change of the saved activity, so that views read it again. */
  revision: number;
  /** Forget everything that was saved on this device. */
  clearData: () => Promise<void>;
}

const AppStateContext = createContext<AppState | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences | null>(null);
  const [corrupted, setCorrupted] = useState(false);
  const [revision, setRevision] = useState(0);
  // Saves run one after another so that two changes never overwrite each other.
  const queue = useRef<Promise<void>>(Promise.resolve());

  const read = useCallback(async () => {
    const { value, status } = await repositories.preferences.load();
    if (status === "corrupted") setCorrupted(true);
    return value;
  }, []);

  useEffect(() => {
    queue.current = queue.current.catch(() => undefined).then(async () => setPreferences(await read()));
  }, [read]);

  const savePreferences = useCallback(
    (changes: Preferences) => {
      queue.current = queue.current.catch(() => undefined).then(async () => {
        const next = { ...(await read()), ...changes };
        await repositories.preferences.save(next);
        setPreferences(next);
      });
    },
    [read],
  );

  const recordTopicOpened = useCallback((scope: Scope, topicId: string) => {
    queue.current = queue.current.catch(() => undefined).then(async () => {
      await repositories.activity.recordTopicOpened(scope, topicId, new Date());
      setRevision((n) => n + 1);
    });
  }, []);

  const recordQuestionAnswer = useCallback((scope: Scope, questionId: string, topicId: string, choice: number, correct: boolean) => {
    queue.current = queue.current.catch(() => undefined).then(async () => {
      await repositories.questionProgress.recordAnswer(scope, questionId, topicId, choice, correct, new Date());
      setRevision((n) => n + 1);
    });
    return queue.current;
  }, []);

  const clearData = useCallback(async () => {
    await queue.current;
    await repositories.localData.clearAll();
    setPreferences({});
    setRevision((n) => n + 1);
  }, []);

  const value = { preferences, corrupted, savePreferences, recordTopicOpened, recordQuestionAnswer, revision, clearData };
  return <AppStateContext value={value}>{children}</AppStateContext>;
}

export function useAppState(): AppState {
  const state = useContext(AppStateContext);
  if (!state) throw new Error("useAppState must be used inside AppStateProvider");
  return state;
}

/** Real activity of one jurisdiction and category; null while it is being read. */
export function useQuestionProgress(scope: Scope): QuestionProgress | null {
  const { revision } = useAppState();
  const [loaded, setLoaded] = useState<{ key: string; progress: QuestionProgress } | null>(null);
  const { jurisdictionId, categoryCode } = scope;
  const key = scopeKey(scope);

  useEffect(() => {
    let active = true;
    void repositories.questionProgress.load({ jurisdictionId, categoryCode }).then(({ value }) => {
      if (active) setLoaded({ key: scopeKey({ jurisdictionId, categoryCode }), progress: value });
    });
    return () => { active = false; };
  }, [jurisdictionId, categoryCode, revision]);

  return loaded?.key === key ? loaded.progress : null;
}

export function useActivity(scope: Scope): Activity | null {
  const { revision } = useAppState();
  const [loaded, setLoaded] = useState<{ key: string; activity: Activity } | null>(null);
  const { jurisdictionId, categoryCode } = scope;
  const key = scopeKey(scope);

  useEffect(() => {
    let active = true;
    void repositories.activity.load({ jurisdictionId, categoryCode }).then(({ value }) => {
      if (active) setLoaded({ key: scopeKey({ jurisdictionId, categoryCode }), activity: value });
    });
    return () => {
      active = false;
    };
  }, [jurisdictionId, categoryCode, revision]);

  return loaded?.key === key ? loaded.activity : null;
}

/** The study context for pages whose address has no country (profile, settings). */
export function useCurrentScope(): ScopeInfo {
  const { preferences } = useAppState();
  const scope = preferredScope(preferences) ?? DEFAULT_SCOPE;
  return findScope(scope.jurisdictionId, scope.categoryCode) as ScopeInfo;
}
