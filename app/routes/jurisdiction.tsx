import { Outlet, useParams } from "react-router";

import { findJurisdiction } from "@/data/registry";
import { NotFound } from "~/components/NotFound";
import { RouteError } from "~/components/RouteError";

export default function JurisdictionLayout() {
  const { jurisdiction } = useParams();
  return findJurisdiction(jurisdiction) ? <Outlet /> : <NotFound />;
}

export function ErrorBoundary() {
  return <RouteError />;
}
