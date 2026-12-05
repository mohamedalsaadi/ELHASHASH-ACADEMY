import { describe, expect, it } from "vitest";
import { appOffers } from "./app-offer";

const now = new Date("2026-12-05T10:00:00Z");
const base = { id: "s1", courseId: "c1", accessType: "SEMESTER", price: 40000, currency: "AED" as const, discountPrice: null, discountFrom: null, discountTo: null };

describe("appOffers", () => {
  it("carries today's price and the AED charge, and drops missing SKUs", () => {
    const sale = { ...base, id: "s2", discountPrice: 30000, discountFrom: new Date("2026-12-01"), discountTo: new Date("2026-12-31") };
    expect(appOffers([base, null, sale, undefined], now)).toEqual([
      { skuId: "s1", courseId: "c1", accessType: "SEMESTER", price: 40000, currency: "AED", aed: 40000 },
      { skuId: "s2", courseId: "c1", accessType: "SEMESTER", price: 30000, currency: "AED", aed: 30000 },
    ]);
  });
});
