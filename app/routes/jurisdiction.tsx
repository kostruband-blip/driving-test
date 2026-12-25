import { Outlet, data, useParams } from "react-router";

import { findJurisdiction } from "@/data/public-registry";
import { PUBLIC_SCOPE } from "@/domain/jurisdiction/schema";
import { NotFound } from "~/components/NotFound";
import { RouteError } from "~/components/RouteError";
import type { Route } from "./+types/jurisdiction";

/** The public app has one jurisdiction; planned or legacy scopes are not routable. */
export async function loader({ params }: Route.LoaderArgs) {
  if (params.jurisdiction !== PUBLIC_SCOPE.jurisdictionId) throw data(null, { status: 404 });
  return null;
}

export default function JurisdictionLayout() {
  const { jurisdiction } = useParams();
  return findJurisdiction(jurisdiction) ? <Outlet /> : <NotFound />;
}

export function ErrorBoundary() {
  return <RouteError />;
}
