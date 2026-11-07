/** Manual portrait heights, as percentages of the stage height, keyed by exact card ID. */
export type NovelPortraitSizes = Record<string, number>;

export function readNovelPortraitSizes(value: unknown): NovelPortraitSizes {
  // A null prototype keeps opaque IDs such as __proto__ and constructor as data.
  const sizes = Object.create(null) as NovelPortraitSizes;
  if (!value || typeof value !== "object" || Array.isArray(value)) return sizes;
  for (const [id, size] of Object.entries(value)) {
    if (!id.trim() || typeof size !== "number" || !Number.isFinite(size) || size < 10 || size > 100) continue;
    sizes[id] = size;
  }
  return sizes;
}
