import { ArrowRight } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link, type LinkProps } from "react-router";

import styles from "./FeatureCard.module.css";

/**
 * A feature with its description and availability. With a target the whole card is
 * clickable through the title link, so assistive technology hears one link.
 */
export function FeatureCard({
  id,
  icon: Icon,
  title,
  description,
  eyebrow,
  badge,
  to,
  highlighted = false,
  heading: Heading = "h3",
}: {
  id?: string;
  icon?: LucideIcon;
  title: string;
  description?: string;
  eyebrow?: string;
  badge?: ReactNode;
  /** Without a target the card only informs: no link, no arrow. */
  to?: LinkProps["to"];
  /** Set for the card a link pointed at (e.g. "practice#random"). */
  highlighted?: boolean;
  heading?: "h2" | "h3";
}) {
  return (
    <article id={id} className={[styles.card, to ? styles.clickable : "", highlighted ? styles.highlighted : ""].join(" ")}>
      <div className={styles.top}>
        {Icon ? (
          <span className={styles.icon}>
            <Icon size={22} aria-hidden />
          </span>
        ) : null}
        {badge}
      </div>
      {eyebrow ? <p className={styles.eyebrow}>{eyebrow}</p> : null}
      <Heading className={styles.title}>
        {to ? (
          <Link to={to} className={styles.link}>
            {title}
          </Link>
        ) : (
          title
        )}
      </Heading>
      {description ? <p className={styles.description}>{description}</p> : null}
      {to ? <ArrowRight className={styles.arrow} size={18} aria-hidden /> : null}
    </article>
  );
}
