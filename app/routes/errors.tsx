import { RotateCcw } from "lucide-react";

import { slugOf } from "@/domain/content/common";
import { isCardDue, openMistakes } from "@/domain/learning/cards";
import { ButtonLink } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { PageHeader } from "~/components/ui/PageHeader";
import { EmptyState, LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useCardDeck } from "~/state/app-state";
import { useScope, useScopeLinks } from "~/state/scope-context";

export default function Errors() {
  const { locale, t } = useI18n();
  const { scope, content } = useScope();
  const { to, home } = useScopeLinks();
  const deck = useCardDeck(scope);
  const topicsById = new Map(content.topics.map((topic) => [topic.id, topic]));
  const counts = new Map<string, number>();
  const mistakes = (deck ? openMistakes(deck) : []).map((id) => deck!.cards[id]!);
  for (const { topicId } of mistakes) counts.set(topicId, (counts.get(topicId) ?? 0) + 1);
  const due = mistakes.filter((card) => isCardDue(card, new Date())).length;
  const topics = [...counts.entries()]
    .flatMap(([topicId, count]) => {
      const topic = topicsById.get(topicId);
      return topic ? [{ topic, count }] : [];
    })
    .sort((a, b) => a.topic.order - b.topic.order);
  const total = [...counts.values()].reduce((sum, count) => sum + count, 0);

  return (
    <div className="stack">
      <PageHeader title={t.errorsPage.title} lead={deck ? t.errorsPage.reviewCount(total) : undefined} crumbs={[home, { label: t.errorsPage.title }]} />
      {deck === null ? (
        <LoadingState label={t.errorsPage.loading} />
      ) : topics.length === 0 ? (
        <EmptyState icon={RotateCcw} title={t.errorsPage.emptyTitle} actions={<ButtonLink to={to("practice/topics")}>{t.errorsPage.learn}</ButtonLink>}>
          <p>{t.errorsPage.emptyText}</p>
        </EmptyState>
      ) : (
        <>
        <div className="stack-s">
          <p>{t.errorsPage.due(due, total - due)}</p>
          <p className="muted small">{t.errorsPage.rule}</p>
          <div className="actions">
            <ButtonLink to={to("practice/training?preset=errors")} icon={<RotateCcw size={18} aria-hidden />}>{t.errorsPage.reviewAll}</ButtonLink>
          </div>
        </div>
        <ul className="grid">
          {topics.map(({ topic, count }) => (
            <li key={topic.id}>
              <Card>
                <h2>{topic.title[locale]}</h2>
                <p>{t.errorsPage.reviewCount(count)}</p>
                <ButtonLink variant="secondary" to={to(`practice/topics/${slugOf(topic.id)}?mode=errors`)} icon={<RotateCcw size={18} aria-hidden />}>
                  {t.errorsPage.review}
                </ButtonLink>
              </Card>
            </li>
          ))}
        </ul>
        </>
      )}
    </div>
  );
}
