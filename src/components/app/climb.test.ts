import { describe, expect, it } from "vitest";
import { climbFrame, pageAt, swipeProgress } from "./climb";

describe("swipeProgress", () => {
  it("reads LTR and RTL scrollers the same way and stays in 0..1", () => {
    expect(swipeProgress(0, 1200, 400)).toBe(0);
    expect(swipeProgress(400, 1200, 400)).toBe(0.5);
    expect(swipeProgress(-400, 1200, 400)).toBe(0.5);
    expect(swipeProgress(-900, 1200, 400)).toBe(1);
    expect(swipeProgress(10, 400, 400)).toBe(0);
  });
});

describe("pageAt", () => {
  it("rests on the nearest of three pages", () => {
    expect(pageAt(0, 3)).toBe(0);
    expect(pageAt(0.24, 3)).toBe(0);
    expect(pageAt(0.26, 3)).toBe(1);
    expect(pageAt(0.76, 3)).toBe(2);
    expect(pageAt(1, 3)).toBe(2);
  });
});

describe("climbFrame", () => {
  it("is still at the foot on the first page", () => {
    const f = climbFrame(0, 400, 800, false);
    expect(f.layers).toEqual([0, 0, 0]);
    expect(f.summit).toEqual({ x: 0, y: 0 });
    expect(f.peak).toBe(false);
  });

  it("reaches the peak on the last page, near layers sinking most", () => {
    const f = climbFrame(1, 400, 800, false);
    expect(f.layers).toEqual([40, 80, 144]);
    expect(f.summit).toEqual({ x: 128, y: -496 });
    expect(f.peak).toBe(true);
  });

  it("climbs toward the reading direction's centre: leftward in RTL", () => {
    expect(climbFrame(1, 400, 800, true).summit.x).toBe(-128);
  });

  it("eases the rise out: past halfway in height at half the swipe", () => {
    expect(-climbFrame(0.5, 400, 800, false).summit.y).toBeGreaterThan(496 / 2);
  });
});
