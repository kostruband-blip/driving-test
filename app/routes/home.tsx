import { ArrowRight, BookOpen, Bookmark, ChartColumnIncreasing, ChevronRight, Info, Target } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";

import { answeredCount, isTrainingFinished } from "@/domain/learning/training";
import heroPhone from "~/assets/hero-phone.webp";
import hero from "~/assets/hero.webp";
import { CardsPicture, ExamPicture, TrainingPicture } from "~/components/home/Illustrations";
import { InstallAppButton } from "~/components/home/InstallAppButton";
import { APP_NAME } from "~/components/ui/PageHeader";
import { EmptyState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { startPath } from "~/navigation/paths";
import { repositories } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";
import styles from "./home.module.css";

const MODES = [
  { id: "cards", section: "learn/cards", picture: CardsPicture },
  { id: "training", section: "practice/training", picture: TrainingPicture },
  { id: "exam", section: "exam", picture: ExamPicture },
] as const;

const EXTRAS = [
  { id: "topics", section: "learn/topics", icon: BookOpen },
  { id: "errors", section: "errors", icon: Target },
  { id: "progress", section: "progress", icon: ChartColumnIncreasing },
  { id: "favorites", section: "favorites", icon: Bookmark },
] as const;

type Unfinished = Partial<Record<(typeof MODES)[number]["id"], { done: number; total: number }>>;

/** What waits for the learner to go on with it. */
function useUnfinished(): Unfinished {
  const { scope: { jurisdictionId, categoryCode } } = useScope();
  const [unfinished, setUnfinished] = useState<Unfinished>({});
  useEffect(() => {
    let active = true;
    const scope = { jurisdictionId, categoryCode };
    void Promise.all([repositories.cardSitting.load(scope), repositories.training.load(scope), repositories.examRuns.load(scope)]).then(
      ([{ value: cards }, { value: training }, { value: exam }]) => {
        if (!active) return;
        const started = (session: typeof cards) =>
          session && answeredCount(session) > 0 && !isTrainingFinished(session) ? { done: answeredCount(session), total: session.questionIds.length } : undefined;
        setUnfinished({
          cards: started(cards),
          training: started(training),
          exam: exam?.status === "active" ? { done: exam.items.filter((item) => item.selectedOption !== undefined).length, total: exam.items.length } : undefined,
        });
      },
    );
    return () => { active = false; };
  }, [jurisdictionId, categoryCode]);
  return unfinished;
}

/** One screen: three ways to study, and a few links for those who want more. */
export default function Home() {
  const { content } = useScope();
  const { locale, t } = useI18n();
  const { to } = useScopeLinks();
  const unfinished = useUnfinished();

  return (
    <div className={styles.page}>
      <title>{`${t.home.title} · ${APP_NAME}`}</title>

      <section className={styles.hero} aria-labelledby="hero-title">
        <InstallAppButton className={styles.install} />
        <picture>
          <source media="(min-width: 768px)" srcSet={hero} />
          <img src={heroPhone} alt="" width={889} height={600} fetchPriority="high" />
        </picture>
        <div className={styles.heroText}>
          <h1 id="hero-title">{t.home.title}</h1>
          <p>{t.home.lead}</p>
        </div>
      </section>

      <div className={styles.content}>
        {content.topics.length === 0 ? (
          <EmptyState title={t.home.plannedTitle}>
            <p>{t.home.plannedText}</p>
          </EmptyState>
        ) : (
          <>
            <ul className={styles.modes}>
              {MODES.map(({ id, section, picture: Picture }) => {
                const waiting = unfinished[id];
                return (
                  <li key={id}>
                    <Link to={to(section)} className={styles.mode} prefetch="intent">
                      <span className={styles.picture}><Picture /></span>
                      <span className={styles.modeText}>
                        <strong>{t.home.modes[id].title}</strong>
                        <span>{t.home.modes[id].text}</span>
                        {waiting ? <span className={styles.waiting}>{t.home.waiting(waiting.done, waiting.total)}</span> : null}
                      </span>
                      <span className={styles.go}>
                        <span className={styles.goText} aria-hidden>{waiting ? t.home.goOn : t.home.start}</span>
                        <ArrowRight size={24} aria-hidden />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>

            <section className={styles.extra} aria-labelledby="extra-title">
              <h2 id="extra-title">{t.home.extraTitle}</h2>
              <ul>
                {EXTRAS.map(({ id, section, icon: Icon }) => (
                  <li key={id}>
                    <Link to={to(section)}>
                      <Icon size={32} aria-hidden />
                      {t.home.extra[id]}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </>
        )}

        <Link to={startPath(locale)} className={styles.strip}>
          <Info size={24} aria-hidden />
          <span>
            <span>{t.home.free}</span>
            <span>{t.home.countries}</span>
          </span>
          <ChevronRight size={20} aria-hidden />
        </Link>
      </div>
    </div>
  );
}
