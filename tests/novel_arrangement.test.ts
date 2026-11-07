import { describe, expect, it } from "vitest";
import { moveNovelPortrait, novelPortraitDropTarget, orderedNovelPortraitIds, readNovelPortraitOrder } from "@/rendering/novel_arrangement";

const cast = ["sage", "nyx", "sera", "elarion", "coral", "faelar"];

describe("saved VN portrait arrangements", () => {
  it.each([null, undefined, false, 17, "sage,nyx", { order: ["sage"] }])("ignores a non-array stored value: %j", value => {
    expect(readNovelPortraitOrder(value)).toEqual([]);
  });

  it("keeps valid exact IDs once without coercing malformed entries", () => {
    expect(readNovelPortraitOrder(["sage", "", null, "nyx", "sage", "  ", 7, {}, "NYX", "card:custom/1"]))
      .toEqual(["sage", "nyx", "NYX", "card:custom/1"]);
  });

  it("uses automatic order after resetting the saved arrangement", () => {
    expect(orderedNovelPortraitIds(cast, [])).toEqual(cast);
    expect(orderedNovelPortraitIds([], cast)).toEqual([]);
  });

  it("shows only present actors and appends newcomers in their automatic relative order", () => {
    const saved = ["absent", "faelar", "sage", "removed-card", "nyx"];
    expect(orderedNovelPortraitIds(cast, saved)).toEqual(["faelar", "sage", "nyx", "sera", "elarion", "coral"]);
    expect(saved).toEqual(["absent", "faelar", "sage", "removed-card", "nyx"]);
  });

  it("does not duplicate portraits when saved or automatic input repeats an ID", () => {
    expect(orderedNovelPortraitIds(["sage", "nyx", "sage", "sera"], ["nyx", "nyx", "absent"]))
      .toEqual(["nyx", "sage", "sera"]);
  });

  it("moves the sixth portrait to the left and the first portrait to the right", () => {
    expect(moveNovelPortrait([], cast, "faelar", 0)).toEqual(["faelar", "sage", "nyx", "sera", "elarion", "coral"]);
    expect(moveNovelPortrait(cast, cast, "sage", 5)).toEqual(["nyx", "sera", "elarion", "coral", "faelar", "sage"]);
  });

  it("interprets the target against displayed preferences rather than automatic positions", () => {
    const saved = ["nyx", "sage"];
    expect(moveNovelPortrait(saved, ["sage", "nyx", "sera"], "sera", 1)).toEqual(["nyx", "sera", "sage"]);
  });

  it("keeps absent actors at their saved indices while adding and moving new visible actors", () => {
    const saved = ["sage", "absent-left", "nyx", "absent-right", "sera"];
    const updated = moveNovelPortrait(saved, cast, "faelar", 0);
    expect(updated).toEqual(["faelar", "absent-left", "sage", "absent-right", "nyx", "sera", "elarion", "coral"]);
    expect(updated[1]).toBe(saved[1]);
    expect(updated[3]).toBe(saved[3]);
    expect(orderedNovelPortraitIds(cast, updated)).toEqual(["faelar", "sage", "nyx", "sera", "elarion", "coral"]);
  });

  it("restores returning actors in their saved places after arranging a smaller scene", () => {
    const saved = ["sage", "elarion", "nyx", "sera", "coral"];
    const rearranged = moveNovelPortrait(saved, ["sage", "nyx", "sera"], "sera", 0);
    expect(rearranged).toEqual(["sera", "elarion", "sage", "nyx", "coral"]);
    expect(orderedNovelPortraitIds(["sage", "nyx"], rearranged)).toEqual(["sage", "nyx"]);
    expect(orderedNovelPortraitIds(["coral", "nyx", "sage", "elarion", "sera"], rearranged)).toEqual(rearranged);
  });

  it.each([-1, 6, 1.5, NaN, Infinity])("leaves saved order alone for invalid target %s", target => {
    expect(moveNovelPortrait(["nyx", "absent", "sage"], cast, "sage", target)).toEqual(["nyx", "absent", "sage"]);
  });

  it("ignores absent or unknown dragged actors, an empty cast, and redundant moves", () => {
    const saved = ["nyx", "absent", "sage"];
    expect(moveNovelPortrait(saved, cast, "absent", 0)).toEqual(saved);
    expect(moveNovelPortrait(saved, cast, "missing", 0)).toEqual(saved);
    expect(moveNovelPortrait(saved, [], "sage", 0)).toEqual(saved);
    expect(moveNovelPortrait([], cast, "sage", 0)).toEqual([]);
    expect(moveNovelPortrait(saved, cast, "sage", 1)).toEqual(saved);
  });

  it("never mutates callers' frozen saved or automatic arrays", () => {
    const saved = Object.freeze(["nyx", "absent", "sage"]);
    const automatic = Object.freeze([...cast]);
    expect(orderedNovelPortraitIds(automatic, saved)).toEqual(["nyx", "sage", "sera", "elarion", "coral", "faelar"]);
    expect(moveNovelPortrait(saved, automatic, "faelar", 1))
      .toEqual(["nyx", "absent", "faelar", "sage", "sera", "elarion", "coral"]);
    expect(saved).toEqual(["nyx", "absent", "sage"]);
    expect(automatic).toEqual(cast);
  });
});

