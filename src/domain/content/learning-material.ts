import { z } from "zod";

import { isoDateSchema, localizedSchema } from "./common.ts";
import { officialRefSchema } from "./schema.ts";

const reviewState = z.enum(["draft", "fact_check_pending", "human_review_pending", "approved", "published", "rejected"]);
const visualReviewState = z.enum(["unreviewed", "source_verified", "expert_approved", "rejected"]);

export const learningClaimSchema = z.object({
  id: z.string().min(1),
  text: localizedSchema,
  refs: z.array(officialRefSchema).min(1),
}).strict();

export const learningVisualSchema = z.object({
  id: z.string().min(1),
  kind: z.enum(["official_sign", "official_marking", "diagram", "photo", "infographic"]),
  src: z.string().min(1),
  alt: localizedSchema,
  /** Separate from text review: a correct explanation cannot approve an image. */
  reviewState: visualReviewState,
  sourceId: z.string().min(1).optional(),
  rightsBasis: z.string().min(1).optional(),
  reviewedBy: z.string().min(1).optional(),
  reviewedAt: isoDateSchema.optional(),
}).strict().superRefine((visual, ctx) => {
  if (["official_sign", "official_marking"].includes(visual.kind) && !visual.sourceId) {
    ctx.addIssue({ code: "custom", path: ["sourceId"], message: "normative graphics require a traceable source" });
  }
  if (visual.reviewState === "expert_approved" && (!visual.reviewedBy || !visual.reviewedAt)) {
    ctx.addIssue({ code: "custom", path: ["reviewedBy"], message: "expert_approved requires named reviewer and date" });
  }
});

export const learningScenarioSchema = z.object({
  id: z.string().min(1),
  prompt: localizedSchema,
  visualId: z.string().optional(),
  options: z.array(localizedSchema).min(2).max(6),
  correctOption: z.number().int().positive(),
  explanation: localizedSchema,
  claimIds: z.array(z.string()).min(1),
}).strict().refine((scenario) => scenario.correctOption <= scenario.options.length, {
  message: "correctOption is not one of the options",
});

export const learningMaterialSchema = z.object({
  id: z.string().regex(/^ua:lesson:[a-z0-9-]+$/),
  jurisdictionId: z.literal("ua"),
  topicId: z.string().regex(/^ua:t:/),
  version: z.number().int().positive(),
  state: reviewState,
  validFrom: isoDateSchema,
  validUntil: isoDateSchema.optional(),
  reviewedAt: isoDateSchema.optional(),
  reviewer: z.string().min(1).optional(),
  sourceSnapshot: z.string().min(1),
  rightsReview: z.object({
    state: z.enum(["unresolved", "approved", "not_applicable"]),
    basis: z.string().min(1).optional(),
    reviewer: z.string().min(1).optional(),
    reviewedAt: isoDateSchema.optional(),
  }).strict(),
  learningObjectives: z.array(localizedSchema).min(1),
  claims: z.array(learningClaimSchema).min(1),
  explanation: localizedSchema,
  visuals: z.array(learningVisualSchema),
  scenarios: z.array(learningScenarioSchema),
  commonMistakes: z.array(localizedSchema),
  selfChecks: z.array(localizedSchema),
}).strict().superRefine((material, ctx) => {
  if (material.validUntil && material.validUntil < material.validFrom) {
    ctx.addIssue({ code: "custom", path: ["validUntil"], message: "validUntil precedes validFrom" });
  }
  if (["approved", "published"].includes(material.state) && (!material.reviewedAt || !material.reviewer)) {
    ctx.addIssue({ code: "custom", path: ["reviewer"], message: "approval requires named human reviewer and date" });
  }
  if (material.state === "published" && (material.rightsReview.state === "unresolved" || !material.rightsReview.basis || !material.rightsReview.reviewer || !material.rightsReview.reviewedAt)) {
    ctx.addIssue({ code: "custom", path: ["rightsReview"], message: "publication requires documented human rights clearance" });
  }
  const claimIds = new Set(material.claims.map((claim) => claim.id));
  const visualIds = new Set(material.visuals.map((visual) => visual.id));
  for (const scenario of material.scenarios) {
    if (scenario.visualId && !visualIds.has(scenario.visualId)) {
      ctx.addIssue({ code: "custom", path: ["scenarios"], message: `unknown visual ${scenario.visualId}` });
    }
    for (const claimId of scenario.claimIds) if (!claimIds.has(claimId)) {
      ctx.addIssue({ code: "custom", path: ["scenarios"], message: `unknown claim ${claimId}` });
    }
  }
  for (const visual of material.visuals) {
    if (["approved", "published"].includes(material.state) && visual.reviewState !== "expert_approved") {
      ctx.addIssue({ code: "custom", path: ["visuals"], message: `${visual.id} must be expert_approved before publication` });
    }
  }
});

export const learningMaterialSetSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  lessons: z.array(learningMaterialSchema),
}).strict().superRefine((set, ctx) => {
  const ids = new Set<string>();
  for (const [index, lesson] of set.lessons.entries()) {
    if (ids.has(lesson.id)) ctx.addIssue({ code: "custom", path: ["lessons", index, "id"], message: "duplicate lesson id" });
    ids.add(lesson.id);
  }
});

export type LearningMaterial = z.infer<typeof learningMaterialSchema>;
