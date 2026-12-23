import { useCallback, useEffect, useState } from "react";

import type { LearnerNote } from "@/data/content-repository";
import type { LearnerExplanation } from "@/domain/content/explanation";
import type { QuestionSet } from "@/domain/content/schema";
import type { Scope } from "@/domain/jurisdiction/schema";
import type { PoolItem } from "@/domain/learning/training";
import { bankFile } from "@/domain/navigation/sections";
import type { BankPayload } from "~/routes/bank";
import { useScope } from "./scope-context";

export interface QuestionBank {
  sets: QuestionSet[];
  /** Every question in topic order. */
  pool: PoolItem[];
  byId: ReadonlyMap<string, PoolItem>;
  explanations: Readonly<Record<string, LearnerExplanation>>;
  notes: Readonly<Record<string, LearnerNote>>;
}

const toBank = ({ sets, explanations, notes }: BankPayload): QuestionBank => {
  const pool = sets.flatMap((set) => set.questions.map((question) => ({ question, topicId: set.topicId })));
  return { sets, pool, byId: new Map(pool.map((item) => [item.question.id, item])), explanations, notes };
};

const EMPTY = toBank({ sets: [], explanations: {}, notes: {} });
const loaded = new Map<string, Promise<QuestionBank>>();

function loadBank(scope: Scope): Promise<QuestionBank> {
  const file = bankFile(scope);
  const known = loaded.get(file);
  if (known) return known;
  const request = fetch(`${import.meta.env.BASE_URL}bank/${file}`).then(async (response) => {
    if (!response.ok) throw new Error(`question bank: ${response.status}`);
    return toBank((await response.json()) as BankPayload);
  });
  loaded.set(file, request);
  // A lost connection must not be remembered as the answer.
  request.catch(() => loaded.delete(file));
  return request;
}

/** All questions of the current country and category, fetched once per visit. */
export function useQuestionBank(): { bank: QuestionBank | null; failed: boolean; retry: () => void } {
  const { scope, content } = useScope();
  const { jurisdictionId, categoryCode } = scope;
  const empty = Object.keys(content.questions).length === 0;
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<{ file: string; bank: QuestionBank | null; failed: boolean } | null>(null);
  const file = bankFile(scope);

  useEffect(() => {
    if (empty) return;
    let active = true;
    const key = bankFile({ jurisdictionId, categoryCode });
    loadBank({ jurisdictionId, categoryCode }).then(
      (bank) => { if (active) setState({ file: key, bank, failed: false }); },
      () => { if (active) setState({ file: key, bank: null, failed: true }); },
    );
    return () => { active = false; };
  }, [jurisdictionId, categoryCode, empty, attempt]);

  const retry = useCallback(() => {
    setState(null);
    setAttempt((n) => n + 1);
  }, []);
  const current = state?.file === file ? state : null;
  return { bank: empty ? EMPTY : (current?.bank ?? null), failed: current?.failed ?? false, retry };
}
