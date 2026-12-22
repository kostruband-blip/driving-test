import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, posix } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");

const filesIn = (dir: string) =>
  readdirSync(join(ROOT, dir), { recursive: true, encoding: "utf8" })
    .map((file) => posix.join(dir, file.replaceAll("\\", "/")))
    .filter((file) => file.endsWith(".ts"));

/** What each file imports, with relative and aliased paths written from the repository root. */
function importsOf(file: string): string[] {
  const { importedFiles } = ts.preProcessFile(readFileSync(join(ROOT, file), "utf8"));
  return importedFiles.map(({ fileName }) => {
    if (fileName.startsWith(".")) return posix.join(dirname(file), fileName);
    return fileName.replace(/^@\//, "src/").replace(/^~\//, "app/");
  });
}

const offenders = (dir: string, allowed: (target: string) => boolean) =>
  filesIn(dir).flatMap((file) =>
    importsOf(file)
      .filter((target) => !allowed(target))
      .map((target) => `${file} -> ${target}`),
  );

describe("layers", () => {
  it("keeps the domain free of the interface, storage and frameworks", () => {
    expect(filesIn("src/domain").length).toBeGreaterThan(5);
    expect(offenders("src/domain", (target) => target === "zod" || target.startsWith("src/domain/"))).toEqual([]);
  });

  it("keeps the data layer free of the interface", () => {
    expect(offenders("src/data", (target) => target === "zod" || target.startsWith("src/"))).toEqual([]);
  });
});
