import { z } from "zod";

import type { KeyValueStore } from "./key-value-store.ts";

export const STORAGE_PREFIX = "gdt/";

const envelopeSchema = z.object({ schema: z.number().int(), updatedAt: z.string(), data: z.unknown() });

export interface ReadResult<T> {
  value: T;
  status: "ok" | "empty" | "corrupted";
}

/**
 * Reads a versioned record. Unreadable data is moved aside (never silently lost)
 * and the fallback is returned. Migrations between versions arrive with stage E.
 */
export function readRecord<T>(
  store: KeyValueStore,
  key: string,
  schema: z.ZodType<T>,
  version: number,
  fallback: () => T,
): ReadResult<T> {
  const raw = store.get(key);
  if (raw === null) return { value: fallback(), status: "empty" };
  try {
    const envelope = envelopeSchema.parse(JSON.parse(raw));
    if (envelope.schema !== version) throw new Error(`unsupported schema ${envelope.schema}`);
    return { value: schema.parse(envelope.data), status: "ok" };
  } catch {
    store.set(`${STORAGE_PREFIX}corrupt/${Date.now()}/${key}`, raw);
    store.remove(key);
    return { value: fallback(), status: "corrupted" };
  }
}

export function writeRecord(store: KeyValueStore, key: string, version: number, data: unknown): void {
  store.set(key, JSON.stringify({ schema: version, updatedAt: new Date().toISOString(), data }));
}