describe("VN portrait drop targets", () => {
  it("chooses the nearest slot from the original actor's center", () => {
    expect(novelPortraitDropTarget([100, 300, 650, 900, 1100], 0, 580)).toBe(2);
    expect(novelPortraitDropTarget([100, 300, 650, 900, 1100], 4, -815)).toBe(1);
    expect(novelPortraitDropTarget([100, 300, 650, 900, 1100], 2, 5000)).toBe(4);
    expect(novelPortraitDropTarget([100, 300, 650, 900, 1100], 2, -5000)).toBe(0);
  });

  it.each([0, 0.5, -0.5, 3.99, -3.99])("keeps a click or tiny move of %spx in its original slot", offset => {
    expect(novelPortraitDropTarget([600, 600, 600], 1, offset)).toBe(1);
    expect(novelPortraitDropTarget([0, 1, 2], 0, offset)).toBe(0);
  });

  it("allows movement at the four-pixel threshold and resolves coincident slots in either direction", () => {
    expect(novelPortraitDropTarget([600, 600, 600], 0, 4)).toBe(2);
    expect(novelPortraitDropTarget([600, 600, 600], 2, -4)).toBe(0);
    expect(novelPortraitDropTarget([600, 600], 0, 30)).toBe(1);
    expect(novelPortraitDropTarget([600, 600], 1, -30)).toBe(0);
  });

  it("breaks equidistant midpoint ties according to drag direction", () => {
    expect(novelPortraitDropTarget([0, 10, 20], 0, 15)).toBe(2);
    expect(novelPortraitDropTarget([0, 10, 20], 2, -5)).toBe(1);
  });

  it("treats distances within .01px of the nearest as ties, without chaining tolerance", () => {
    expect(novelPortraitDropTarget([0, 10, 10.009], 0, 10)).toBe(2);
    expect(novelPortraitDropTarget([9.991, 10, 20], 2, -10)).toBe(0);
    expect(novelPortraitDropTarget([0, 10, 10.009, 10.018], 0, 10)).toBe(2);
    expect(novelPortraitDropTarget([9.982, 9.991, 10, 20], 3, -10)).toBe(1);
    expect(novelPortraitDropTarget([0, 10, 10.011], 0, 10)).toBe(1);
  });

  it("accepts negligible center reconstruction roundoff in an overlapping layout", () => {
    expect(novelPortraitDropTarget([600, 599.9999999999999, 600], 0, 10)).toBe(2);
    expect(novelPortraitDropTarget([600, 599.9999999999999, 600], 2, -10)).toBe(0);
  });

  it.each([-1, 3, 1.5, NaN, Infinity])("returns an invalid original index %s unchanged", original => {
    expect(novelPortraitDropTarget([100, 300, 600], original, 100)).toBe(original);
  });

  it.each([NaN, Infinity, -Infinity])("ignores a nonfinite drag offset %s", offset => {
    expect(novelPortraitDropTarget([100, 300, 600], 1, offset)).toBe(1);
  });

  it("ignores empty, nonfinite and genuinely reversed center lists", () => {
    for (const centers of [[], [100, NaN, 300], [100, Infinity, 300], [100, 99.99, 300]]) {
      expect(novelPortraitDropTarget(centers, 1, 150)).toBe(1);
    }
    const sparse = new Array<number>(3);
    sparse[0] = 100; sparse[2] = 300;
    expect(novelPortraitDropTarget(sparse, 0, 300)).toBe(0);
    expect(novelPortraitDropTarget([Number.MAX_VALUE], 0, Number.MAX_VALUE)).toBe(0);
  });

  it("keeps a lone portrait in place and does not mutate a frozen center list", () => {
    expect(novelPortraitDropTarget([200], 0, 100)).toBe(0);
    const centers = Object.freeze([600, 600, 600]);
    expect(novelPortraitDropTarget(centers, 1, 20)).toBe(2);
    expect(centers).toEqual([600, 600, 600]);
  });
});
