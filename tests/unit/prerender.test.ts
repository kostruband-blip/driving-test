import { expect, it } from "vitest";

import { parsePath } from "~/navigation/paths";
import { prerenderPaths, questionBankPaths } from "../../scripts/prerender-paths";

it("pre-renders every language, country and section exactly once", () => {
  const paths = prerenderPaths();
  expect(new Set(paths).size).toBe(paths.length);
  for (const path of paths) expect(parsePath(path).kind, path).not.toBe("unknown");
  expect(paths).toEqual(
    expect.arrayContaining(["/", "/uk", "/ru/br/b/exam", "/uk/ua/b/learn/topics/pdr-34", "/ru/ua/b/learn/signs/plates", "/uk/ua/b/practice/topics/pdr-33", "/ru/ua/b/practice/topics/law"]),
  );
  // No component library in the published site.
  expect(paths.some((path) => path.includes("ui-kit"))).toBe(false);
});

it("writes a question file only for the categories that have questions", () => {
  expect(questionBankPaths()).toEqual(["/bank/ua-b.json"]);
});
