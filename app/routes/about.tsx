import { TextPage } from "~/components/TextPage";
import { useI18n } from "~/i18n/context";

export default function About() {
  const { t } = useI18n();
  return <TextPage title={t.about.title} paragraphs={t.about.paragraphs} />;
}
