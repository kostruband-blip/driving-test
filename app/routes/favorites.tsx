import { Layers, Star, Target } from "lucide-react";

import { favoriteIds } from "@/domain/progress/favorites";
import { slugOf } from "@/domain/content/common";
import { BankError } from "~/components/learning/BankError";
import { FavoriteButton } from "~/components/learning/FavoriteButton";
import { QuestionPictures } from "~/components/learning/QuestionPictures";
import styles from "~/components/learning/study.module.css";
import { ButtonLink } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useFavorites } from "~/state/app-state";
import { useQuestionBank } from "~/state/question-bank";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { Link } from "react-router";

export default function Favorites() {
  const { locale, t } = useI18n();
  const { scope, content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();
  const favorites = useFavorites(scope);
  const { bank, failed, retry } = useQuestionBank();
  const topics = new Map(content.topics.map((topic) => [topic.id, topic]));

  if (failed) return <BankError title={t.favorites.title} onRetry={retry} />;
  const items = favorites && bank ? favoriteIds(favorites).flatMap((id) => bank.byId.get(id) ?? []) : null;

  return (
    <div className="stack">
      <PageHeader title={t.favorites.title} lead={items?.length ? t.favorites.count(items.length) : undefined} crumbs={[home, { label: t.favorites.title }]} />
      {items === null ? (
        <LoadingState label={t.common.loading} />
      ) : items.length === 0 ? (
        <EmptyState icon={Star} title={t.favorites.emptyTitle} actions={<ButtonLink variant="secondary" to={to("practice/topics")}>{t.favorites.toPractice}</ButtonLink>}>
          <p>{t.favorites.emptyText}</p>
        </EmptyState>
      ) : (
        <>
          <div className="actions">
            <ButtonLink to={to("practice/training?preset=favorites")} icon={<Target size={18} aria-hidden />}>{t.favorites.train}</ButtonLink>
            <ButtonLink variant="secondary" to={to("learn/cards?set=favorites")} icon={<Layers size={18} aria-hidden />}>{t.favorites.cards}</ButtonLink>
          </div>
          <ul className={styles.items}>
            {items.map(({ question, topicId }) => {
              const topic = topics.get(topicId);
              return (
                <li key={question.id} className={styles.item}>
                  <div className={styles.itemHead}>
                    <h2 lang={jurisdiction.contentLanguage}>{question.text}</h2>
                    <FavoriteButton questionId={question.id} topicId={topicId} />
                  </div>
                  <QuestionPictures question={question} />
                  {topic ? (
                    <p className="small">
                      <Link to={to(`practice/topics/${slugOf(topicId)}`)}>{topic.title[locale]}</Link>
                    </p>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
