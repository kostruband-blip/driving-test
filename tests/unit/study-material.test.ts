import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { staticContent } from "@/data/static-content";
import { type RoadElement, validateRoadElements } from "@/domain/content/road-element";
import { validateTopicSummaries } from "@/domain/content/topic-summary";
import { signRounds } from "@/domain/learning/sign-quiz";

const UA_B = { jurisdictionId: "ua", categoryCode: "B" };
const read = (file: string) => JSON.parse(readFileSync(new URL(`../../content/ua/${file}`, import.meta.url), "utf8"));

describe("topic summaries", () => {
  it("cover every topic, with five questions wherever the topic has them", async () => {
    const { topics, questions } = await staticContent.getScopeContent(UA_B);
    for (const topic of topics) {
      const summary = await staticContent.getTopicSummary(UA_B, topic.id);
      expect(summary?.questionIds.length, topic.id).toBe(Math.min(5, questions[topic.id]!.count));
    }
  });

  it("rest on verified norms and on questions of their own topic", () => {
    const file = read("topic-summaries.json");
    const [first] = file.summaries;
    const problems = validateTopicSummaries(file, new Map([[first.topicId, new Set(first.questionIds.slice(1))]]), new Map());
    expect(problems).toContain(`${first.topicId}: ${first.questionIds[0]} is not a question of this topic`);
    expect(problems.some((problem) => problem.endsWith("is not a verified norm"))).toBe(true);
  });
});

describe("road signs and markings", () => {
  it("come in the order of their numbers and hide nothing", async () => {
    const elements = await staticContent.getRoadElements("ua");
    expect(elements).toHaveLength(175);
    const codes = elements.filter((element) => element.groupId === "ua:sg:warning").map((element) => element.code);
    expect(codes.indexOf("1.10")).toBeGreaterThan(codes.indexOf("1.9"));
    expect(await staticContent.getRoadElements("br")).toEqual([]);
  });

  it("must show the picture of their question", () => {
    const file = read("road-elements.json");
    file.elements = file.elements.slice(0, 1);
    const { questionId } = file.elements[0].picture;
    expect(validateRoadElements(file, new Set(["ua:sg:warning"]), new Map([[questionId, [{ src: "other.webp", width: 1, height: 1 }]]])))
      .toEqual([`ua:sign:1.1: the picture differs from question ${questionId}`]);
  });

  it("make rounds with one right name among four different ones", async () => {
    const signs = (await staticContent.getRoadElements("ua")).filter((element: RoadElement) => element.id.includes(":sign:"));
    for (const groupId of [null, "ua:sg:service", "ua:sg:warning"]) {
      const rounds = signRounds(signs, groupId);
      expect(rounds).toHaveLength(Math.min(10, signs.filter((sign) => !groupId || sign.groupId === groupId).length));
      expect(new Set(rounds.map((round) => round.sign.id)).size).toBe(rounds.length);
      for (const { sign, options } of rounds) {
        expect(options).toContain(sign);
        expect(new Set(options.map((option) => option.title.uk)).size, sign.id).toBe(4);
      }
    }
  });
});

describe("translations of the questions", () => {
  it("cover the whole bank in Russian and leave out no option", async () => {
    const { translations } = await staticContent.getScopeContent(UA_B);
    expect(translations).toEqual(["ru"]);
    for (const { questions } of await staticContent.getQuestionSets(UA_B)) {
      const translated = await staticContent.getQuestionTranslations(UA_B, "ru", questions.map((question) => question.id));
      for (const { id, text, options } of questions) {
        expect(translated[id]?.options.length, id).toBe(options.length);
        // A distance or a limit is the same in both languages.
        expect(translated[id]!.text.match(/\d+/g), id).toEqual(text.match(/\d+/g));
        expect([translated[id]!.text, ...translated[id]!.options].join(" "), id).not.toMatch(/[іїєґ]/i);
      }
    }
    expect(await staticContent.getQuestionTranslations(UA_B, "uk", ["ua:q:1-1"])).toEqual({});
  });
});
