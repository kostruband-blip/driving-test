import { CircleCheck, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router";

import { slugOf } from "@/domain/content/common";
import type { Topic } from "@/domain/content/schema";
import { useI18n } from "~/i18n/context";
import { useScopeLinks } from "~/state/scope-context";
import styles from "./TopicList.module.css";

/** Topics as rows; opened ones are marked with an icon and a word. */
export function TopicList({
  topics,
  opened,
  note,
  section = "learn/topics",
}: {
  topics: Topic[];
  opened?: ReadonlySet<string>;
  note?: (topic: Topic) => ReactNode;
  /** Where a row leads: the topic itself or its questions. */
  section?: "learn/topics" | "practice/topics";
}) {
  const { locale, t } = useI18n();
  const { to } = useScopeLinks();
  return (
    <ol className={styles.list}>
      {topics.map((topic) => (
        <li key={topic.id}>
          <Link to={to(`${section}/${slugOf(topic.id)}`)} className={styles.row}>
            <span className={styles.number} aria-hidden={topic.number === undefined || undefined}>
              {topic.number ?? "•"}
            </span>
            <span className={styles.title}>
              {topic.title[locale]}
              {note ? <span className={styles.note}>{note(topic)}</span> : null}
            </span>
            {opened?.has(topic.id) ? (
              <span className={styles.opened}>
                <CircleCheck size={16} aria-hidden />
                {t.topics.opened}
              </span>
            ) : null}
            <ChevronRight className={styles.chevron} size={18} aria-hidden />
          </Link>
        </li>
      ))}
    </ol>
  );
}
