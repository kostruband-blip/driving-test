/** Letters of one sound group and typographic apostrophes are written in more than one way. */
export const normalize = (text: string): string =>
  text.toLowerCase().replace(/[’ʼ'`´]/g, "").replace(/ё/g, "е").replace(/ґ/g, "г");

/** Words and numbers; "3.34" and "16.2-18" stay whole. */
export const wordsOf = (text: string): string[] => normalize(text).match(/\p{L}+|\d+(?:[.-]\d+)*/gu) ?? [];

export interface Entry<T> {
  value: T;
  /** Words of the name, then of everything else. */
  title: readonly string[];
  body: readonly string[];
}

export const toEntry = <T>(value: T, title: string, body = ""): Entry<T> => ({ value, title: wordsOf(title), body: wordsOf(body) });

const EXACT = 3;
const START = 2;
const STEM = 1;

/** Endings change with the case, so a longer word may also match without its last letters. */
function score(words: readonly string[], term: string): number {
  const isNumber = /^\d/.test(term);
  const stem = !isNumber && term.length >= 5 ? term.slice(0, Math.max(4, term.length - 2)) : null;
  let best = 0;
  for (const word of words) {
    if (word === term) return EXACT;
    if (isNumber ? word.startsWith(`${term}.`) || word.startsWith(`${term}-`) : word.startsWith(term)) best = Math.max(best, START);
    else if (stem && word.startsWith(stem)) best = Math.max(best, STEM);
  }
  return best;
}

/** Entries that hold every word of the query, the best first; a word in the name weighs more. */
export function search<T>(entries: readonly Entry<T>[], query: string): T[] {
  const terms = wordsOf(query);
  if (terms.length === 0 || terms.join("").length < 2) return [];
  const found: { value: T; score: number; index: number }[] = [];
  for (const [index, entry] of entries.entries()) {
    let sum = 0;
    for (const term of terms) {
      const best = Math.max(score(entry.title, term) * 4, score(entry.body, term));
      if (best === 0) {
        sum = 0;
        break;
      }
      sum += best;
    }
    if (sum > 0) found.push({ value: entry.value, score: sum, index });
  }
  return found.sort((a, b) => b.score - a.score || a.index - b.index).map((item) => item.value);
}
