import { z } from "zod";

import { topicIdSchema } from "../domain/content/common.ts";
import { examRunSchema } from "../domain/exam/run.ts";
import { cardDeckSchema } from "../domain/learning/cards.ts";
import { trainingSessionSchema } from "../domain/learning/training.ts";
import { activitySchema } from "../domain/progress/activity.ts";
import { dayHistorySchema } from "../domain/progress/days.ts";
import { favoritesSchema } from "../domain/progress/favorites.ts";
import { questionProgressSchema } from "../domain/progress/questions.ts";
import { topicRunsSchema } from "../domain/progress/topic-runs.ts";
import { preferencesSchema } from "../domain/user/preferences.ts";
import { STORAGE_PREFIX, StorageWriteError } from "./envelope.ts";
import type { KeyValueStore } from "./key-value-store.ts";

/**
 * One JSON file with everything the learner did. A running exam is left out: its
 * timer belongs to the device it was started on.
 */
const FORMAT = "global-driving-test-backup";
const VERSION = 1;
const PREFIX = `${STORAGE_PREFIX}v1/`;

const SCHEMAS: Readonly<Record<string, z.ZodType>> = {
  activity: activitySchema,
  "question-progress": questionProgressSchema,
  "exam-history": z.array(examRunSchema).max(20),
  favorites: favoritesSchema,
  training: trainingSessionSchema.nullable(),
  "card-sitting": trainingSessionSchema.nullable(),
  cards: cardDeckSchema,
  "topic-runs": topicRunsSchema,
  days: dayHistorySchema,
};

const recordSchema = z.object({ schema: z.literal(1), updatedAt: z.string(), data: z.unknown() }).strict();
const backupSchema = z.object({
  format: z.literal(FORMAT),
  version: z.literal(VERSION),
  exportedAt: z.iso.datetime(),
  records: z.record(z.string(), recordSchema),
}).strict();
export type Backup = z.infer<typeof backupSchema>;

/** "gdt/v1/cards/ua-B" -> its schema and jurisdiction; null for anything a backup must not touch. */
function describeKey(key: string): { schema: z.ZodType; jurisdictionId: string | null } | null {
  if (key === `${PREFIX}preferences`) return { schema: preferencesSchema, jurisdictionId: null };
  const match = /^([a-z-]+)\/([a-z]{2}(?:-[a-z0-9]{1,3})?)-[A-Z][A-Z0-9]{0,3}$/.exec(key.startsWith(PREFIX) ? key.slice(PREFIX.length) : "");
  const schema = match ? SCHEMAS[match[1]!] : undefined;
  return schema ? { schema, jurisdictionId: match![2]! } : null;
}

/** Content ids found anywhere in a record: "ua:t:pdr-16", "ua:q:16.1-3". */
function* contentIds(value: unknown): Generator<string> {
  if (typeof value === "string") {
    if (/^[a-z]{2}(-[a-z0-9]{1,3})?:[tq]:/.test(value) || topicIdSchema.safeParse(value).success) yield value;
  } else if (Array.isArray(value)) {
    for (const item of value) yield* contentIds(item);
  } else if (value !== null && typeof value === "object") {
    for (const [key, item] of Object.entries(value)) {
      yield* contentIds(key);
      yield* contentIds(item);
    }
  }
}

export function createBackup(store: KeyValueStore, at: Date): Backup {
  const records: Backup["records"] = {};
  for (const key of store.keys().sort()) {
    const known = describeKey(key);
    if (!known) continue;
    try {
      const record = recordSchema.parse(JSON.parse(store.get(key)!));
      known.schema.parse(record.data);
      records[key] = record;
    } catch {
      // An unreadable record would make the whole file unusable later.
    }
  }
  return { format: FORMAT, version: VERSION, exportedAt: at.toISOString(), records };
}

export type ParsedBackup = { ok: true; backup: Backup } | { ok: false; reason: "notBackup" | "damaged" };

/** Checks every record before anything is written; one bad record rejects the file. */
export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, reason: "notBackup" };
  }
  if ((raw as { format?: unknown } | null)?.format !== FORMAT) return { ok: false, reason: "notBackup" };
  const parsed = backupSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, reason: "damaged" };
  for (const [key, record] of Object.entries(parsed.data.records)) {
    const known = describeKey(key);
    if (!known || !known.schema.safeParse(record.data).success) return { ok: false, reason: "damaged" };
    // Progress of one country must not carry questions of another.
    if (known.jurisdictionId !== null) {
      for (const id of contentIds(record.data)) if (!id.startsWith(`${known.jurisdictionId}:`)) return { ok: false, reason: "damaged" };
    }
  }
  return { ok: true, backup: parsed.data };
}

/** Replaces the saved records; if the browser refuses any of them, the previous state comes back. */
export function restoreBackup(store: KeyValueStore, backup: Backup): void {
  const before = new Map(store.keys().filter((key) => describeKey(key)).map((key) => [key, store.get(key)!]));
  try {
    for (const key of before.keys()) store.remove(key);
    for (const [key, record] of Object.entries(backup.records)) {
      const raw = JSON.stringify(record);
      store.set(key, raw);
      if (store.get(key) !== raw) throw new StorageWriteError(`not saved: ${key}`);
    }
  } catch (error) {
    for (const key of Object.keys(backup.records)) store.remove(key);
    for (const [key, raw] of before) store.set(key, raw);
    throw error;
  }
}
