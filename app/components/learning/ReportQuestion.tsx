import { Copy, Flag } from "lucide-react";
import { useId, useState } from "react";

import type { Question } from "@/domain/content/schema";
import { Button } from "~/components/ui/Button";
import { Modal } from "~/components/ui/Dialog";
import { ExternalLink } from "~/components/ui/ExternalLink";
import { useI18n } from "~/i18n/context";
import styles from "./learning.module.css";

const ISSUES_URL = "https://github.com/kostruband-blip/driving-test/issues/new";

/** Tell the author about a mistake. The site has no server, so the learner sends the text through GitHub or copies it. */
export function ReportQuestion({ question }: { question: Question }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [copied, setCopied] = useState("");
  const field = useId();
  const reference = t.quiz.reference(question.section, question.number);
  const body = () => `${text.trim()}\n\n${reference}\n${question.id}\n${window.location.origin}${window.location.pathname}`;

  return (
    <>
      <div className="actions">
        <Button variant="ghost" icon={<Flag size={18} aria-hidden />} onClick={() => { setCopied(""); setOpen(true); }}>
          {t.report.open}
          <span className="visually-hidden">: {reference}</span>
        </Button>
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title={t.report.title}>
        <div className="stack-s">
          <p>{reference}</p>
          <label htmlFor={field}>{t.report.label}</label>
          <textarea id={field} className={styles.reportText} rows={4} maxLength={1500} value={text} onChange={(event) => setText(event.target.value)} />
          <p className="muted small">{t.report.how}</p>
          {open ? (
            <div className="actions">
              <Button
                variant="secondary"
                icon={<Copy size={18} aria-hidden />}
                onClick={() => {
                  navigator.clipboard.writeText(body()).then(() => setCopied(t.report.copied), () => setCopied(t.report.notCopied));
                }}
              >
                {t.report.copy}
              </Button>
              <ExternalLink href={`${ISSUES_URL}?${new URLSearchParams({ title: `${t.report.issueTitle}: ${question.id}`, body: body() })}`}>
                {t.report.send}
              </ExternalLink>
            </div>
          ) : null}
          <p role="status" className="small">{copied}</p>
        </div>
      </Modal>
    </>
  );
}
