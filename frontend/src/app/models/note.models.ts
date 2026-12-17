/** A note in the per-user Dexie database. Timestamps are ISO strings; `deletedAt` is a soft-delete tombstone. */
export interface Note {
  id: string;
  title: string;
  content: string;
  createdDate: string;
  updatedAt: string;
  deletedAt: string | null;
  /** Normalized text of "- [ ]" lines already turned into tasks, so extraction never creates duplicates. */
  extractedKeys: string[];
}

export const NOTE_LIMITS = {
  titleMax: 255,
  /** Characters. The server enforces the same limit. */
  contentMax: 200_000,
} as const;
