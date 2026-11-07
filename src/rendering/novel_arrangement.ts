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
