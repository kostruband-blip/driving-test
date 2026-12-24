import { existsSync, readFileSync, readdirSync } from "node:fs";

import { Waypoints } from "lucide-react";
import { describe, expect, it } from "vitest";

import { findJurisdiction, JURISDICTIONS } from "@/data/registry";
import { loadBundles, staticContent } from "@/data/static-content";
import { slugOf } from "@/domain/content/common";
import { questionSchema } from "@/domain/content/schema";
import { validateBundle } from "@/domain/content/validate";
import { examProfileSchema } from "@/domain/exam/profile";
import { directionIcon } from "~/navigation/directions";

const UA_B = { jurisdictionId: "ua", categoryCode: "B" };

describe("repository content", () => {
  it("loads and validates every jurisdiction", () => {
    expect(JURISDICTIONS.map((j) => j.id)).toEqual(["ua", "br"]);
    expect(() => loadBundles()).not.toThrow();
  });

  it("has all 34 chapters of the Ukrainian rules with links to the official text", async () => {
    const { topics, signGroups, markingGroups } = await staticContent.getScopeContent(UA_B);
    const chapters = topics.filter((t) => t.kind === "rules_chapter");
    expect(chapters.map((t) => t.number)).toEqual(Array.from({ length: 34 }, (_, i) => i + 1));
    for (const chapter of chapters) expect(chapter.officialRef?.url).toContain("zakon.rada.gov.ua/laws/show/1306-2001");
    expect(signGroups).toHaveLength(7);
    expect(markingGroups).toHaveLength(2);
    expect(new Set(topics.map((t) => slugOf(t.id))).size).toBe(topics.length);
  });

  it("draws its own icon for every direction", async () => {
    const { directions } = await staticContent.getScopeContent(UA_B);
    expect(directions).toHaveLength(12);
    for (const direction of directions) expect(directionIcon(direction), direction.id).not.toBe(Waypoints);
  });

  it("holds every category B question of the official bank, each with its pictures", async () => {
    const manifest = JSON.parse(readFileSync("tools/ua-bank/manifest.json", "utf8")) as {
      questions: number;
      sections: Record<string, number>;
    };
    const { questions, topics } = await staticContent.getScopeContent(UA_B);
    const all = [];
    for (const topic of topics) {
      const set = await staticContent.getQuestions(UA_B, topic.id);
      expect(set?.questions.length ?? 0, topic.id).toBe(questions[topic.id]?.count ?? 0);
      all.push(...(set?.questions ?? []));
    }
    expect(all).toHaveLength(manifest.questions);
    const perSection: Record<string, number[]> = {};
    for (const question of all) (perSection[question.section] ??= []).push(question.number);
    // Numbered 1..n inside every section: nothing lost, nothing twice.
    for (const [section, count] of Object.entries(manifest.sections)) {
      expect(perSection[section]?.sort((a, b) => a - b), section).toEqual(Array.from({ length: count }, (_, i) => i + 1));
    }
    const pictures = new Set(all.flatMap((question) => question.images.map((image) => image.src)));
    expect([...pictures].filter((src) => !existsSync(`public/${src}`))).toEqual([]);
    // Every question has an explanation, and no draft reaches a learner.
    const ids = all.map((question) => question.id);
    const explanations = Object.values(await staticContent.getQuestionExplanations(UA_B, ids));
    expect(explanations).toHaveLength(ids.length);
    // The learner takes the Ukrainian exam: only Ukrainian sources.
    const cited = [...explanations, ...Object.values(await staticContent.getQuestionNotes(UA_B, ids))].flatMap((item) => item.references);
    expect([...new Set(cited.map((ref) => new URL(ref.url).hostname))].filter((host) => !/\.ua$/.test(host))).toEqual([]);
    expect(explanations.filter((item) => item.state !== "approved" && item.state !== "published")).toEqual([]);
    expect(Object.values(await staticContent.getQuestionNotes(UA_B, ids)).filter((item) => item.state !== "approved" && item.state !== "published")).toEqual([]);
    expect(readdirSync("public/media/ua/q")).toHaveLength(pictures.size);
  });

  it("never gives Brazil content that belongs to Ukraine", async () => {
    const brazil = await staticContent.getScopeContent({ jurisdictionId: "br", categoryCode: "B" });
    expect(brazil.topics).toEqual([]);
    expect(brazil.questions).toEqual({});
    expect(brazil.signGroups).toEqual([]);
    expect(brazil.examProfile).toBeNull();
    expect(brazil.sources.every((s) => s.jurisdictionId === "br")).toBe(true);
  });

  it("keeps the official exam parameters of category B", async () => {
    const { examProfile } = await staticContent.getScopeContent(UA_B);
    expect(examProfile).toMatchObject({
      questionCount: 20,
      timeLimitSec: 1200,
      pass: { kind: "maxMistakes", max: 2 },
      status: "human_review_pending",
    });
  });
});

describe("content validation", () => {
  const ua = findJurisdiction("ua")!;
  const bundle = () => structuredClone(loadBundles().find((b) => b.jurisdictionId === "ua")!);

  it("accepts the real bundle", () => {
    expect(validateBundle(ua, bundle())).toEqual([]);
  });

  it("reports broken references and foreign ids", () => {
    const broken = bundle();
    broken.directions[0]!.topicIds.push("ua:t:missing");
    broken.topics[0]!.officialRef!.sourceId = "br:src:ctb";
    broken.topics[1]!.categoryIds = ["ua:Z"];
    broken.groups.push({ ...broken.groups[0]!, id: "br:sg:copy" });
    const problems = validateBundle(ua, broken).join("\n");
    expect(problems).toContain("unknown topic ua:t:missing");
    expect(problems).toContain("unknown source br:src:ctb");
    expect(problems).toContain("unknown category ua:Z");
    expect(problems).toContain('br:sg:copy: id must start with "ua:"');
  });

  it("reports questions of a missing topic and repeated questions", () => {
    const broken = bundle();
    const [first, second] = broken.questionSets;
    first!.topicId = "ua:t:missing";
    second!.questions.push(second!.questions[0]!);
    second!.sourceId = "ua:src:missing";
    const problems = validateBundle(ua, broken).join("\n");
    expect(problems).toContain("questions of ua:t:missing: no such topic");
    expect(problems).toContain(`${second!.questions[0]!.id}: duplicate id`);
    expect(problems).toContain("unknown source ua:src:missing");
  });

  it("rejects an answer that is not one of the options", () => {
    const question = bundle().questionSets[0]!.questions[0]!;
    expect(questionSchema.safeParse(question).success).toBe(true);
    expect(questionSchema.safeParse({ ...question, answer: question.options.length + 1 }).success).toBe(false);
  });

  it("rejects an exam composition that does not add up", () => {
    const profile = bundle().examProfiles[0]!;
    profile.composition!.groups[0]!.count = 9;
    expect(examProfileSchema.safeParse(profile).success).toBe(false);
  });
});
