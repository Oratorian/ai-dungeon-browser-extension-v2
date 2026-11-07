import { describe, expect, it } from "vitest";
import { moveNovelPortrait, orderedNovelPortraitIds, readNovelPortraitOrder } from "@/rendering/novel_arrangement";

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
