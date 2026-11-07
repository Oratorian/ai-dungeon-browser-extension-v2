import { expect, it } from "vitest";
import { readNovelPortraitSizes } from "@/rendering/novel_sizes";

it.each([null, undefined, false, 40, "50", [], [50, 80]])("ignores a non-object sizes value: %j", value => {
  expect(Object.keys(readNovelPortraitSizes(value))).toEqual([]);
});

it("retains exact IDs and finite stage percentages, including boundaries and fractions", () => {
  expect(readNovelPortraitSizes({ sage: 10, nyx: 100, sera: 65.5, SAGE: 42, "card:custom/1": 70, " custom-id ": 55 }))
    .toEqual({ sage: 10, nyx: 100, sera: 65.5, SAGE: 42, "card:custom/1": 70, " custom-id ": 55 });
});

it("rejects malformed and out-of-range saved sizes instead of coercing or clamping them", () => {
  expect(readNovelPortraitSizes({ sage: "50", nyx: NaN, sera: Infinity, elarion: -Infinity, coral: 9.9,
    faelar: 100.1, vespera: null, dragon: true, object: {}, array: [50], "": 40, "   ": 60 })).toEqual({});
});

it("ignores inherited preferences and never mutates frozen saved data", () => {
  const saved = Object.freeze(Object.assign(Object.create({ inherited: 60 }), { sage: 50, nyx: 75 }));
  const restored = readNovelPortraitSizes(saved);
  expect(restored).toEqual({ sage: 50, nyx: 75 });
  expect(Object.hasOwn(restored, "inherited")).toBe(false);
  expect(saved.sage).toBe(50);
});

it("treats prototype-named IDs as own data without affecting object prototypes", () => {
  const saved = JSON.parse('{"__proto__":55,"constructor":65,"toString":75}');
  const restored = readNovelPortraitSizes(saved);
  expect(Object.getPrototypeOf(restored)).toBeNull();
  expect(Object.hasOwn(restored, "__proto__")).toBe(true);
  expect(restored["__proto__"]).toBe(55);
  expect(restored.constructor).toBe(65);
  expect(restored.toString).toBe(75);
  expect(Object.getPrototypeOf({})).toBe(Object.prototype);
  expect(readNovelPortraitSizes({}).constructor).toBeUndefined();
});

it("round trips manual sizes without changing their values", () => {
  const first = readNovelPortraitSizes(JSON.parse('{"sage":70,"nyx":45.5,"__proto__":60}'));
  expect(readNovelPortraitSizes(JSON.parse(JSON.stringify(first)))).toEqual(first);
  expect(readNovelPortraitSizes({})).toEqual({});
});
