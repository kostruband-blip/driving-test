import { Search as SearchIcon } from "lucide-react";
import { useDeferredValue, useEffect, useId, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";

import { staticContent } from "@/data/static-content";
import { slugOf } from "@/domain/content/common";
import type { RoadElement } from "@/domain/content/road-element";
import type { Topic } from "@/domain/content/schema";
import { search, toEntry } from "@/domain/search/match";
import { BankError } from "~/components/learning/BankError";
import { RoadElementPicture } from "~/components/learning/RoadElements";
import { Button } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { LoadingState } from "~/components/ui/States";
import { useI18n } from "~/i18n/context";
import { useBankTranslations, useQuestionBank } from "~/state/question-bank";
import { findPublicScope } from "~/state/scope";
import { useScope, useScopeLinks } from "~/state/scope-context";
import { useHydrated } from "~/state/use-hydrated";
import type { Route } from "./+types/search";
import styles from "./search.module.css";

/** Runs while the site is built: signs and markings, and what the summaries of the topics say. */
export async function loader({ params }: Route.LoaderArgs) {
  const found = findPublicScope(params.jurisdiction, params.category);
  if (!found) return { elements: [], summaries: {} };
  const locale = params.locale === "ru" ? "ru" : "uk";
  const { topics } = await staticContent.getScopeContent(found.scope);
  const summaries = await Promise.all(topics.map(async ({ id }) => {
    const summary = await staticContent.getTopicSummary(found.scope, id);
    return [id, summary ? [summary.essence, ...summary.points.map((point) => point.text)].map((text) => text[locale]).join(" ") : ""] as const;
  }));
  return { elements: await staticContent.getRoadElements(found.scope.jurisdictionId), summaries: Object.fromEntries(summaries) as Record<string, string> };
}

const FIRST = 20;

export default function SearchPage({ loaderData }: Route.ComponentProps) {
  const { locale, t } = useI18n();
  const { content, jurisdiction } = useScope();
  const { to, home } = useScopeLinks();
  const hydrated = useHydrated();
  const [params, setParams] = useSearchParams();
  const saved = hydrated ? params.get("q") ?? "" : "";
  const [typed, setTyped] = useState<string | null>(null);
  const query = typed ?? saved;
  const wanted = useDeferredValue(query.trim());
  const [shown, setShown] = useState(FIRST);
  const input = useId();
  const { bank, failed, retry } = useQuestionBank();
  const translated = locale !== jurisdiction.contentLanguage && content.translations.includes(locale);
  const translations = useBankTranslations(locale, translated && wanted !== "");

  // The address keeps the query, so that "back" from a question returns to the list.
  useEffect(() => {
    if (typed === null) return;
    const timer = window.setTimeout(() => {
      setParams(typed.trim() ? { q: typed.trim() } : {}, { replace: true, preventScrollReset: true });
    }, 400);
    return () => window.clearTimeout(timer);
  }, [typed, setParams]);

  const topicEntries = useMemo(
    () => content.topics.map((topic) => toEntry<Topic>(topic, `${topic.title.uk} ${topic.title.ru}`, loaderData.summaries[topic.id])),
    [content, loaderData],
  );
  const elementEntries = useMemo(
    () => loaderData.elements.map((element) => toEntry<RoadElement>(element, `${element.code} ${element.title.uk} ${element.title.ru}`, element.meaning[locale])),
    [loaderData, locale],
  );
  const questionEntries = useMemo(() => (bank?.sets ?? []).flatMap(({ topicId, questions }) => questions.map((question, index) => {
    const version = translations?.[question.id];
    return toEntry(
      { question, topicId, position: index + 1, translation: version?.text },
      `${question.section}-${question.number} ${question.text} ${version?.text ?? ""}`,
      [...question.options, ...(version?.options ?? [])].join(" "),
    );
  })), [bank, translations]);

  const found = useMemo(() => ({
    topics: search(topicEntries, wanted),
    elements: search(elementEntries, wanted),
    questions: search(questionEntries, wanted),
  }), [topicEntries, elementEntries, questionEntries, wanted]);
  if (failed) return <BankError title={t.search.title} onRetry={retry} />;

  const waiting = bank === null || (translated && translations === null);
  const total = found.topics.length + found.elements.length + found.questions.length;
  const lang = jurisdiction.contentLanguage;
  return (
    <div className="stack">
      <PageHeader title={t.search.title} lead={t.search.lead} crumbs={[home, { label: t.search.title }]} />
      <form role="search" className={styles.form} onSubmit={(event) => event.preventDefault()}>
        <label htmlFor={input} className="visually-hidden">{t.search.label}</label>
        <SearchIcon size={20} aria-hidden />
        <input
          id={input}
          type="search"
          value={query}
          placeholder={t.search.placeholder}
          autoComplete="off"
          enterKeyHint="search"
          onChange={(event) => { setTyped(event.target.value); setShown(FIRST); }}
        />
      </form>
      <p role="status" className="muted">
        {wanted.length < 2 ? t.search.hint : total > 0 ? t.search.found(found.topics.length, found.elements.length, found.questions.length) : waiting ? "" : t.search.nothing(wanted)}
      </p>
      {wanted.length >= 2 && waiting ? <LoadingState label={t.common.loading} /> : null}
      {found.topics.length > 0 ? (
        <section aria-labelledby="found-topics" className="stack-s">
          <h2 id="found-topics">{t.search.topics}</h2>
          <ul className={styles.results}>
            {found.topics.slice(0, 8).map((topic) => (
              <li key={topic.id}><Link to={to(`learn/topics/${slugOf(topic.id)}`)}>{topic.title[locale]}</Link></li>
            ))}
          </ul>
        </section>
      ) : null}
      {found.elements.length > 0 ? (
        <section aria-labelledby="found-signs" className="stack-s">
          <h2 id="found-signs">{t.search.elements}</h2>
          <ul className={styles.results}>
            {found.elements.slice(0, 12).map((element) => (
              <li key={element.id} className={styles.element}>
                <div className={styles.picture}><RoadElementPicture element={element} /></div>
                <div>
                  <Link to={to(element.id.includes(":sign:") ? `learn/signs/${slugOf(element.groupId)}` : "learn/markings")}>{element.code} {element.title[locale]}</Link>
                  <p className="muted small">{element.meaning[locale]}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {found.questions.length > 0 ? (
        <section aria-labelledby="found-questions" className="stack-s">
          <h2 id="found-questions">{t.search.questions}</h2>
          <ul className={styles.results}>
            {found.questions.slice(0, shown).map(({ question, topicId, position, translation }) => (
              <li key={question.id}>
                <Link to={`${to(`practice/topics/${slugOf(topicId)}`)}#q-${position}`} lang={lang}>{question.text}</Link>
                {translation ? <p className="muted small">{translation}</p> : null}
                <p className="muted small">{t.quiz.reference(question.section, question.number)}</p>
              </li>
            ))}
          </ul>
          {found.questions.length > shown ? (
            <div className="actions"><Button variant="secondary" onClick={() => setShown((count) => count + FIRST)}>{t.search.more(found.questions.length - shown)}</Button></div>
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
