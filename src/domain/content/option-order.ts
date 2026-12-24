import { shuffle } from "../random.ts";
import { hasLinkedOptions } from "./linked-options.ts";
import type { Question } from "./schema.ts";

/** 1-based numbers of the printed options in the order to show them. */
export type OptionOrder = readonly number[];

/** The options in random order, as at the exam; those that refer to each other stay as printed. */
export function optionOrder(question: Pick<Question, "options">, random: () => number): number[] {
  const printed = question.options.map((_, index) => index + 1);
  return hasLinkedOptions(question) ? printed : shuffle(printed, random);
}

/** The number the learner sees next to a printed option. */
export const shownNumber = (option: number, order?: OptionOrder): number => (order ? order.indexOf(option) + 1 : option);

/**
 * "варіант 2", "варіанти 1 і 3", "варіантах 1–3", "Відповідь 3", "вариантами 2 и 3", "ответы 1 и 2".
 * Units follow no such number, and "Ответить 50" is another word.
 */
const LIST = String.raw`[1-5](?:(?:, | і | й | та | або | чи | и | или |–|-)[1-5])*(?!\d|\.\d)`;
export const OPTION_MENTION = new RegExp(String.raw`(?<!\p{L})((?:варіант\p{L}*|вариант\p{L}*|відповід(?:ь|і)|ответы?)\s)(${LIST})`, "giu");

/** Explanations name the options by their printed numbers; the learner sees other ones when the options are shuffled. */
export function renumberOptions(text: string, order?: OptionOrder): string {
  if (!order || order.every((option, index) => option === index + 1)) return text;
  return text.replace(OPTION_MENTION, (whole, word: string, list: string) => {
    const range = /^([1-5])[–-]([1-5])$/.exec(list);
    const named = range
      ? Array.from({ length: Number(range[2]) - Number(range[1]) + 1 }, (_, index) => Number(range[1]) + index)
      : [...list.matchAll(/[1-5]/g)].map(([digit]) => Number(digit));
    if (named.some((option) => !order.includes(option))) return whole;
    const shown = named.map((option) => shownNumber(option, order)).sort((a, b) => a - b);
    if (range) return word + shown.join(", ");
    let next = 0;
    return word + list.replace(/[1-5]/g, () => String(shown[next++]));
  });
}
