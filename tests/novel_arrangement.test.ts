import { describe, expect, it } from "vitest";
import { orderedNovelPortraitIds, readNovelPortraitOrder } from "@/rendering/novel_arrangement";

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

  it("restores returning actors in their saved places without changing the preference", () => {
    const saved = ["sera", "elarion", "sage", "nyx", "coral"];
    expect(orderedNovelPortraitIds(["sage", "nyx"], saved)).toEqual(["sage", "nyx"]);
    expect(orderedNovelPortraitIds(["coral", "nyx", "sage", "elarion", "sera"], saved)).toEqual(saved);
    expect(saved).toEqual(["sera", "elarion", "sage", "nyx", "coral"]);
  });

  it("never mutates callers' frozen saved or automatic arrays", () => {
    const saved = Object.freeze(["nyx", "absent", "sage"]);
    const automatic = Object.freeze([...cast]);
    expect(orderedNovelPortraitIds(automatic, saved)).toEqual(["nyx", "sage", "sera", "elarion", "coral", "faelar"]);
    expect(readNovelPortraitOrder(saved)).toEqual(saved);
    expect(saved).toEqual(["nyx", "absent", "sage"]);
    expect(automatic).toEqual(cast);
  });
});
