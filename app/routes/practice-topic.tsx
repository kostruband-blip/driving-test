import { ArrowLeft, ArrowRight, BookOpen, RotateCcw } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router";

import { staticContent } from "@/data/static-content";
import { slugOf } from "@/domain/content/common";
import { isOpenMistake } from "@/domain/learning/cards";
import { NotFound } from "~/components/NotFound";
import { Quiz } from "~/components/learning/Quiz";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { ButtonLink } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { globalPath } from "~/navigation/paths";
import { useAppState, useCardDeck, useTopicRuns } from "~/state/app-state";
import { findPublicScope } from "~/state/scope";
import { useScope, useScopeLinks } from "~/state/scope-context";
import type { Route } from "./+types/practice-topic";
import styles from "./practice-topic.module.css";

/** Runs while the site is built: each page gets only the questions of its topic. */
export async function loader({ params }: Route.LoaderArgs) {
  const found = findPublicScope(params.jurisdiction, params.category);
  const set = found
    ? await staticContent.getQuestions(found.scope, `${found.scope.jurisdictionId}:t:${params.topic}`)
    : null;
  return { set };
}

export default function PracticeTopic({ loaderData }: Route.ComponentProps) {
  const { locale, t } = useI18n();
  const { topic: slug } = useParams();
  const [searchParams] = useSearchParams();
  const errorsOnly = searchParams.get("mode") === "errors";
  const { scope, content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();

  const index = content.topics.findIndex((item) => slugOf(item.id) === slug);
  const topic = content.topics[index];
  const topicId = topic?.id;
  const { jurisdictionId, categoryCode } = scope;
  const { recordTopicOpened, recordQuestionAnswer, recordTopicAnswer, restartTopic } = useAppState();
  const deck = useCardDeck(scope);
  // Chosen once: a mistake that is put right must not leave the row while the learner answers it.
  const [mistakes, setMistakes] = useState<{ topicId: string; ids: ReadonlySet<string> } | null>(null);
  if (errorsOnly && deck && topicId && mistakes?.topicId !== topicId) {
    setMistakes({ topicId, ids: new Set(Object.keys(deck.cards).filter((id) => isOpenMistake(deck.cards[id]))) });
  }
  const runs = useTopicRuns(scope);
  const [restartFailed, setRestartFailed] = useState(false);

  useEffect(() => {
    if (topicId) recordTopicOpened({ jurisdictionId, categoryCode }, topicId);
  }, [jurisdictionId, categoryCode, topicId, recordTopicOpened]);

  const { set } = loaderData;
  if (!topic || set?.topicId !== topic.id) return <NotFound />;
  if (errorsOnly && mistakes?.topicId !== topic.id) return <LoadingState label={t.errorsPage.loading} />;

  const questions = errorsOnly
    ? set.questions.filter((question) => mistakes?.ids.has(question.id))
    : set.questions;
  const next = content.topics.slice(index + 1).find((item) => content.questions[item.id]);

  if (errorsOnly && questions.length === 0) {
    return (
      <div className="stack">
        <PageHeader title={topic.title[locale]} crumbs={[home, { label: t.errorsPage.title, to: to("errors") }, { label: topic.title[locale] }]} />
        <EmptyState icon={RotateCcw} title={t.errorsPage.emptyTitle}>
          <p>{t.errorsPage.noQuestions}</p>
        </EmptyState>
        <ButtonLink variant="secondary" to={to(`practice/topics/${slugOf(topic.id)}`)}>{t.practiceTopics.start}</ButtonLink>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHeader
        title={topic.title[locale]}
        lead={errorsOnly ? t.errorsPage.reviewCount(questions.length) : t.quiz.lead}
        crumbs={[
          home,
          { label: t.practice.title, to: to("practice") },
          { label: t.practiceTopics.title, to: to("practice/topics") },
          { label: topic.title[locale] },
        ]}
      />

      {jurisdiction.contentLanguage === "uk" && locale !== "uk" ? <p className="muted">{t.quiz.officialLanguage}</p> : null}

      {/* The key starts the next topic from its first question, and starts over once the saved pass has been read. */}
      <Quiz
        key={`${set.topicId}:${errorsOnly ? "errors" : runs ? "saved" : "new"}`}
        questions={questions}
        language={jurisdiction.contentLanguage}
        topicOf={() => topic}
        initialAnswers={errorsOnly ? undefined : runs?.topics[topic.id]?.answers}
        finished={t.quiz.finished}
        note={errorsOnly ? t.quiz.errorsNote : t.quiz.savedNote}
        onAnswer={(questionId, choice, correct) => errorsOnly
          ? recordQuestionAnswer(scope, questionId, topic.id, choice, correct)
          : recordTopicAnswer(scope, topic.id, questionId, choice, correct)}
        onRestart={errorsOnly ? undefined : () => { restartTopic(scope, topic.id).then(() => setRestartFailed(false), () => setRestartFailed(true)); }}
      />
      {restartFailed ? <p role="alert" className="error-text">{t.quiz.saveFailed}</p> : null}

      <div className={styles.source}>
        <p>{t.quiz.source}</p>
        <p>{t.quiz.freshness}</p>
        <ButtonLink variant="ghost" to={globalPath(locale, "sources")}>
          {t.quiz.aboutSources}
        </ButtonLink>
      </div>

      <div className="actions">
        <ButtonLink variant="secondary" to={to("practice/topics")} icon={<ArrowLeft size={18} aria-hidden />}>
          {t.quiz.allTopics}
        </ButtonLink>
        <ButtonLink variant="secondary" to={to(`learn/topics/${slugOf(topic.id)}`)} icon={<BookOpen size={18} aria-hidden />}>
          {t.quiz.toTopic}
        </ButtonLink>
        {next ? (
          <ButtonLink variant="ghost" to={to(`practice/topics/${slugOf(next.id)}`)}>
            {t.quiz.nextTopic}
            <ArrowRight size={18} aria-hidden />
          </ButtonLink>
        ) : null}
      </div>
    </div>
  );
}
