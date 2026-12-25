import { expect, it } from "vitest";

import { parsePath } from "~/navigation/paths";
import { prerenderPaths, questionBankPaths } from "../../scripts/prerender-paths";

it("pre-renders every language and section of the public Ukraine/B scope exactly once", () => {
  const paths = prerenderPaths();
  expect(new Set(paths).size).toBe(paths.length);
  for (const path of paths) expect(parsePath(path).kind, path).not.toBe("unknown");
  expect(paths).toEqual(
    expect.arrayContaining(["/", "/uk", "/ru/ua/b/exam", "/uk/ua/b/learn/topics/pdr-34", "/ru/ua/b/learn/signs/plates", "/uk/ua/b/practice/topics/pdr-33", "/ru/ua/b/practice/topics/law"]),
  );
  expect(paths.some((path) => path.includes("/br/"))).toBe(false);
  // No component library in the published site.
  expect(paths.some((path) => path.includes("ui-kit"))).toBe(false);
});

it("writes a question file only for the categories that have questions", () => {
  const paths = questionBankPaths();
  expect(paths.filter((path) => /^\/bank\/[a-z-]+\.json$/.test(path))).toEqual(["/bank/ua-b.json"]);
  // Explanations are apart from the questions, one file per topic.
  expect(paths.filter((path) => /^\/bank\/ua-b\.[a-z0-9-]+\.json$/.test(path))).toHaveLength(41);
  expect(paths).toContain("/bank/ua-b.pdr-16.json");
});
