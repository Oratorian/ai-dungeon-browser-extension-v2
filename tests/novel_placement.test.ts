import { describe, expect, it } from "vitest";
import { layoutNovelPortraits, type NovelPortraitPlacement } from "@/rendering/novel_layout";
import {
  applyNovelPortraitTransform, novelPortraitTransform, NOVEL_PORTRAIT_MIN_SIZE, readNovelPortraitTransforms,
  type NovelPortraitTransform,
} from "@/rendering/novel_placement";

const automatic: NovelPortraitPlacement = { left: 300, bottom: 0, width: 300, height: 500 };

describe("saved free portrait placement", () => {
  it.each([null, undefined, false, 30, "placement", [], [{ x: 0.5, bottom: 0, size: 50 }]])("ignores a malformed preference map: %j", value => {
    expect(readNovelPortraitTransforms(value)).toEqual({});
  });

  it("accepts exact IDs and fractional placements without coercing values", () => {
    const placement = { x: 0.37125, bottom: 0.12475, size: 43.625 };
    expect(readNovelPortraitTransforms({ sage: placement, SAGE: placement, " card:custom/1 ": placement,
      smallest: { x: 0, bottom: 1, size: NOVEL_PORTRAIT_MIN_SIZE }, largest: { x: 1, bottom: 0, size: 100 } }))
      .toEqual({ sage: placement, SAGE: placement, " card:custom/1 ": placement,
        smallest: { x: 0, bottom: 1, size: NOVEL_PORTRAIT_MIN_SIZE }, largest: { x: 1, bottom: 0, size: 100 } });
  });

  it("rejects invalid coordinates, sizes and nested values instead of clamping stored data", () => {
    const good = { x: 0.5, bottom: 0.1, size: 50 };
    for (const transform of [null, [], "50", { x: 0.5 }, { ...good, x: -0.01 }, { ...good, x: 1.01 },
      { ...good, bottom: -0.01 }, { ...good, bottom: 1.01 }, { ...good, size: 0 }, { ...good, size: 0.009 },
      { ...good, size: 100.01 }, { ...good, x: "0.5" }, { ...good, bottom: NaN }, { ...good, size: Infinity }]) {
      expect(readNovelPortraitTransforms({ sage: transform })).toEqual({});
    }
    expect(readNovelPortraitTransforms({ "": good, "   ": good })).toEqual({});
  });

  it("ignores inherited IDs/fields and handles prototype names as safe own data", () => {
    const good = { x: 0.4, bottom: 0.2, size: 60 };
    const input = JSON.parse('{"__proto__":{"x":0.4,"bottom":0.2,"size":60},"constructor":{"x":0.4,"bottom":0.2,"size":60}}');
    Object.setPrototypeOf(input, { inherited: good });
    const restored = readNovelPortraitTransforms(input);
    expect(Object.getPrototypeOf(restored)).toBeNull();
    expect(Object.hasOwn(restored, "inherited")).toBe(false);
    expect(Object.hasOwn(restored, "__proto__")).toBe(true);
    expect(restored["__proto__"]).toEqual(good);
    expect(restored.constructor).toEqual(good);
    expect(readNovelPortraitTransforms({ sage: Object.create(good) })).toEqual({});
    expect(readNovelPortraitTransforms({}).constructor).toBeUndefined();
  });

  it("copies frozen stored transforms and round trips their exact fractions", () => {
    const transform = Object.freeze({ x: 0.37125, bottom: 0.12475, size: 43.625 });
    const input = Object.freeze({ sage: transform });
    const restored = readNovelPortraitTransforms(input);
    expect(restored.sage).not.toBe(transform);
    expect(readNovelPortraitTransforms(JSON.parse(JSON.stringify(restored)))).toEqual(input);
  });
});

