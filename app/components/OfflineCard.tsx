import { Download, Trash2 } from "lucide-react";

import { Button } from "~/components/ui/Button";
import { Card } from "~/components/ui/Card";
import { useI18n } from "~/i18n/context";
import { useOffline } from "~/state/offline";

/** Installing the site as an app and keeping all of it on the device. */
export function OfflineCard() {
  const { locale, t } = useI18n();
  const { status, share, megabytes, download, remove } = useOffline(locale);
  return (
    <Card id="offline" className="stack-s">
      <h2>{t.offline.title}</h2>
      <p>{t.offline.text}</p>
      {status === "unsupported" ? <p className="muted">{t.offline.unsupported}</p> : null}
      <p role="status">
        {status === "loading" ? t.offline.loading(Math.floor(share * 100)) : status === "ready" ? t.offline.ready : ""}
      </p>
      {status === "failed" ? <p role="alert" className="error-text">{t.offline.failed}</p> : null}
      <div className="actions">
        {status === "none" || status === "failed" || status === "loading" ? (
          <Button variant="secondary" disabled={status === "loading"} icon={<Download size={18} aria-hidden />} onClick={() => void download()}>
            {t.offline.download(megabytes)}
          </Button>
        ) : null}
        {status === "ready" ? (
          <Button variant="secondary" icon={<Trash2 size={18} aria-hidden />} onClick={() => void remove()}>{t.offline.remove}</Button>
        ) : null}
      </div>
      <h3>{t.offline.installTitle}</h3>
      <ul>{t.offline.install.map((line) => <li key={line}>{line}</li>)}</ul>
    </Card>
  );
}
