import { ArrowRight, ClipboardCheck, ListChecks, Route as RouteIcon, RotateCcw, Signpost, Target } from "lucide-react";
import { Link } from "react-router";

import { slugOf } from "@/domain/content/common";
import { recentTopics } from "@/domain/progress/activity";
import { ExamPlanCard } from "~/components/learning/ExamPlanCard";
import { TodayPlan } from "~/components/learning/StudyPlan";
import { ButtonLink } from "~/components/ui/Button";
import { FeatureCard } from "~/components/ui/FeatureCard";
import { APP_NAME } from "~/components/ui/PageHeader";
import { ProgressCard } from "~/components/ui/ProgressCard";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { directionIcon, directionSection } from "~/navigation/directions";
import { featureById } from "~/navigation/features";
import { globalPath } from "~/navigation/paths";
import { useActivity, useQuestionProgress } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./home.module.css";

export default function Home() {
  const { scope, content, jurisdiction, category } = useScope();
  const { locale, t } = useI18n();
  const { to } = useScopeLinks();
  const activity = useActivity(scope);
  const progress = useQuestionProgress(scope);

  const hasContent = content.topics.length > 0;
  const opened = activity ? recentTopics(activity).filter((id) => content.topics.some((topic) => topic.id === id)) : [];
  const last = content.topics.find((topic) => topic.id === opened[0]);
  const next = content.topics.find((topic) => !opened.includes(topic.id));

  // Each shortcut states the status of the feature it opens, so none of them promises too much.
  const quick = [
    { id: "topics", icon: ListChecks, section: "learn/topics", feature: "lessons" },
    { id: "practice", icon: Target, section: "practice/topics", feature: "byTopic" },
    { id: "exam", icon: ClipboardCheck, section: "exam", feature: "fullExam" },
    { id: "errors", icon: RotateCcw, section: "errors", feature: "myMistakes" },
    { id: "signs", icon: Signpost, section: "learn/signs", feature: "signs" },
    { id: "scenarios", icon: RouteIcon, section: "scenarios", feature: "intersections" },
  ] as const;

  return (
    <div className="stack">
      <title>{`${t.nav.home} · ${APP_NAME}`}</title>

      <section className={styles.hero} aria-labelledby="hero-title">
        <p className={styles.context}>
          {jurisdiction.countryName[locale]} · {t.context.categoryName(category.code)}
        </p>
        <h1 id="hero-title">{t.home.heroTitle}</h1>
        <p className={styles.lead}>{t.home.heroLead}</p>
        {hasContent ? (
          <div className="actions">
            {last ? (
              <ButtonLink size="lg" to={to(`learn/topics/${slugOf(last.id)}`)}>
                {t.home.continue}
                <ArrowRight size={18} aria-hidden />
              </ButtonLink>
            ) : null}
            <ButtonLink size="lg" variant={last ? "onDark" : "primary"} to={to("learn")}>
              {t.home.start}
            </ButtonLink>
          </div>
        ) : null}
        {last ? <p className={styles.last}>{t.home.lastTopic(last.title[locale])}</p> : null}
      </section>

      {hasContent ? (
        <>
          <TodayPlan />
          <ExamPlanCard />
          <section aria-labelledby="quick-title">
            <div className="section-head">
              <h2 id="quick-title">{t.home.quickTitle}</h2>
              <Link to={to("tools")}>{t.tools.title}</Link>
            </div>
            <ul className={styles.quick}>
              {quick.map(({ id, icon: Icon, section, feature }) => {
                const { status } = featureById(feature);
                return (
                  <li key={id}>
                    <Link to={to(section)} className={styles.quickLink}>
                      <Icon size={22} aria-hidden />
                      <span>
                        {t.home.quick[id]}
                        {status === "ready" ? null : <span className={styles.quickStatus}>{t.status[status]}</span>}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="directions-title">
            <div className="section-head">
              <div>
                <h2 id="directions-title">{t.home.directionsTitle}</h2>
                <p className="muted small">{t.home.directionsLead}</p>
              </div>
            </div>
            <ul className="grid grid-compact">
              {content.directions.map((direction) => (
                <li key={direction.id}>
                  <FeatureCard
                    icon={directionIcon(direction)}
                    title={direction.title[locale]}
                    description={t.home.topicsCount(direction.topicIds.length)}
                    to={to(directionSection(direction))}
                  />
                </li>
              ))}
            </ul>
          </section>

          <section aria-labelledby="progress-title">
            <div className="section-head">
              <h2 id="progress-title">{t.home.progressTitle}</h2>
              <Link to={to("progress")}>{t.progress.title}</Link>
            </div>
            {activity === null ? (
              <LoadingState label={t.common.loading} />
            ) : opened.length === 0 ? (
              <EmptyState
                heading="h3"
                title={t.home.progressEmptyTitle}
                actions={
                  <ButtonLink variant="secondary" to={to("learn/topics")}>
                    {t.progress.toTopics}
                  </ButtonLink>
                }
              >
                <p>{t.home.progressEmptyText}</p>
              </EmptyState>
            ) : (
              <div className={styles.progress}>
                <ProgressCard
                  label={t.home.openedTopics}
                  value={t.progress.ofTotal(opened.length, content.topics.length)}
                  ratio={opened.length / content.topics.length}
                />
                {next ? (
                  <FeatureCard
                    eyebrow={t.home.nextTopic}
                    title={next.title[locale]}
                    to={to(`learn/topics/${slugOf(next.id)}`)}
                  />
                ) : null}
                {progress && Object.keys(progress.questions).length === 0 ? <p className="muted small">{t.progress.answersEmpty}</p> : null}
              </div>
            )}
          </section>
        </>
      ) : (
        <EmptyState
          title={t.home.plannedTitle}
          actions={
            <>
              <ButtonLink to={to("tools")}>{t.tools.title}</ButtonLink>
              <ButtonLink variant="secondary" to={globalPath(locale, "settings")}>
                {t.nav.settings}
              </ButtonLink>
            </>
          }
        >
          <p>{t.home.plannedText}</p>
        </EmptyState>
      )}
    </div>
  );
}
