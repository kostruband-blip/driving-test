import { useCallback, useEffect, useState } from "react";

import type { QuestionTranslation } from "@/data/content-repository";
import type { QuestionSet } from "@/domain/content/schema";
import type { PoolItem } from "@/domain/learning/training";
import { bankFile, textsFile, translationFile } from "@/domain/navigation/sections";
import type { BankPayload, TextsPayload, TranslationPayload } from "~/routes/bank";
import { useScope } from "./scope-context";

export interface QuestionBank {
  sets: QuestionSet[];
  /** Every question in topic order. */
  pool: PoolItem[];
  byId: ReadonlyMap<string, PoolItem>;
}

const toBank = ({ sets }: BankPayload): QuestionBank => {
  const pool = sets.flatMap((set) => set.questions.map((question) => ({ question, topicId: set.topicId })));
  return { sets, pool, byId: new Map(pool.map((item) => [item.question.id, item])) };
};

const EMPTY = toBank({ sets: [] });
const loaded = new Map<string, Promise<unknown>>();

function load<T, R>(file: string, read: (payload: T) => R): Promise<R> {
  const known = loaded.get(file);
  if (known) return known as Promise<R>;
  const request = fetch(`${import.meta.env.BASE_URL}bank/${file}`).then(async (response) => {
    if (!response.ok) throw new Error(`${file}: ${response.status}`);
    return read((await response.json()) as T);
  });
  loaded.set(file, request);
  // A lost connection must not be remembered as the answer.
  request.catch(() => loaded.delete(file));
  return request;
}

interface Loaded<R> {
  value: R | null;
  failed: boolean;
  retry: () => void;
}

/** One file of the bank, fetched once per visit; nothing while `file` is null. */
function useBankFile<T, R>(file: string | null, read: (payload: T) => R): Loaded<R> {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ file: string; value: R | null; failed: boolean } | null>(null);
  useEffect(() => {
    if (file === null) return;
    let active = true;
    load(file, read).then(
      (value) => { if (active) setState({ file, value, failed: false }); },
      () => { if (active) setState({ file, value: null, failed: true }); },
    );
    return () => { active = false; };
  }, [file, read, attempt]);
  const retry = useCallback(() => {
    setState(null);
    setAttempt((n) => n + 1);
  }, []);
  const current = state !== null && state.file === file ? state : null;
  return { value: current?.value ?? null, failed: current?.failed ?? false, retry };
}

/** All questions of the current country and category. */
export function useQuestionBank(): { bank: QuestionBank | null; failed: boolean; retry: () => void } {
  const { scope, content } = useScope();
  const empty = Object.keys(content.questions).length === 0;
  const { value, failed, retry } = useBankFile(empty ? null : bankFile(scope), toBank);
  return { bank: empty ? EMPTY : value, failed, retry };
}

const asIs = <T>(payload: T): T => payload;

export type TopicTexts = Loaded<TextsPayload>;

/** Explanations and notes of one topic. */
export function useTopicTexts(topicId: string | undefined): TopicTexts {
  const { scope } = useScope();
  return useBankFile<TextsPayload, TextsPayload>(topicId ? textsFile(scope, topicId) : null, asIs);
}

/** Translations of one topic into `language`, fetched only once they are wanted. */
export function useTopicTranslations(topicId: string | undefined, language: string, wanted: boolean): Loaded<Record<string, QuestionTranslation>> {
  const { scope } = useScope();
  return useBankFile<TranslationPayload, TranslationPayload>(wanted && topicId ? translationFile(scope, topicId, language) : null, asIs);
}

/** Translations of every topic, for the search; null until they have been asked for and answered. */
export function useBankTranslations(language: string, wanted: boolean): Record<string, QuestionTranslation> | null {
  const { scope, content } = useScope();
  const [state, setState] = useState<{ language: string; value: Record<string, QuestionTranslation> } | null>(null);
  const files = Object.keys(content.questions).map((topicId) => translationFile(scope, topicId, language)).join(" ");
  useEffect(() => {
    if (!wanted || files === "") return;
    let active = true;
    // A topic that cannot be loaded is still found by its own language.
    void Promise.allSettled(files.split(" ").map((file) => load<TranslationPayload, TranslationPayload>(file, asIs))).then((parts) => {
      if (active) setState({ language, value: Object.assign({}, ...parts.map((part) => (part.status === "fulfilled" ? part.value : {}))) });
    });
    return () => { active = false; };
  }, [files, language, wanted]);
  return state?.language === language ? state.value : null;
}
