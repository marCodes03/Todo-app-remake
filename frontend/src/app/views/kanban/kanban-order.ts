/**
 * The board shows a filtered, possibly capped view of each column, but `TaskService.move` positions a card
 * within the *full* column. These helpers translate between the two so reordering stays right while a
 * search or priority filter is active.
 */

/**
 * Index in the full column (with the moved card removed) at which to insert, given the index the user chose
 * in the visible list (also with the moved card removed).
 */
export function fullInsertIndex(
  fullIds: string[],
  visibleIds: string[],
  movedId: string,
  visibleTargetIndex: number,
): number {
  const full = fullIds.filter((id) => id !== movedId);
  const visible = visibleIds.filter((id) => id !== movedId);
  if (!visible.length) return 0;

  const anchor = visible[visibleTargetIndex];
  if (anchor !== undefined) return Math.max(0, full.indexOf(anchor));
  const last = visible[visible.length - 1] as string;
  return full.indexOf(last) + 1;
}

/** Visible-list target index for a one-step "move up" (-1) or "move down" (+1). Null when already at the edge. */
export function stepTargetIndex(visibleIds: string[], id: string, direction: -1 | 1): number | null {
  const index = visibleIds.indexOf(id);
  if (index === -1) return null;
  const target = index + direction;
  return target < 0 || target >= visibleIds.length ? null : target;
}
