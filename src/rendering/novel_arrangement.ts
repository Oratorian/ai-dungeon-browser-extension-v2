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

/** Match a horizontal drag to a visible slot, including coincident manual sizes. */
export function novelPortraitDropTarget(centers: readonly number[], originalIndex: number, offset: number): number {
  if (!Number.isInteger(originalIndex) || originalIndex < 0 || originalIndex >= centers.length
    || !Number.isFinite(offset) || Math.abs(offset) < 4) {
    return originalIndex;
  }
  for (let index = 0; index < centers.length; index++) {
    const center = centers[index]!;
    if (!Number.isFinite(center) || (index > 0 && center < centers[index - 1]! - 0.000001)) return originalIndex;
  }
  const draggedCenter = centers[originalIndex]! + offset;
  if (!Number.isFinite(draggedCenter)) return originalIndex;
  const distances = centers.map(center => Math.abs(center - draggedCenter));
  const nearest = distances.reduce((minimum, distance) => Math.min(minimum, distance), Infinity);
  // Compare every tie to the true minimum, rather than accumulating tolerances
  // across neighbors. Rightward drags favor the rightmost matching slot.
  if (offset > 0) {
    for (let index = centers.length - 1; index >= 0; index--) if (distances[index]! <= nearest + 0.01) return index;
  } else {
    for (let index = 0; index < centers.length; index++) if (distances[index]! <= nearest + 0.01) return index;
  }
  return originalIndex;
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
