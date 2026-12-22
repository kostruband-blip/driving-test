import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import ts from "typescript";
import { describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
// The dictionaries hold the strings; the component library is a development page that is never built.
const EXEMPT = [/^app\/i18n\//, /^app\/routes\/ui-kit\.tsx$/];
/** Attributes whose value a person reads or hears. */
const TEXT_ATTRIBUTES = new Set(["alt", "aria-description", "aria-label", "label", "lead", "note", "placeholder", "title"]);
const LETTER = /\p{L}/u;
const CYRILLIC = /\p{Script=Cyrillic}/u;

const sources = readdirSync(join(ROOT, "app"), { recursive: true, encoding: "utf8" })
  .map((file) => `app/${file.replaceAll("\\", "/")}`)
  .filter((file) => /\.tsx?$/.test(file) && !EXEMPT.some((pattern) => pattern.test(file)));

/** Interface text written directly in a component instead of a dictionary. */
function hardcodedStrings(file: string, code: string): string[] {
  const source = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true);
  const found: string[] = [];
  const report = (node: ts.Node, text: string) => {
    const { line } = source.getLineAndCharacterOfPosition(node.getStart());
    found.push(`${file}:${line + 1} ${text.trim()}`);
  };
  const literalText = (node: ts.Node): string | null => {
    if (ts.isStringLiteralLike(node)) return node.text;
    if (ts.isTemplateExpression(node)) return [node.head.text, ...node.templateSpans.map((s) => s.literal.text)].join(" ");
    return null;
  };

  const visit = (node: ts.Node) => {
    if (ts.isJsxText(node) && LETTER.test(node.text)) report(node, node.text);
    else if (ts.isJsxAttribute(node) && TEXT_ATTRIBUTES.has(node.name.getText()) && node.initializer) {
      const value = ts.isJsxExpression(node.initializer) ? node.initializer.expression : node.initializer;
      const text = value ? literalText(value) : null;
      if (text !== null && LETTER.test(text)) report(node, text);
    } else {
      // Anywhere else, Ukrainian or Russian text can only be interface text.
      const text = literalText(node);
      if (text !== null && CYRILLIC.test(text)) report(node, text);
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}

describe("interface strings", () => {
  it("are found by the check", () => {
    const sample = `export const A = () => <p title="Hint">Text {"Тема"}</p>; const b = \`Ещё \${1}\`;`;
    expect(hardcodedStrings("sample.tsx", sample)).toHaveLength(4);
  });

  it("live in the dictionaries, not in components", () => {
    expect(sources.length).toBeGreaterThan(40);
    expect(sources.flatMap((file) => hardcodedStrings(file, readFileSync(join(ROOT, file), "utf8")))).toEqual([]);
  });
});
