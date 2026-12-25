import { useEffect } from "react";
import { Outlet, type ShouldRevalidateFunctionArgs, data } from "react-router";

import { staticContent } from "@/data/static-content";
import { RouteError } from "~/components/RouteError";
import { useAppState } from "~/state/app-state";
import { findPublicScope } from "~/state/scope";
import { ScopeContext } from "~/state/scope-context";
import type { Route } from "./+types/scope";

/** Runs while the site is built: each public page gets only the Ukraine/B content. */
export async function loader({ params }: Route.LoaderArgs) {
  const found = findPublicScope(params.jurisdiction, params.category);
  if (!found || params.category !== found.category.code.toLowerCase()) throw data(null, { status: 404 });
  return { content: await staticContent.getScopeContent(found.scope) };
}

/** The content is static: fetch it again only for another public scope. */
export function shouldRevalidate({ currentParams, nextParams }: ShouldRevalidateFunctionArgs) {
  return currentParams.jurisdiction !== nextParams.jurisdiction || currentParams.category !== nextParams.category;
}

export default function ScopeLayout({ loaderData, params }: Route.ComponentProps) {
  const found = findPublicScope(params.jurisdiction, params.category);
  const { savePreferences } = useAppState();
  const jurisdictionId = found?.scope.jurisdictionId;
  const categoryCode = found?.scope.categoryCode;

  // Remember the public context; language is saved separately by LocaleLayout.
  useEffect(() => {
    if (jurisdictionId && categoryCode) savePreferences({ jurisdictionId, categoryCode });
  }, [jurisdictionId, categoryCode, savePreferences]);

  if (!found) return null; // the loader has already answered with "not found"
  return (
    <ScopeContext value={{ ...found, content: loaderData.content }}>
      <Outlet />
    </ScopeContext>
  );
}

export function ErrorBoundary() {
  return <RouteError />;
}
