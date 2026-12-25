import { ArrowRight } from "lucide-react";

import { ButtonLink } from "~/components/ui/Button";
import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { contextPath } from "~/navigation/paths";
import { DEFAULT_SCOPE } from "~/state/scope";
import styles from "./start.module.css";

/** First visit: a single Ukrainian learning context; only the interface language is configurable. */
export default function Start() {
  const { locale, t } = useI18n();
  return (
    <div className={`stack ${styles.page}`}>
      <PageHeader title={t.start.title} lead={t.start.lead} />
      <div>
        <ButtonLink size="lg" to={contextPath(locale, DEFAULT_SCOPE)}>
          {t.start.submit}
          <ArrowRight size={18} aria-hidden />
        </ButtonLink>
      </div>
    </div>
  );
}
