import { useParams } from "react-router";

import { DEFAULT_LOCALE, MESSAGES, isLocale } from "~/i18n/index";
import { startPath } from "~/navigation/paths";
import { ButtonLink } from "./ui/Button";
import { APP_NAME } from "./ui/PageHeader";
import { ErrorState } from "./ui/States";

export function NotFound() {
  const { locale: param } = useParams();
  const locale = isLocale(param) ? param : DEFAULT_LOCALE;
  const t = MESSAGES[locale];
  return (
    <>
      <title>{`${t.notFound.title} · ${APP_NAME}`}</title>
      <ErrorState title={t.notFound.title} actions={<ButtonLink to={startPath(locale)}>{t.common.home}</ButtonLink>}>
        <p>{t.notFound.text}</p>
      </ErrorState>
    </>
  );
}
