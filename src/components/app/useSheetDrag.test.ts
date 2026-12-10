import { describe, expect, it } from "vitest";
import { shouldDismiss } from "./useSheetDrag";

describe("shouldDismiss", () => {
  it("closes after a long enough pull, whatever the speed", () => {
    expect(shouldDismiss(181, 600, 0)).toBe(true);
    expect(shouldDismiss(179, 600, 0)).toBe(false);
  });

  it("closes on a short flick, but not on a tiny twitch", () => {
    expect(shouldDismiss(40, 600, 0.9)).toBe(true);
    expect(shouldDismiss(20, 600, 2)).toBe(false);
    expect(shouldDismiss(40, 600, 0.3)).toBe(false);
  });
});
