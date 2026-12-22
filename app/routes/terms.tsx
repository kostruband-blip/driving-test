import { TextPage } from "~/components/TextPage";
import { useI18n } from "~/i18n/context";

export default function Terms() {
  const { t } = useI18n();
  return <TextPage title={t.terms.title} paragraphs={t.terms.paragraphs} />;
}
