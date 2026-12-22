import { isRouteErrorResponse, useParams, useRouteError } from "react-router";

import { DEFAULT_LOCALE, MESSAGES, isLocale } from "~/i18n/index";
import { NotFound } from "./NotFound";
import { Button } from "./ui/Button";
import { ErrorState } from "./ui/States";

/** What a route shows when it fails: "not found" or a generic error with a retry. */
export function RouteError() {
  const error = useRouteError();
  const { locale: param } = useParams();
  const t = MESSAGES[isLocale(param) ? param : DEFAULT_LOCALE];

  if (isRouteErrorResponse(error) && error.status === 404) return <NotFound />;

  if (import.meta.env.DEV) console.error(error);
  return (
    <ErrorState
      title={t.errorPage.title}
      actions={<Button onClick={() => window.location.reload()}>{t.errorPage.reload}</Button>}
    >
      <p>{t.errorPage.text}</p>
    </ErrorState>
  );
}
