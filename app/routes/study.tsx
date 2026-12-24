import { GraduationCap } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";

import { type Lesson, buildLesson } from "@/domain/learning/lesson";
import { BankError } from "~/components/learning/BankError";
import { Quiz } from "~/components/learning/Quiz";
import { Button, ButtonLink } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useAppState, useCardDeck, useQuestionProgress } from "~/state/app-state";
import { useQuestionBank } from "~/state/question-bank";
import { useScope, useScopeLinks } from "~/state/scope-context";

/** One button: the app itself mixes repetitions, weak topics and new questions. */
export default function Study() {
  const { t } = useI18n();
  const { scope, content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();
  const { recordQuestionAnswer } = useAppState();
  const { bank, failed, retry } = useQuestionBank();
  const deck = useCardDeck(scope);
  const progress = useQuestionProgress(scope);
  const { pathname, hash } = useLocation();
  const navigate = useNavigate();
  /** Chosen once: answers change the schedule, not the lesson that is under way. */
  const [lesson, setLesson] = useState<(Lesson & { id: number }) | null>(null);
  const [answered, setAnswered] = useState(0);
  const title = useRef<HTMLDivElement>(null);

  if (lesson === null && bank && deck && progress) setLesson({ ...buildLesson(bank.pool, deck, progress, new Date()), id: 0 });
  // The number of a question in an earlier lesson means nothing in this one.
  const stale = useRef(hash.startsWith("#q-"));
  useEffect(() => {
    if (stale.current) void navigate({ pathname, hash: "" }, { replace: true, preventScrollReset: true });
    stale.current = false;
  }, [navigate, pathname]);

  const again = () => {
    if (!bank || !deck || !progress) return;
    setLesson((current) => ({ ...buildLesson(bank.pool, deck, progress, new Date()), id: (current?.id ?? 0) + 1 }));
    setAnswered(0);
    // The first question by name: the address still holds the last one of the finished lesson.
    void navigate({ pathname, hash: "#q-1" }, { replace: true });
    title.current?.querySelector("h1")?.focus();
  };

  if (failed) return <BankError title={t.study.title} onRetry={retry} />;
  const topics = new Map(content.topics.map((topic) => [topic.id, topic]));
  const questions = lesson && bank ? lesson.ids.map((id) => bank.byId.get(id)!.question) : [];
  return (
    <div className="stack" ref={title}>
      <PageHeader title={t.study.title} lead={t.study.lead} crumbs={[home, { label: t.study.title }]} />
      {lesson === null || bank === null ? <LoadingState label={t.common.loading} /> : questions.length === 0 ? (
        bank.pool.length === 0 ? <EmptyState icon={GraduationCap} title={t.learn.emptyTitle}><p>{t.learn.emptyText}</p></EmptyState> : (
          <EmptyState icon={GraduationCap} title={t.study.nothingTitle} actions={<ButtonLink to={to("exam")}>{t.readiness.toExam}</ButtonLink>}>
            <p>{t.study.nothingText}</p>
          </EmptyState>
        )
      ) : (
        <>
          <p>{t.study.mix(lesson.due, lesson.weak, lesson.fresh)}</p>
          <Quiz
            key={lesson.id}
            questions={questions}
            language={jurisdiction.contentLanguage}
            topicOf={(question) => topics.get(bank.byId.get(question.id)?.topicId ?? "")}
            finished={t.study.finished}
            note={t.study.note}
            onAnswer={(questionId, choice, correct) => {
              setAnswered((count) => count + 1);
              return recordQuestionAnswer(scope, questionId, bank.byId.get(questionId)!.topicId, choice, correct);
            }}
          />
          <div className="actions">
            {answered >= questions.length ? <Button size="lg" icon={<GraduationCap size={20} aria-hidden />} onClick={again}>{t.study.again}</Button> : null}
            <ButtonLink variant="ghost" to={to("practice")}>{t.training.toPractice}</ButtonLink>
          </div>
        </>
      )}
    </div>
  );
}
