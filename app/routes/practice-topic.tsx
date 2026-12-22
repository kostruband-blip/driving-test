import { ArrowLeft, ArrowRight, BookOpen } from "lucide-react";
import { useEffect } from "react";
import { useParams } from "react-router";

import { staticContent } from "@/data/static-content";
import { slugOf } from "@/domain/content/common";
import { NotFound } from "~/components/NotFound";
import { Quiz } from "~/components/learning/Quiz";
import { ButtonLink } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { globalPath } from "~/navigation/paths";
import { useAppState } from "~/state/app-state";
import { findScope } from "~/state/scope";
import { useScope, useScopeLinks } from "~/state/scope-context";
import type { Route } from "./+types/practice-topic";
import styles from "./practice-topic.module.css";

/** Runs while the site is built: each page gets only the questions of its topic. */
export async function loader({ params }: Route.LoaderArgs) {
  const found = findScope(params.jurisdiction, params.category);
  const set = found
    ? await staticContent.getQuestions(found.scope, `${found.scope.jurisdictionId}:t:${params.topic}`)
    : null;
  return { set };
}

export default function PracticeTopic({ loaderData }: Route.ComponentProps) {
  const { locale, t } = useI18n();
  const { topic: slug } = useParams();
  const { scope, content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();

  const index = content.topics.findIndex((item) => slugOf(item.id) === slug);
  const topic = content.topics[index];
  const topicId = topic?.id;
  const { jurisdictionId, categoryCode } = scope;
  const { recordTopicOpened } = useAppState();

  useEffect(() => {
    if (topicId) recordTopicOpened({ jurisdictionId, categoryCode }, topicId);
  }, [jurisdictionId, categoryCode, topicId, recordTopicOpened]);

  const { set } = loaderData;
  if (!topic || set?.topicId !== topic.id) return <NotFound />;

  const next = content.topics.slice(index + 1).find((item) => content.questions[item.id]);

  return (
    <div className="stack">
      <PageHeader
        title={topic.title[locale]}
        lead={t.quiz.lead}
        crumbs={[
          home,
          { label: t.practice.title, to: to("practice") },
          { label: t.practiceTopics.title, to: to("practice/topics") },
          { label: topic.title[locale] },
        ]}
      />

      {jurisdiction.contentLanguage === "uk" && locale !== "uk" ? <p className="muted">{t.quiz.officialLanguage}</p> : null}

      {/* The key starts the next topic from its first question. */}
      <Quiz key={set.topicId} questions={set.questions} language={jurisdiction.contentLanguage} />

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
