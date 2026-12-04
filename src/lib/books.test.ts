import { describe, expect, it } from "vitest";
import { combineBooks, gatewayBook, splitByCourse } from "./books";

const sale = { instructorId: "t1", courseId: "c1", currency: "AED" as const, sales: 28, refunds: 0, gross: 268_500, platformFee: 86_550, earned: 181_950 };

describe("combineBooks", () => {
  it("owed is earned minus what was sent, per course", () => {
    const [b] = combineBooks([sale], [{ instructorId: "t1", courseId: "c1", currency: "AED", amount: 182_000 }]);
    expect(b.owed).toBe(-50); // Sayed was paid 1,820 against 1,819.50 earned: 0.50 ahead
    expect(b.paid).toBe(182_000);
  });

  it("keeps courses and teachers apart, and a course with no transfer owes its whole earning", () => {
    const rows = combineBooks([sale, { ...sale, courseId: "c2", earned: 280, gross: 400, platformFee: 120, sales: 2 }, { ...sale, instructorId: "t2", courseId: "c3", earned: 42_000 }], [
      { instructorId: "t1", courseId: "c1", currency: "AED", amount: 100_000 },
    ]);
    const by = (c: string) => rows.find((r) => r.courseId === c)!;
    expect(by("c1").owed).toBe(81_950);
    expect(by("c2").owed).toBe(280);
    expect(by("c3").owed).toBe(42_000);
  });

  it("a refund row reduces earned and counts as a refund", () => {
    const [b] = combineBooks([sale, { ...sale, sales: 0, refunds: 1, gross: -10_000, platformFee: -3_000, earned: -7_000 }], []);
    expect(b.earned).toBe(174_950);
    expect(b.refunds).toBe(1);
  });

  it("a transfer with no sales yet still shows, as paid ahead", () => {
    const [b] = combineBooks([], [{ instructorId: "t1", courseId: "c1", currency: "AED", amount: 5_000 }]);
    expect(b.owed).toBe(-5_000);
  });
});

describe("splitByCourse", () => {
  it("shares the amount in proportion to what each course earned and loses nothing", () => {
    const parts = splitByCourse(10_001, new Map([["a", 6_000], ["b", 3_000], ["c", 1_000]]));
    expect([...parts.values()].reduce((x, y) => x + y, 0)).toBe(10_001);
    expect(parts.get("a")).toBeGreaterThan(parts.get("b")!);
  });

  it("ignores courses with no positive earning, and falls back to one row when none earned", () => {
    expect([...splitByCourse(500, new Map([["a", 100], ["b", -40]]))]).toEqual([["a", 500]]);
    expect([...splitByCourse(500, new Map([["b", -40]]))]).toEqual([["b", 500]]);
    expect(splitByCourse(500, new Map()).size).toBe(0);
  });
});

describe("gatewayBook", () => {
  it("what the gateway holds is collected minus its fees minus what it already paid out", () => {
    const g = gatewayBook({ gateway: "ZIINA", collected: 304_900, fees: 9_000, feesKnown: 14, feesMissing: 0, cashedOut: 200_000 });
    expect(g.holding).toBe(95_900);
  });
});
