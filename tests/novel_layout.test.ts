import { expect, it } from "vitest";
import { layoutNovelPortraits } from "@/rendering/novel_layout";

function expectFit(width: number, height: number, ratios: number[]) {
  const placements = layoutNovelPortraits(width, height, ratios);
  expect(placements).toHaveLength(ratios.length);
  for (const [index, picture] of placements.entries()) {
    expect(picture.left).toBeGreaterThanOrEqual(0);
    expect(picture.left + picture.width).toBeLessThanOrEqual(width + 0.00001);
    expect(picture.height).toBeGreaterThan(0);
    expect(picture.height).toBeLessThanOrEqual(height);
    expect(picture.bottom).toBeGreaterThanOrEqual(0);
    expect(picture.bottom + picture.height).toBeLessThanOrEqual(height);
    expect(picture.width / picture.height).toBeCloseTo(ratios[index]!);
    const next = placements[index + 1];
    if (next) {
      const overlap = picture.left + picture.width - next.left;
      expect(overlap).toBeLessThanOrEqual(Math.min(picture.width, next.width) * 0.06 + 0.00001);
    }
  }
  return placements;
}

it("fits small and larger casts on narrow, laptop, desktop and 4K stages", () => {
  for (const [width, height] of [[366, 480], [1302, 440], [1856, 750], [3776, 1800]]) {
    const ratios = [0.42, 0.57, 0.78, 1.12, 0.62, 0.7, 0.5, 0.9];
    for (let count = 1; count <= ratios.length; count++) expectFit(width!, height!, ratios.slice(0, count));
  }
});

it("scales four wide bust portraits down instead of covering neighboring characters", () => {
  const pictures = expectFit(1200, 720, [1.12, 1.12, 1.12, 1.12]);
  expect(pictures.every(picture => picture.width < 330 && picture.height < 300)).toBe(true);
});

it("centers a single remaining character and gives two characters separate space", () => {
  const single = expectFit(1200, 600, [0.6])[0]!;
  expect(single.left + single.width / 2).toBeCloseTo(600);
  const pair = expectFit(1200, 600, [0.6, 0.8]);
  expect(pair[0]!.left + pair[0]!.width).toBeLessThan(pair[1]!.left);
});

it("uses more room after resizing and keeps each picture's proportions", () => {
  const ratios = [0.42, 0.57, 0.78, 1.12];
  const small = expectFit(1200, 350, ratios);
  const tall = expectFit(1200, 700, ratios);
  const wide = expectFit(2400, 1400, ratios);
  for (const index of ratios.keys()) {
    expect(tall[index]!.height).toBeGreaterThanOrEqual(small[index]!.height);
    expect(wide[index]!.height).toBeGreaterThan(tall[index]!.height);
  }
});

it("keeps the cast at one shared height while preserving different image proportions", () => {
  const [narrow, wide] = expectFit(1200, 700, [0.4, 2]);
  expect(narrow!.height).toBe(wide!.height);
  expect(narrow!.bottom).toBe(wide!.bottom);
  expect(wide!.width).toBeGreaterThan(narrow!.width);
});

it("handles empty stages, initial zero measurements and pictures that have not loaded", () => {
  expect(layoutNovelPortraits(1200, 700, [])).toEqual([]);
  expect(layoutNovelPortraits(0, 700, [0.6])).toEqual([{ left: 0, bottom: 0, width: 0, height: 0 }]);
  expect(layoutNovelPortraits(1200, 0, [0.6])).toEqual([{ left: 0, bottom: 0, width: 0, height: 0 }]);
  const pending = layoutNovelPortraits(1200, 700, [undefined, 0, NaN, -1]);
  expect(pending.every(picture => Number.isFinite(picture.left) && picture.width > 0 && picture.height > 0)).toBe(true);
});

it("keeps small width-limited groups out of the reading bar without lifting desktop portraits", () => {
  const narrow = expectFit(366, 660, [0.42, 0.57, 0.78, 1.12]);
  expect(narrow.every(picture => picture.bottom > 150 && picture.bottom === narrow[0]!.bottom)).toBe(true);
  const desktop = expectFit(1856, 990, [0.42, 0.57, 0.78, 1.12]);
  expect(desktop.every(picture => picture.bottom === 0)).toBe(true);
});

it("keeps manual heights independent of how many characters join the cast", () => {
  const pair = layoutNovelPortraits(1200, 700, [0.5, 0.75], [60]);
  const crowd = layoutNovelPortraits(1200, 700, [0.5, 0.75, 0.6, 0.8, 0.55], [60]);
  expect(pair[0]!.height).toBe(420);
  expect(crowd[0]!.height).toBe(420);
  expect(pair[0]!.width).toBe(210);
  expect(crowd[0]!.width).toBe(210);
});

