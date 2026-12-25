import { ArrowLeft, ArrowRight, ListChecks, Target } from "lucide-react";
import { useEffect } from "react";
import { useParams } from "react-router";

import { staticContent } from "@/data/static-content";
import { slugOf } from "@/domain/content/common";
import type { TopicSummary } from "@/domain/content/topic-summary";
import { NotFound } from "~/components/NotFound";
import { Quiz } from "~/components/learning/Quiz";
import { TopicList } from "~/components/learning/TopicList";
import { ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { useAppState } from "~/state/app-state";
import { findPublicScope } from "~/state/scope";
import { useScope, useScopeLinks } from "~/state/scope-context";
import type { Route } from "./+types/topic";
import styles from "./topic.module.css";

/** Runs while the site is built: the summary of the topic and the few questions that go with it. */
export async function loader({ params }: Route.LoaderArgs) {
  const found = findPublicScope(params.jurisdiction, params.category);
  if (!found) return { summary: null, questions: [] };
  const topicId = `${found.scope.jurisdictionId}:t:${params.topic}`;
  const summary = await staticContent.getTopicSummary(found.scope, topicId);
  const set = summary ? await staticContent.getQuestions(found.scope, topicId) : null;
  const byId = new Map(set?.questions.map((question) => [question.id, question]));
  return { summary, questions: summary?.questionIds.flatMap((id) => byId.get(id) ?? []) ?? [] };
}

export default function TopicPage({ loaderData: { summary, questions: checks } }: Route.ComponentProps) {
  const { locale, t } = useI18n();
  const { topic: slug } = useParams();
  const { scope, content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();

  const index = content.topics.findIndex((item) => slugOf(item.id) === slug);
  const topic = content.topics[index];
  const topicId = topic?.id;
  const { jurisdictionId, categoryCode } = scope;
  const { recordTopicOpened, recordQuestionAnswer } = useAppState();

  useEffect(() => {
    if (topicId) recordTopicOpened({ jurisdictionId, categoryCode }, topicId);
  }, [jurisdictionId, categoryCode, topicId, recordTopicOpened]);

  if (!topic) return <NotFound />;

  const questions = content.questions[topic.id];

  const relatedIds = new Set(
    content.directions.filter((d) => d.topicIds.includes(topic.id)).flatMap((d) => d.topicIds),
  );
  relatedIds.delete(topic.id);
  const related = content.topics.filter((item) => relatedIds.has(item.id)).slice(0, 6);
  const previous = content.topics[index - 1];
  const next = content.topics[index + 1];
  const showOfficialTitle = locale !== jurisdiction.contentLanguage && jurisdiction.contentLanguage === "uk";

  return (
    <div className="stack">
      <PageHeader
        title={topic.title[locale]}
        lead={
          showOfficialTitle ? (
            <>
              {t.topic.officialTitle}: <span lang="uk">{topic.title.uk}</span>
            </>
          ) : undefined
        }
        crumbs={[
          home,
          { label: t.learn.title, to: to("learn") },
          { label: t.topics.title, to: to("learn/topics") },
          { label: topic.title[locale] },
        ]}
      />

      {summary ? (
        <Card className={`stack-s ${styles.summary}`}>
          <h2 className={styles.heading}>{t.topic.summaryTitle}</h2>
          <p className="muted small">{t.quiz.publishedLabel}</p>
          <p className={styles.essence}>{summary.essence[locale]}</p>
          <h3>{t.topic.points}</h3>
          <Claims claims={summary.points} />
          {summary.traps.length > 0 ? (
            <>
              <h3>{t.topic.traps}</h3>
              <Claims claims={summary.traps} />
            </>
          ) : null}
        </Card>
      ) : null}
      {checks.length > 0 ? (
        <section aria-labelledby="check-title" className="stack-s">
          <h2 id="check-title">{t.topic.checkTitle(checks.length)}</h2>
          <Quiz
            key={topic.id}
            questions={checks}
            language={jurisdiction.contentLanguage}
            topicOf={() => topic}
            finished={t.topic.checked}
            note={t.topic.checkNote}
            onAnswer={(questionId, choice, correct) => recordQuestionAnswer(scope, questionId, topic.id, choice, correct)}
          />
        </section>
      ) : null}

      <div className={styles.columns}>
        {summary ? null : (
          <Card>
            <h2 className={styles.heading}>{t.topic.summaryTitle}</h2>
            <p className="muted">{t.topic.summaryEmpty}</p>
          </Card>
        )}
        <Card>
          <h2 className={styles.heading}>{t.topic.sourceTitle}</h2>
          {topic.officialRef ? (
            <p>
              <ExternalLink href={topic.officialRef.url}>{t.topic.sourceRules(topic.officialRef.point)}</ExternalLink>
            </p>
          ) : (
            <p className="muted">{t.topic.sourceEmpty}</p>
          )}
        </Card>
        <Card>
          <h2 className={styles.heading}>{t.topic.questionsTitle}</h2>
          {questions ? (
            <div className="stack-s">
              <p>{t.topic.questionsCount(questions.count)}</p>
              <div className="actions">
                <ButtonLink to={to(`practice/topics/${slugOf(topic.id)}`)} icon={<ListChecks size={18} aria-hidden />}>
                  {t.topic.solve}
                </ButtonLink>
              </div>
            </div>
          ) : (
            <p className="muted">{t.topic.questionsEmpty}</p>
          )}
        </Card>
      </div>

      <div className="actions">
        <ButtonLink to={to("practice")} variant="secondary" icon={<Target size={18} aria-hidden />}>
          {t.topic.toPractice}
        </ButtonLink>
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="related-title">
          <div className="section-head">
            <h2 id="related-title">{t.topic.related}</h2>
          </div>
          <TopicList topics={related} />
        </section>
      ) : null}

      <nav aria-label={t.topic.pager} className={styles.pager}>
        {previous ? (
          <ButtonLink variant="ghost" to={to(`learn/topics/${slugOf(previous.id)}`)} rel="prev">
            <ArrowLeft size={18} aria-hidden />
            <span>
              <span className={styles.pagerLabel}>{t.topic.previous}</span>
              {previous.title[locale]}
            </span>
          </ButtonLink>
        ) : (
          <span />
        )}
        {next ? (
          <ButtonLink variant="ghost" to={to(`learn/topics/${slugOf(next.id)}`)} rel="next">
            <span>
              <span className={styles.pagerLabel}>{t.topic.next}</span>
              {next.title[locale]}
            </span>
            <ArrowRight size={18} aria-hidden />
          </ButtonLink>
        ) : null}
      </nav>
    </div>
  );
}

function Claims({ claims }: { claims: TopicSummary["points"] }) {
  const { locale, t } = useI18n();
  return (
    <ul className={styles.claims}>
      {claims.map((claim) => (
        <li key={claim.text.uk}>
          {claim.text[locale]}{" "}
          <span className="small">
            {claim.references.map((reference) => (
              <ExternalLink key={reference.point} href={reference.url} className={styles.norm}>
                {reference.sourceId.includes(":pdr-") ? t.topic.norm(reference.point) : <span lang="uk">{reference.point}</span>}
              </ExternalLink>
            ))}
          </span>
        </li>
      ))}
    </ul>
  );
}
