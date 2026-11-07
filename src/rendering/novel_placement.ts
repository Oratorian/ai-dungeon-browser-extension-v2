import type { NovelPortraitPlacement } from "./novel_layout";

// Small automatic portraits can be below 10% of stage height. Moving
// them must preserve their size until the player explicitly resizes them.
export const NOVEL_PORTRAIT_MIN_SIZE = 0.01;
export type NovelPortraitTransform = { x: number; bottom: number; size: number };
export type NovelPortraitTransforms = Record<string, NovelPortraitTransform>;

const clamp = (value: number, minimum: number, maximum: number) => Math.max(minimum, Math.min(maximum, value));
const validStage = (width: number, height: number) => Number.isFinite(width) && Number.isFinite(height) && width > 0 && height > 0;
function isTransform(value: unknown): value is NovelPortraitTransform {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const item = value as Partial<NovelPortraitTransform>;
  return Object.hasOwn(item, "x") && Object.hasOwn(item, "bottom") && Object.hasOwn(item, "size")
    && typeof item.x === "number" && Number.isFinite(item.x) && item.x >= 0 && item.x <= 1
    && typeof item.bottom === "number" && Number.isFinite(item.bottom) && item.bottom >= 0 && item.bottom <= 1
    && typeof item.size === "number" && Number.isFinite(item.size) && item.size >= NOVEL_PORTRAIT_MIN_SIZE && item.size <= 100;
}

/** Read only own preferences; card IDs remain opaque, including prototype names. */
export function readNovelPortraitTransforms(value: unknown): NovelPortraitTransforms {
  const transforms = Object.create(null) as NovelPortraitTransforms;
  if (!value || typeof value !== "object" || Array.isArray(value)) return transforms;
  for (const [id, transform] of Object.entries(value)) {
    if (!id.trim() || !isTransform(transform)) continue;
    transforms[id] = { x: transform.x, bottom: transform.bottom, size: transform.size };
  }
  return transforms;
}

/** Place one portrait freely. Other actors never change its position or size. */
export function applyNovelPortraitTransform(
  stageWidth: number, stageHeight: number, automatic: NovelPortraitPlacement, transform?: NovelPortraitTransform,
): NovelPortraitPlacement {
  if (!transform || !isTransform(transform) || !validStage(stageWidth, stageHeight)
    || !Number.isFinite(automatic.width) || !Number.isFinite(automatic.height) || automatic.width <= 0 || automatic.height <= 0) {
    return automatic;
  }
  const aspect = automatic.width / automatic.height;
  if (!Number.isFinite(aspect) || aspect <= 0) return automatic;
  const height = Math.min(stageHeight * (transform.size / 100), stageHeight, stageWidth / aspect);
  const width = height * aspect;
  return {
    left: clamp(transform.x * stageWidth - width / 2, 0, Math.max(0, stageWidth - width)),
    bottom: clamp(transform.bottom * stageHeight, 0, Math.max(0, stageHeight - height)),
    width, height,
  };
}

/** Encode pixels after a drag/resize, without rounding to slots or whole percentages.
 * Unmeasured geometry must not create a fabricated saved preference. */
export function novelPortraitTransform(
  stageWidth: number, stageHeight: number, placement: NovelPortraitPlacement,
): NovelPortraitTransform | undefined {
  if (!validStage(stageWidth, stageHeight) || ![placement.left, placement.bottom, placement.width, placement.height].every(Number.isFinite)
    || placement.width <= 0 || placement.height <= 0) return undefined;
  return {
    x: clamp((placement.left + placement.width / 2) / stageWidth, 0, 1),
    bottom: clamp(placement.bottom / stageHeight, 0, 1),
    size: clamp(placement.height / stageHeight * 100, NOVEL_PORTRAIT_MIN_SIZE, 100),
  };
}
