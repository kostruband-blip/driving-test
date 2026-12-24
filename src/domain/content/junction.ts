import { z } from "zod";

import { isoDateSchema, localizedSchema } from "./common.ts";

/** Clockwise, so that arithmetic on the index finds the arm on the right, on the left and opposite. */
export const ARMS = ["north", "east", "south", "west"] as const;
export type Arm = (typeof ARMS)[number];

export const VEHICLE_KINDS = ["car", "tram", "siren"] as const;

const vehicleSchema = z.object({
  /** Unique in the scene; letters of the cars on the scheme follow the order of the list. */
  id: z.string().regex(/^[a-z]+$/),
  kind: z.enum(VEHICLE_KINDS),
  from: z.enum(ARMS),
  to: z.enum(ARMS),
  you: z.literal(true).optional(),
  /** Already on the ring of a roundabout. */
  onRing: z.literal(true).optional(),
}).strict();
export type Vehicle = z.infer<typeof vehicleSchema>;

const sceneSchema = z.object({
  id: z.string().regex(/^[a-z-]+$/),
  layout: z.enum(["cross", "roundabout"]),
  arms: z.array(z.enum(ARMS)).min(3).max(4),
  /** The two arms of the main road; without them the roads are equal. */
  main: z.tuple([z.enum(ARMS), z.enum(ARMS)]).optional(),
  /** What stands on the secondary road. */
  secondarySign: z.enum(["yield", "stop"]).optional(),
  /** Traffic lights: the two arms with a green signal, or yellow flashing, when they do not regulate. */
  lights: z.union([z.object({ green: z.tuple([z.enum(ARMS), z.enum(ARMS)]) }).strict(), z.literal("flashing")]).optional(),
  title: localizedSchema,
  /** What the driver sees: signs and signals. */
  intro: localizedSchema,
  vehicles: z.array(vehicleSchema).min(2).max(4),
}).strict();
export type JunctionScene = z.infer<typeof sceneSchema>;

export const junctionSetSchema = z.object({
  schemaVersion: z.literal(1),
  jurisdictionId: z.literal("ua"),
  /** `published`: shown by a decision of the project owner, without a specialist's review. */
  state: z.enum(["draft", "published"]),
  publishedAt: isoDateSchema.optional(),
  scenes: z.array(sceneSchema),
}).strict();
export type JunctionSet = z.infer<typeof junctionSetSchema>;
