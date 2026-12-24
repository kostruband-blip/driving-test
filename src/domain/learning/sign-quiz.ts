import type { RoadElement } from "../content/road-element.ts";
import { shuffle } from "../exam/run.ts";

export interface SignRound {
  sign: RoadElement;
  /** Four signs, the shown one among them. */
  options: RoadElement[];
}

export const SIGN_ROUNDS = 10;
const OPTIONS = 4;

/** Rounds of "what is this sign": the wrong names come from the same group first, so that the shape gives nothing away. */
export function signRounds(signs: readonly RoadElement[], groupId: string | null, random: () => number = Math.random): SignRound[] {
  const pictured = signs.filter((sign) => sign.picture);
  return shuffle(pictured.filter((sign) => groupId === null || sign.groupId === groupId), random)
    .slice(0, SIGN_ROUNDS)
    .map((sign) => {
      const others = pictured.filter((other) => other.id !== sign.id && other.title.uk !== sign.title.uk);
      const near = shuffle(others.filter((other) => other.groupId === sign.groupId), random);
      const far = shuffle(others.filter((other) => other.groupId !== sign.groupId), random);
      return { sign, options: shuffle([sign, ...[...near, ...far].slice(0, OPTIONS - 1)], random) };
    });
}