it("retains automatic heights for actors without an override", () => {
  const ratios = [0.5, 0.75, 0.6, 0.8, 0.55];
  const automatic = layoutNovelPortraits(1200, 700, ratios);
  const resized = layoutNovelPortraits(1200, 700, ratios, [90]);
  expect(resized[0]!.height).toBe(630);
  for (let index = 1; index < ratios.length; index++) {
    expect(resized[index]!.height).toBe(automatic[index]!.height);
    expect(resized[index]!.width).toBe(automatic[index]!.width);
  }
});

it("caps an oversized wide picture to the available width while preserving its proportions", () => {
  const [picture] = layoutNovelPortraits(600, 800, [4], [100]);
  expect(picture!.width).toBe(576);
  expect(picture!.height).toBe(144);
  expect(picture!.left).toBe(12);
  expect(picture!.bottom).toBe(256);
});

it("allows intentional manual overlap without reversing actor centers or clipping", () => {
  const placements = layoutNovelPortraits(1200, 700, [2, 2, 2, 2], [100, undefined, undefined, 100]);
  expect(placements[0]!.width).toBe(1176);
  expect(placements[3]!.width).toBe(1176);
  expect(placements.every(picture => picture.left + picture.width / 2 === 600)).toBe(true);
  expect(placements.every(picture => picture.left >= 12 && picture.left + picture.width <= 1188)).toBe(true);
  expect(placements[0]!.left + placements[0]!.width).toBeGreaterThan(placements[1]!.left);
});

it("keeps the original automatic centers when manual widths fit there", () => {
  const automatic = layoutNovelPortraits(1800, 700, [0.5, 0.5, 0.5]);
  const resized = layoutNovelPortraits(1800, 700, [0.5, 0.5, 0.5], [50]);
  for (const index of automatic.keys()) {
    expect(resized[index]!.left + resized[index]!.width / 2)
      .toBeCloseTo(automatic[index]!.left + automatic[index]!.width / 2);
  }
});

it("fits mixed manual sizes and aspects across crowded narrow and large stages", () => {
  const ratios = [0.42, 2, 0.57, 1.12, 0.62, 0.7, 3, 0.9];
  const sizes = [100, undefined, 65, 10, undefined, 90, 100, 30];
  for (const [width, height] of [[366, 480], [1302, 710], [1856, 990], [3776, 2000]]) {
    const placements = layoutNovelPortraits(width!, height!, ratios, sizes);
    let previousCenter = -Infinity;
    for (const [index, picture] of placements.entries()) {
      expect(picture.left).toBeGreaterThanOrEqual(0);
      expect(picture.left + picture.width).toBeLessThanOrEqual(width! + 0.00001);
      expect(picture.bottom).toBe(placements[0]!.bottom);
      expect(picture.bottom + picture.height).toBeLessThanOrEqual(height! + 0.00001);
      expect(picture.height).toBeGreaterThan(0);
      expect(picture.width / picture.height).toBeCloseTo(ratios[index]!);
      const center = picture.left + picture.width / 2;
      expect(center + 0.00001).toBeGreaterThanOrEqual(previousCenter);
      previousCenter = center;
    }
  }
});

it("leaves automatic behavior unchanged when override entries are absent or invalid", () => {
  const ratios = [0.5, 0.75, 0.6, 0.8, 0.55, 0.9];
  const automatic = layoutNovelPortraits(1200, 700, ratios);
  expect(layoutNovelPortraits(1200, 700, ratios, [])).toEqual(automatic);
  expect(layoutNovelPortraits(1200, 700, ratios, [undefined, 9, 101, NaN, Infinity, -1])).toEqual(automatic);
  expect(layoutNovelPortraits(1200, 700, [0.5], [undefined, 100])).toEqual(layoutNovelPortraits(1200, 700, [0.5]));
});

it("uses stage percentages for manual sizes and preserves frozen inputs", () => {
  const ratios = Object.freeze([0.5, 0.75]);
  const sizes = Object.freeze([50, 25]);
  const small = layoutNovelPortraits(1800, 400, ratios, sizes);
  const tall = layoutNovelPortraits(1800, 800, ratios, sizes);
  expect(small.map(picture => picture.height)).toEqual([200, 100]);
  expect(tall.map(picture => picture.height)).toEqual([400, 200]);
  expect(small.every(picture => picture.bottom === 0)).toBe(true);
  expect(ratios).toEqual([0.5, 0.75]);
  expect(sizes).toEqual([50, 25]);
});
