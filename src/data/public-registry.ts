import { PUBLIC_SCOPE, type Jurisdiction, jurisdictionSchema } from "../domain/jurisdiction/schema.ts";

/**
 * The jurisdiction metadata shipped to the browser.
 * Other content stays in the build-only registry and is never part of this Ukraine-only app.
 */
const files = import.meta.glob<unknown>("../../content/ua/jurisdiction.json", { eager: true, import: "default" });

export const JURISDICTIONS: readonly Jurisdiction[] = Object.values(files)
  .map((data) => jurisdictionSchema.parse(data))
  .filter((jurisdiction) => jurisdiction.id === PUBLIC_SCOPE.jurisdictionId)
  .sort((a, b) => a.order - b.order);

export const findJurisdiction = (id: string | undefined): Jurisdiction | undefined =>
  JURISDICTIONS.find((jurisdiction) => jurisdiction.id === id);
