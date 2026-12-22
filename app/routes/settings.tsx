import { Trash2 } from "lucide-react";
import { useState } from "react";

import { CategorySelector, CountrySelector, JurisdictionSelector, LanguageSelector } from "~/components/shell/selectors";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { Modal } from "~/components/ui/Dialog";
import { PageHeader } from "~/components/ui/PageHeader";
import { useToast } from "~/components/ui/Toast";
import { useI18n } from "~/i18n/context";
import { contextPath } from "~/navigation/paths";
import { useAppState, useCurrentScope } from "~/state/app-state";
import styles from "./settings.module.css";

export default function Settings() {
  const { locale, t } = useI18n();
  const current = useCurrentScope();
  const { clearData } = useAppState();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);

  const erase = async () => {
    setConfirming(false);
    await clearData();
    toast(t.settings.deleted);
  };

  return (
    <div className="stack">
      <PageHeader
        title={t.settings.title}
        crumbs={[{ label: t.nav.home, to: contextPath(locale, current.scope) }, { label: t.settings.title }]}
      />
      <Card id="study">
        <h2 className={styles.heading}>{t.settings.study}</h2>
        <div className={styles.fields}>
          <CountrySelector current={current} variant="field" />
          <JurisdictionSelector current={current} variant="field" />
          <CategorySelector current={current} variant="field" />
        </div>
      </Card>
      <Card>
        <h2 className={styles.heading}>{t.context.language}</h2>
        <div className={styles.fields}>
          <LanguageSelector current={current} variant="field" />
        </div>
      </Card>
      <Card>
        <h2 className={styles.heading}>{t.settings.data}</h2>
        <p className="muted">{t.settings.dataText}</p>
        <p className="muted small">{t.settings.exportSoon}</p>
        <div className={styles.danger}>
          <Button variant="secondary" icon={<Trash2 size={18} aria-hidden />} onClick={() => setConfirming(true)}>
            {t.settings.delete}
          </Button>
        </div>
      </Card>

      <Modal
        open={confirming}
        onClose={() => setConfirming(false)}
        title={t.settings.deleteTitle}
        actions={
          <>
            <Button variant="secondary" onClick={() => setConfirming(false)}>
              {t.common.cancel}
            </Button>
            <Button variant="danger" onClick={() => void erase()}>
              {t.settings.deleteConfirm}
            </Button>
          </>
        }
      >
        <p>{t.settings.deleteText}</p>
      </Modal>
    </div>
  );
}
