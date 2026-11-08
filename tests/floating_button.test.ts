import { describe, it, expect } from "vitest";
import { ringLayout, compactLayout, floatingButtonSize, FLOATING_BUTTON_DEFAULT_SIZE, type RingLayoutInput } from "@/shared/floating_button";

// A 1000x800 viewport, ring radius 60, buttons 36 wide with a 6px gap, 16px edge margin, four
// actions.
const base: Omit<RingLayoutInput, "cx" | "cy"> = { radius: 60, buttonSize: 36, gap: 6, vw: 1000, vh: 800, margin: 16, count: 4 };
const angles = (layout: { slots: { angle: number }[] }) => layout.slots.map((s) => s.angle);

describe("compact quick actions", () => {
  it("forms an L above and beside a fox in the bottom-left corner", () => {
    const layout = compactLayout({ ...base, cx: 38.5, cy: 761.5, puckSize: 45 });
    expect(layout.slots.slice(0, 2).every(slot => slot.dx === 0 && slot.dy < 0)).toBe(true);
    expect(layout.slots.slice(2).every(slot => slot.dx > 0 && slot.dy === 0)).toBe(true);
  });
  it.each([24, 45, 128])("keeps all four controls usable at puck size %s", puckSize => {
    const buttonSize = Math.min(56, Math.max(30, Math.round(puckSize * 0.8)));
    const gap = Math.max(6, Math.round(buttonSize / 5));
    for (const [vw, vh] of [[320, 640], [1920, 1080]]) {
      for (const cx of [16 + puckSize / 2, vw! / 2, vw! - 16 - puckSize / 2]) {
        for (const cy of [16 + puckSize / 2, vh! / 2, vh! - 16 - puckSize / 2]) {
          const input = { ...base, vw: vw!, vh: vh!, cx, cy, buttonSize, gap, puckSize };
          const layout = compactLayout(input);
          expect(layout.slots).toHaveLength(4);
          expect(allFit(input, layout)).toBe(true);
          for (const [index, slot] of layout.slots.entries()) {
            expect(Math.abs(slot.dx) >= (puckSize + buttonSize) / 2 + gap || Math.abs(slot.dy) >= (puckSize + buttonSize) / 2 + gap).toBe(true);
            for (const other of layout.slots.slice(index + 1)) {
              expect(Math.hypot(slot.dx - other.dx, slot.dy - other.dy)).toBeGreaterThanOrEqual(buttonSize + gap);
            }
          }
        }
      }
    }
  });
  it("keeps the original four-button corner coordinates unchanged", () => {
    const input = { ...base, cx: 38.5, cy: 761.5, puckSize: 45 };
    expect(compactLayout(input).slots.map(({ dx, dy }) => [dx, dy]))
      .toEqual([[0, -88.5], [0, -46.5], [46.5, 0], [88.5, 0]]);
  });
  it.each([24, 45, 128])("adds a fifth usable action without moving the existing four at puck size %s", puckSize => {
    const buttonSize = Math.min(56, Math.max(30, Math.round(puckSize * 0.8)));
    const gap = Math.max(6, Math.round(buttonSize / 5));
    for (const [vw, vh] of [[320, 640], [390, 844], [1920, 1080]]) {
      for (const cx of [16 + puckSize / 2, vw! / 2, vw! - 16 - puckSize / 2]) {
        for (const cy of [16 + puckSize / 2, vh! / 2, vh! - 16 - puckSize / 2]) {
          const input = { ...base, vw: vw!, vh: vh!, cx, cy, buttonSize, gap, puckSize };
          const original = compactLayout(input);
          const layout = compactLayout({ ...input, count: 5 });
          expect(layout.slots).toHaveLength(5);
          expect(layout.slots.slice(0, 4)).toEqual(original.slots);
          expect(allFit(input, layout)).toBe(true);
          const near = (puckSize + buttonSize) / 2 + gap;
          for (const [index, slot] of layout.slots.entries()) {
            expect(Math.abs(slot.dx) >= near || Math.abs(slot.dy) >= near).toBe(true);
            for (const other of layout.slots.slice(index + 1)) {
              expect(Math.hypot(slot.dx - other.dx, slot.dy - other.dy)).toBeGreaterThanOrEqual(buttonSize + gap - 0.000001);
            }
          }
          expect(layout.slots[4]!.dx).toBe(original.slots[0]!.dx);
        }
      }
    }
  });
  it("uses the opposite vertical side if the inward leg cannot hold a third action", () => {
    const input = { ...base, vw: 320, vh: 400, cx: 160, cy: 180, puckSize: 128, buttonSize: 56, gap: 11, count: 5 };
    const layout = compactLayout(input);
    expect(layout.slots.slice(0, 4)).toEqual(compactLayout({ ...input, count: 4 }).slots);
    expect(layout.slots[4]!.dx).toBe(0);
    expect(layout.slots[4]!.dy).toBeLessThan(0);
    expect(allFit(input, layout)).toBe(true);
  });
  it("extends the horizontal leg when neither vertical side has enough room", () => {
    const input = { ...base, vw: 640, vh: 200, cx: 550, cy: 100, puckSize: 45, count: 5 };
    const layout = compactLayout(input);
    const original = compactLayout({ ...input, count: 4 });
    expect(layout.slots.slice(0, 4)).toEqual(original.slots);
    expect(layout.slots[4]!.dy).toBe(0);
    expect(layout.slots[4]!.dx).toBeLessThan(original.slots[3]!.dx);
    expect(allFit(input, layout)).toBe(true);
  });
  it("finds a longer vertical leg rather than using a ring when a narrow viewport has one horizontal slot", () => {
    const input = { ...base, vw: 120, vh: 640, cx: 28, cy: 612, puckSize: 24, buttonSize: 30, gap: 6, count: 5 };
    const layout = compactLayout(input);
    expect(layout.slots).toHaveLength(5);
    expect(allFit(input, layout)).toBe(true);
    expect(layout.slots.filter(slot => slot.dx === 3)).toHaveLength(4);
    for (const [index, slot] of layout.slots.entries()) {
      expect(Math.abs(slot.dx) >= 33 || Math.abs(slot.dy) >= 33).toBe(true);
      for (const other of layout.slots.slice(index + 1)) {
        expect(Math.hypot(slot.dx - other.dx, slot.dy - other.dy)).toBeGreaterThanOrEqual(36);
      }
    }
  });
  it("falls back to the ring when no five compact axis slots fit", () => {
    const input = { ...base, vw: 120, vh: 120, cx: 60, cy: 60, puckSize: 45, count: 5 };
    expect(compactLayout(input)).toEqual(ringLayout(input));
  });
});

