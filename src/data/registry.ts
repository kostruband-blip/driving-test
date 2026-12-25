import { type Jurisdiction, jurisdictionSchema } from "../domain/jurisdiction/schema.ts";

/** Build-time registry of all jurisdictions, including internal planned content.
 * The browser uses public-registry.ts instead, so planned countries are not shipped. */
const files = import.meta.glob<unknown>("../../content/*/jurisdiction.json", { eager: true, import: "default" });

export const JURISDICTIONS: readonly Jurisdiction[] = Object.values(files)
  .map((data) => jurisdictionSchema.parse(data))
  .sort((a, b) => a.order - b.order);

export const findJurisdiction = (id: string | undefined): Jurisdiction | undefined =>
  JURISDICTIONS.find((j) => j.id === id);
