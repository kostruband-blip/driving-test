import { z } from "zod";

import { isoDateSchema, localizedSchema } from "./common.ts";
import { officialRefSchema } from "./schema.ts";

/** Schemes of road markings that the site draws itself: the bank has no picture of a marking alone. */
export const MARKING_DRAWINGS = [
  "solid", "wide-solid", "double-solid", "yellow-solid", "dashed", "wide-dashed", "double-dashed", "yellow-dashed", "solid-dashed",
  "yellow-box", "stop-line", "triangles", "bike-crossing", "yellow-zigzag", "arrows", "merge", "yield", "stop-word", "stripes", "curb",
] as const;
export type MarkingDrawing = (typeof MARKING_DRAWINGS)[number];

/** One road sign or marking of the reference pages. */
export const roadElementSchema = z.object({
  id: z.string().regex(/^[a-z]{2}:(sign|marking):[\d.]+$/),
  groupId: z.string(),
  code: z.string().regex(/^\d+(\.\d+)+$/),
  title: localizedSchema,
  meaning: localizedSchema,
  officialRef: officialRefSchema,
  /** The picture of a bank question that shows this sign alone. */
  picture: z.object({ questionId: z.string(), src: z.string().min(1), width: z.number().int().positive(), height: z.number().int().positive() }).strict().optional(),
  drawing: z.enum(MARKING_DRAWINGS).optional(),
}).strict();
export type RoadElement = z.infer<typeof roadElementSchema>;

export const roadElementSetSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  /** `published`: shown by a decision of the project owner, without a specialist's review. */
  state: z.enum(["draft", "published"]),
  publishedAt: isoDateSchema.optional(),
  elements: z.array(roadElementSchema),
}).strict();

export function validateRoadElements(
  value: unknown,
  groupIds: ReadonlySet<string>,
  images: ReadonlyMap<string, readonly { src: string; width: number; height: number }[]>,
): string[] {
  const parsed = roadElementSetSchema.safeParse(value);
  if (!parsed.success) return parsed.error.issues.map((issue) => `road elements.${issue.path.join(".")}: ${issue.message}`);
  const problems: string[] = [];
  const ids = new Set<string>();
  const pictures = new Set<string>();
  for (const { id, groupId, picture } of parsed.data.elements) {
    if (ids.has(id)) problems.push(`road elements: duplicate ${id}`);
    ids.add(id);
    if (!groupIds.has(groupId)) problems.push(`${id}: unknown group ${groupId}`);
    if (!picture) continue;
    if (pictures.has(picture.questionId)) problems.push(`${id}: ${picture.questionId} already illustrates another element`);
    pictures.add(picture.questionId);
    const image = images.get(picture.questionId)?.[0];
    if (image?.src !== picture.src || image.width !== picture.width || image.height !== picture.height) {
      problems.push(`${id}: the picture differs from question ${picture.questionId}`);
    }
  }
  return problems;
}
