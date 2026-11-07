export type NovelPortraitPlacement = { left: number; bottom: number; width: number; height: number };

/** Fit the visible cast in CSS pixels. Optional sizes override individual heights
 * as percentages of the stage, keeping aspect ratios and a shared baseline. */
export function layoutNovelPortraits(
  width: number, height: number, ratios: readonly (number | undefined)[], sizes?: readonly (number | undefined)[],
): NovelPortraitPlacement[] {
  const count = ratios.length;
  if (!count) return [];
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return ratios.map(() => ({ left: 0, bottom: 0, width: 0, height: 0 }));
  }
  // Leave room for the portrait outline/shadow at the sides of the stage.
  const inset = Math.min(12, width * 0.02);
  const available = width - inset * 2;
  const overlapLimit = count > 2 ? 0.06 : 0;
  const aspects = ratios.map(value => value !== undefined && Number.isFinite(value) && value > 0 ? value : 0.65);
  const totalAspect = aspects.reduce((sum, ratio) => sum + ratio, 0);
  const adjacentAspect = aspects.slice(1).reduce((sum, ratio, index) => sum + Math.min(ratio, aspects[index]!), 0);
  const pictureHeight = Math.min(height, available / (totalAspect - adjacentAspect * overlapLimit));
  // Width-limited portraits can become much shorter than the viewport. Keep
  // their heads in the scene instead of sinking the whole group behind the
  // reading bar. This depends only on the cast and viewport, never text height.
  const bottom = Math.max(0, height / 2 - pictureHeight);
  const pictures = aspects.map(ratio => ({ width: pictureHeight * ratio, height: pictureHeight }));
  const free = available - totalAspect * pictureHeight;
  const gap = Math.max(0, free) / (count + 1);
  const overlap = free < 0 && adjacentAspect > 0 ? -free / (adjacentAspect * pictureHeight) : 0;
  let left = inset + gap;
  const automatic = pictures.map((picture, index) => {
    const placement = { left, bottom, ...picture };
    const next = pictures[index + 1];
    left += picture.width + gap - (next ? Math.min(picture.width, next.width) * overlap : 0);
    return placement;
  });
  const manual = aspects.map((_, index) => {
    const size = sizes?.[index];
    return typeof size === "number" && Number.isFinite(size) && size >= 10 && size <= 100 ? size : undefined;
  });
  if (manual.every(size => size === undefined)) return automatic;

  const resized = pictures.map((picture, index) => {
    const size = manual[index];
    if (size === undefined) return picture;
    const ratio = aspects[index]!;
    const portraitHeight = Math.min(height * size / 100, height, available / ratio);
    return { width: portraitHeight * ratio, height: portraitHeight };
  });
  const tallest = resized.reduce((maximum, picture) => Math.max(maximum, picture.height), 0);
  const sharedBottom = Math.max(0, height / 2 - tallest);

  // Every legal center interval contains the stage midpoint. Propagating its
  // bounds prevents a wide override from crossing a neighboring actor's center.
  const lower = resized.map(picture => inset + picture.width / 2);
  const upper = resized.map(picture => width - inset - picture.width / 2);
  for (let index = 1; index < count; index++) lower[index] = Math.max(lower[index]!, lower[index - 1]!);
  for (let index = count - 2; index >= 0; index--) upper[index] = Math.min(upper[index]!, upper[index + 1]!);
  return resized.map((picture, index) => {
    const original = automatic[index]!;
    const center = Math.min(upper[index]!, Math.max(lower[index]!, original.left + original.width / 2));
    return { left: center - picture.width / 2, bottom: sharedBottom, ...picture };
  });
}