describe("free portrait geometry", () => {
  it("returns the exact automatic placement when no transform exists", () => {
    const frozen = Object.freeze({ ...automatic });
    expect(applyNovelPortraitTransform(1024, 768, frozen)).toBe(frozen);
    expect(applyNovelPortraitTransform(0, 0, frozen)).toBe(frozen);
  });

  it("keeps precise fractional positions and sizes without snapping", () => {
    const picture = applyNovelPortraitTransform(1024, 768, automatic, { x: 0.37125, bottom: 0.12475, size: 43.625 });
    expect(picture.height).toBeCloseTo(335.04, 8);
    expect(picture.width).toBeCloseTo(201.024, 8);
    expect(picture.left).toBeCloseTo(279.648, 8);
    expect(picture.bottom).toBeCloseTo(95.808, 8);
    const encoded = novelPortraitTransform(1024, 768, picture)!;
    expect(encoded.x).toBeCloseTo(0.37125, 14);
    expect(encoded.bottom).toBeCloseTo(0.12475, 14);
    expect(encoded.size).toBeCloseTo(43.625, 14);
  });

  it("caps a wide portrait at the viewport edges while preserving its aspect", () => {
    const wide = { left: 0, bottom: 0, width: 400, height: 200 };
    expect(applyNovelPortraitTransform(500, 600, wide, { x: 1, bottom: 1, size: 100 }))
      .toEqual({ left: 0, bottom: 350, width: 500, height: 250 });
    const narrow = { ...wide, width: 100 };
    expect(applyNovelPortraitTransform(500, 600, narrow, { x: 0, bottom: 1, size: 100 }))
      .toEqual({ left: 0, bottom: 0, width: 300, height: 600 });
    expect(applyNovelPortraitTransform(500, 600, narrow, { x: 1, bottom: 0, size: 100 }).left).toBe(200);
  });

  it("preserves normalized placement across storage reloads and viewport resizing", () => {
    const original = { left: 300, bottom: 60, width: 200, height: 400 };
    const saved = novelPortraitTransform(1000, 600, original)!;
    const restored = readNovelPortraitTransforms(JSON.parse(JSON.stringify({ sage: saved }))).sage!;
    const resized = applyNovelPortraitTransform(2000, 1200, original, restored);
    expect(resized.left).toBeCloseTo(600);
    expect(resized.bottom).toBeCloseTo(120);
    expect(resized.width).toBeCloseTo(400);
    expect(resized.height).toBeCloseTo(800);
    expect(novelPortraitTransform(2000, 1200, resized)).toEqual(saved);
  });

  it("moves a small automatic portrait without resizing it", () => {
    const small = { left: 430.125, bottom: 200.75, width: 23.5, height: 47 };
    const moved = { ...small, left: small.left + 37.625, bottom: small.bottom - 12.5 };
    const encoded = novelPortraitTransform(1000, 1000, moved)!;
    expect(encoded.size).toBe(4.7);
    const applied = applyNovelPortraitTransform(1000, 1000, small, encoded);
    expect(applied.height).toBeCloseTo(small.height, 10);
    expect(applied.width).toBeCloseTo(small.width, 10);
    expect(applied.left).toBeCloseTo(moved.left, 10);
    expect(applied.bottom).toBeCloseTo(moved.bottom, 10);
  });

  it("keeps a manual actor independent of a single, two-person or larger automatic cast", () => {
    const transform = Object.freeze({ x: 0.35, bottom: 0.1, size: 60 });
    const castRatios = [0.5, 0.75, 0.6, 0.8, 0.55, 0.9, 1.1, 0.7];
    const expected = { left: 300, bottom: 80, width: 240, height: 480 };
    for (const count of [1, 2, 5, 8]) {
      const auto = layoutNovelPortraits(1200, 800, castRatios.slice(0, count));
      expect(applyNovelPortraitTransform(1200, 800, auto[0]!, transform)).toEqual(expected);
    }
  });

  it("encodes off-screen gesture pixels into bounded preferences", () => {
    expect(novelPortraitTransform(1000, 800, { left: -3000, bottom: -500, width: 100, height: 8 }))
      .toEqual({ x: 0, bottom: 0, size: 1 });
    expect(novelPortraitTransform(1000, 800, { left: 3000, bottom: 2000, width: 100, height: 1600 }))
      .toEqual({ x: 1, bottom: 1, size: 100 });
  });

  it("falls back safely for unmeasured stages and invalid automatic aspect ratios", () => {
    const transform: NovelPortraitTransform = { x: 0.5, bottom: 0.2, size: 50 };
    for (const [width, height] of [[0, 800], [1000, 0], [NaN, 800], [1000, Infinity]]) {
      expect(applyNovelPortraitTransform(width!, height!, automatic, transform)).toBe(automatic);
      expect(novelPortraitTransform(width!, height!, automatic)).toBeUndefined();
    }
    for (const placement of [{ ...automatic, width: 0 }, { ...automatic, height: 0 }, { ...automatic, width: Infinity }]) {
      expect(applyNovelPortraitTransform(1000, 800, placement, transform)).toBe(placement);
      expect(novelPortraitTransform(1000, 800, placement)).toBeUndefined();
    }
  });

  it("does not mutate frozen automatic placements or manual transforms", () => {
    const placement = Object.freeze({ ...automatic });
    const transform = Object.freeze({ x: 0.6, bottom: 0.2, size: 50 });
    applyNovelPortraitTransform(1000, 800, placement, transform);
    novelPortraitTransform(1000, 800, placement);
    expect(placement).toEqual(automatic);
    expect(transform).toEqual({ x: 0.6, bottom: 0.2, size: 50 });
  });
});
