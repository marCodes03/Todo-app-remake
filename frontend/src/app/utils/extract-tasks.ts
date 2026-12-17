export interface ExtractedItem {
  /** The task title. */
  text: string;
  /** Normalized text used to remember that this line was already turned into a task. */
  key: string;
}

/** Matches unchecked Markdown task items: "- [ ] x", "* [ ] x", "+ [ ] x", "1. [ ] x", "1) [ ] x" (indent allowed). */
const UNCHECKED = /^[ \t]*(?:[-*+]|\d+[.)])[ \t]+\[ \][ \t]+(.+?)[ \t]*$/gm;

export const normalizeKey = (text: string) => text.trim().replace(/\s+/g, ' ').toLowerCase();

/** Finds the unchecked items in a note, de-duplicated within the note, in document order. */
export function extractUncheckedItems(content: string): ExtractedItem[] {
  const seen = new Set<string>();
  const items: ExtractedItem[] = [];
  for (const match of content.matchAll(UNCHECKED)) {
    const text = match[1]!.trim().slice(0, 255);
    const key = normalizeKey(text);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    items.push({ text, key });
  }
  return items;
}