/** Every button inside the viewport, with the margin. */
function allFit(input: RingLayoutInput, layout: ReturnType<typeof ringLayout>) {
  const half = input.buttonSize / 2;
  return layout.slots.every((s) => {
    const x = input.cx + s.dx;
    const y = input.cy + s.dy;
    return x - half >= input.margin && x + half <= input.vw - input.margin && y - half >= input.margin && y + half <= input.vh - input.margin;
  });
}

/** Gap in degrees between each pair of neighbours along the arc. */
function steps(layout: ReturnType<typeof ringLayout>) {
  const a = angles(layout);
  return a.slice(1).map((v, i) => (v - a[i]! + 360) % 360);
}

describe("ringLayout", () => {
  it("gives a puck in the open the plain cross, clockwise from north, at the requested radius", () => {
    const layout = ringLayout({ ...base, cx: 500, cy: 400 });
    expect(angles(layout)).toEqual([0, 90, 180, 270]);
    expect(layout.radius).toBe(60);
  });

  it("spreads all four evenly through the inward half on an edge", () => {
    const input = { ...base, cx: 960, cy: 400 };
    const layout = ringLayout(input);
    expect(layout.slots).toHaveLength(4);
    expect(allFit(input, layout)).toBe(true);
    // Even spacing, and the fan is symmetric about west (270).
    const gaps = steps(layout);
    for (const g of gaps) expect(Math.abs(g - gaps[0]!)).toBeLessThanOrEqual(ARC_TOLERANCE);
    // Unwrapped: the arc runs from south round through west to north, where the last angle is 0.
    const first = angles(layout)[0]!;
    const last = first + gaps.reduce((sum, g) => sum + g, 0);
    expect(Math.abs(((first + last) / 2) % 360 - 270)).toBeLessThanOrEqual(ARC_TOLERANCE);
  });

  it("keeps all four buttons in a corner, fanned through the quarter that faces the screen", () => {
    const input = { ...base, cx: 960, cy: 760 };
    const layout = ringLayout(input);
    expect(layout.slots).toHaveLength(4);
    expect(allFit(input, layout)).toBe(true);
    // Everything lies between west (270) and north (0/360), and nothing was dropped.
    for (const a of angles(layout)) expect(a >= 270 || a === 0).toBe(true);
    const gaps = steps(layout);
    for (const g of gaps) expect(Math.abs(g - gaps[0]!)).toBeLessThanOrEqual(ARC_TOLERANCE);
  });

  it("pushes the radius out when a short arc cannot seat the buttons side by side", () => {
    const input = { ...base, cx: 960, cy: 760 };
    const layout = ringLayout(input);
    // Four 36px buttons plus gaps need more than 60px of radius across a 90 degree arc.
    expect(layout.radius).toBeGreaterThan(60);
    // ...and neighbours do not overlap at the radius chosen.
    for (let i = 1; i < layout.slots.length; i++) {
      const a = layout.slots[i - 1]!;
      const b = layout.slots[i]!;
      expect(Math.hypot(a.dx - b.dx, a.dy - b.dy)).toBeGreaterThanOrEqual(base.buttonSize + base.gap - 1);
    }
  });

  it("orders the buttons clockwise along the arc whatever the count", () => {
    const two = ringLayout({ ...base, cx: 500, cy: 400, count: 2 });
    expect(angles(two)).toEqual([0, 180]);
    const three = ringLayout({ ...base, cx: 960, cy: 400, count: 3 });
    expect(steps(three).every((g) => g > 0 && g < 180)).toBe(true);
  });

  it("offsets point the right way: north is up, east is right", () => {
    const { slots } = ringLayout({ ...base, cx: 500, cy: 400 });
    expect(slots[0]).toMatchObject({ angle: 0, dx: 0, dy: -60 });
    expect(slots[1]).toMatchObject({ angle: 90, dx: 60, dy: 0 });
  });
});

// Angles are sampled every 5 degrees, so spacing can be off by up to one sample.
const ARC_TOLERANCE = 5;

describe("floatingButtonSize", () => {
  it("clamps into range and falls back for junk", () => {
    expect(floatingButtonSize(10)).toBe(24);
    expect(floatingButtonSize(999)).toBe(128);
    expect(floatingButtonSize(50.4)).toBe(50);
    expect(floatingButtonSize("64")).toBe(FLOATING_BUTTON_DEFAULT_SIZE);
    expect(floatingButtonSize(undefined)).toBe(FLOATING_BUTTON_DEFAULT_SIZE);
  });
});
