import { TextPage } from "~/components/TextPage";
import { useI18n } from "~/i18n/context";

export default function Privacy() {
  const { t } = useI18n();
  return <TextPage title={t.privacy.title} paragraphs={t.privacy.paragraphs} />;
}
