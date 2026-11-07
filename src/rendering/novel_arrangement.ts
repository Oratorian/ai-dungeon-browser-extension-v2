/** Stored IDs are opaque and case-sensitive; malformed entries never become actors. */
export function readNovelPortraitOrder(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.filter((id): id is string => {
    if (typeof id !== "string" || !id.trim() || seen.has(id)) return false;
    seen.add(id);
    return true;
  });
}

/** Saved preferences order the current cast; newcomers keep their automatic order. */
export function orderedNovelPortraitIds(automatic: readonly string[], preferred: readonly string[]): string[] {
  const visible = readNovelPortraitOrder(automatic);
  const visibleIds = new Set(visible);
  const saved = readNovelPortraitOrder(preferred).filter(id => visibleIds.has(id));
  const savedIds = new Set(saved);
  return [...saved, ...visible.filter(id => !savedIds.has(id))];
}

/** Reorder the visible cast without moving absent actors in the saved arrangement. */
export function moveNovelPortrait(
  order: readonly string[], visible: readonly string[], movedId: string, targetIndex: number,
): string[] {
  const current = orderedNovelPortraitIds(visible, order);
  const from = current.indexOf(movedId);
  if (from < 0 || !Number.isInteger(targetIndex) || targetIndex < 0 || targetIndex >= current.length || from === targetIndex) {
    return [...order];
  }
  const moved = [...current];
  moved.splice(from, 1);
  moved.splice(targetIndex, 0, movedId);

  const saved = readNovelPortraitOrder(order);
  const savedIds = new Set(saved);
  // Reserve entries for newly seen actors before replacing the visible slots.
  const complete = [...saved, ...current.filter(id => !savedIds.has(id))];
  const visibleIds = new Set(current);
  let next = 0;
  return complete.map(id => visibleIds.has(id) ? moved[next++]! : id);
}
