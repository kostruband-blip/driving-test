import { PageHeader } from "~/components/ui/PageHeader";
import { useI18n } from "~/i18n/context";
import { contextPath, globalPath } from "~/navigation/paths";
import { useCurrentScope } from "~/state/app-state";

/** A page of prose under "Help": about, privacy, terms. */
export function TextPage({ title, paragraphs }: { title: string; paragraphs: readonly string[] }) {
  const { locale, t } = useI18n();
  const { scope } = useCurrentScope();
  return (
    <div className="stack">
      <PageHeader
        title={title}
        crumbs={[
          { label: t.nav.home, to: contextPath(locale, scope) },
          { label: t.help.title, to: globalPath(locale, "help") },
          { label: title },
        ]}
      />
      <div className="stack-s" style={{ maxWidth: "44rem" }}>
        {paragraphs.map((text) => (
          <p key={text}>{text}</p>
        ))}
      </div>
    </div>
  );
}
