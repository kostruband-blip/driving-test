import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";

import styles from "./Accordion.module.css";

export function Accordion({ items }: { items: { title: string; content: ReactNode }[] }) {
  return (
    <div className={styles.group}>
      {items.map((item) => (
        <details key={item.title} className={styles.item}>
          <summary className={styles.summary}>
            {item.title}
            <ChevronDown className={styles.chevron} size={18} aria-hidden />
          </summary>
          <div className={styles.content}>{item.content}</div>
        </details>
      ))}
    </div>
  );
}
