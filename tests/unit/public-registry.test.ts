import { expect, it } from "vitest";

import { JURISDICTIONS } from "@/data/public-registry";

it("ships only the Ukrainian public jurisdiction", () => {
  expect(JURISDICTIONS.map(({ id }) => id)).toEqual(["ua"]);
  expect(JURISDICTIONS.every(({ contentLanguage }) => contentLanguage === "uk")).toBe(true);
});
