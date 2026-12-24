import { Download, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";

import { type Backup, parseBackup } from "@/data/backup";
import { THEMES } from "@/domain/user/preferences";

import { ChoiceGroup } from "~/components/learning/ChoiceGroup";
import { OfflineCard } from "~/components/OfflineCard";
import { CategorySelector, CountrySelector, JurisdictionSelector, LanguageSelector } from "~/components/shell/selectors";
import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { Modal } from "~/components/ui/Dialog";
import { PageHeader } from "~/components/ui/PageHeader";
import { useToast } from "~/components/ui/Toast";
import { useI18n } from "~/i18n/context";
import { formatDate } from "~/i18n/index";
import { contextPath } from "~/navigation/paths";
import { useAppState, useCurrentScope } from "~/state/app-state";
import styles from "./settings.module.css";

export default function Settings() {
  const { locale, t } = useI18n();
  const current = useCurrentScope();
  const { preferences, savePreferences, clearData, exportBackup, restoreBackup } = useAppState();
  const toast = useToast();
  const [confirming, setConfirming] = useState(false);

  const [incoming, setIncoming] = useState<Backup | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const download = async () => {
    const backup = await exportBackup();
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `global-driving-test-${backup.exportedAt.slice(0, 10)}.json`;
    link.click();
    // The browser needs the address for a moment after the click.
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
    toast(t.settings.exported);
  };

  const choose = async (chosen: File) => {
    const parsed = parseBackup(await chosen.text().catch(() => ""));
    setBackupError(parsed.ok ? null : t.settings.importErrors[parsed.reason]);
    if (parsed.ok) setIncoming(parsed.backup);
  };

  const restore = async (backup: Backup) => {
    setIncoming(null);
    try {
      await restoreBackup(backup);
      toast(t.settings.imported);
    } catch {
      setBackupError(t.settings.importErrors.notSaved);
    }
  };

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
      <Card id="appearance">
        <h2 className={styles.heading}>{t.appearance.title}</h2>
        <div className="stack-s">
          <ChoiceGroup
            legend={t.appearance.theme}
            choices={THEMES.map((id) => ({ id, label: t.appearance.themes[id] }))}
            value={preferences?.theme ?? "system"}
            onChange={(theme) => savePreferences({ theme })}
          />
          <label className={styles.check}>
            <input type="checkbox" checked={preferences?.answerKeys !== false} onChange={(event) => savePreferences({ answerKeys: event.target.checked })} />
            <span>{t.appearance.keys}<span className="muted small">{t.appearance.keysHint}</span></span>
          </label>
        </div>
      </Card>
      <OfflineCard />
      <Card>
        <h2 className={styles.heading}>{t.settings.data}</h2>
        <p className="muted">{t.settings.dataText}</p>
        <h3 className={styles.subheading}>{t.settings.backup}</h3>
        <p className="muted">{t.settings.backupText}</p>
        <div className={`actions ${styles.backup}`}>
          <Button variant="secondary" icon={<Download size={18} aria-hidden />} onClick={() => void download()}>
            {t.settings.export}
          </Button>
          <Button variant="secondary" icon={<Upload size={18} aria-hidden />} onClick={() => file.current?.click()}>
            {t.settings.import}
          </Button>
          <input
            ref={file}
            type="file"
            accept="application/json,.json"
            hidden
            aria-label={t.settings.import}
            onChange={(event) => {
              const chosen = event.target.files?.[0];
              // The same file can be chosen again after a correction.
              event.target.value = "";
              if (chosen) void choose(chosen);
            }}
          />
        </div>
        {backupError ? <p role="alert" className="error-text">{backupError}</p> : null}
        <div className={styles.danger}>
          <Button variant="secondary" icon={<Trash2 size={18} aria-hidden />} onClick={() => setConfirming(true)}>
            {t.settings.delete}
          </Button>
        </div>
      </Card>

      <Modal
        open={incoming !== null}
        onClose={() => setIncoming(null)}
        title={t.settings.importTitle}
        actions={
          <>
            <Button variant="secondary" onClick={() => setIncoming(null)}>
              {t.common.cancel}
            </Button>
            <Button onClick={() => { if (incoming) void restore(incoming); }}>{t.settings.importConfirm}</Button>
          </>
        }
      >
        <p>{t.settings.importText(formatDate(incoming?.exportedAt ?? ""))}</p>
      </Modal>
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
