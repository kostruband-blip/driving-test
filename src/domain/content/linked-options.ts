import type { Question } from "./schema.ts";

/**
 * Some options of the official bank only make sense in their printed order: they name
 * other options by number ("Відповіді 1 і 2") or by place ("Усе перелічене вище").
 * Shuffling them makes the answer key point at the wrong text.
 *
 * The rule is derived from the wording, so newly imported questions are covered without
 * a manual flag. It errs on the safe side: a false match only keeps the printed order.
 * The patterns are Ukrainian; a bank in another language needs its own.
 * (No \b or \w here: in JavaScript they do not know Cyrillic letters.)
 */
const NUMBERS = String.raw`[1-5](?!\d|\.\d|%)`;
/** "answer(s)" or "variant(s)", but not "відповідно" or "відповідальність". */
const OPTION = String.raw`(?:відповід(?:ь|і|ей|ям|ях|ями)|варіант\p{L}*)(?!\p{L})`;
const LISTED = String.raw`(?:перелічен|перерахован|наведен|зазначен|вказан|указан)`;

const LINKED: readonly RegExp[] = [
  // "Відповіді 1 і 2", "Варіант 1 та 2", "дії 2 та 3", "зазначені в пунктах 1, 2"
  new RegExp(String.raw`${OPTION},?\s(?:[^.;]*?\s)?${NUMBERS}`, "iu"),
  new RegExp(String.raw`(?:пункт(?:ах|ів|у|и)|ді[їя])\s${NUMBERS}\s*(?:,|і|та|або|чи|й|\.|$)`, "iu"),
  // "зазначені у 1 та 2 відповідях", "або 1, або 2 варіант"
  new RegExp(String.raw`(?<![\d.])${NUMBERS}\s${OPTION}`, "iu"),
  // The whole option is a pair of numbers: "1 і 4."
  new RegExp(String.raw`^${NUMBERS}(?:\s*(?:,|і|та|або)\s*${NUMBERS})+\.?$`, "iu"),
  // "Усі відповіді правильні", "Правильні обидва варіанти", "Виконати обидві дії"
  /(?:^|\s)(?:усі|всі|обидва|обидві|жодн\p{L}+)\s(?:відповід|варіант|тверджен|дії)/iu,
  // "вищеперераховане", "перелічене вище", "вище перелічені"
  /вище(?:перелічен|перерахован|наведен|вказан|зазначен|згадан|назван)/iu,
  new RegExp(String.raw`${LISTED}\p{L}*\s(?:\p{L}+\s)?вище|вище\s${LISTED}`, "iu"),
  // "У всіх перерахованих випадках", "Усе перелічене", "жодна з перерахованих дій"
  new RegExp(String.raw`(?:^|\s)(?:усе|все|усі|всі|усім|всім|усіх|всіх|всіма|усіма|будь-як\p{L}+|жодн\p{L}+|одним|ніхто)\s?,?\s(?:(?:з|із)\s)?${LISTED}`, "iu"),
];

/** True when the options must stay in their printed order. */
export function hasLinkedOptions(question: Pick<Question, "options">): boolean {
  return question.options.some((option) => LINKED.some((pattern) => pattern.test(option)));
}
