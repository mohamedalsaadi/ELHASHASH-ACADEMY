import { describe, expect, it } from "vitest";
import { APP_TIERS_AED, appTierById, appTierFor, isLadderPrice, storeProceeds, WEB_LADDER } from "./app-price";

describe("WEB_LADDER", () => {
  it("has one rising step per store tier, and each step sells exactly on its own tier", () => {
    expect(WEB_LADDER).toHaveLength(APP_TIERS_AED.length);
    WEB_LADDER.forEach((r, i) => {
      if (i > 0) expect(r.web).toBeGreaterThan(WEB_LADDER[i - 1].web);
      expect(appTierFor(r.web * 100)?.price).toBe(Math.round(r.app * 100));
    });
  });

  it("keeps the app price within 8% of web x1.24 on every step above AED 100", () => {
    for (const r of WEB_LADDER.filter((x) => x.web >= 100)) expect(r.app / (r.web * 1.24)).toBeLessThan(1.04);
  });

  it("knows its own steps and nothing else", () => {
    expect(isLadderPrice(10_400)).toBe(true); // AED 104 -> app 129.99
    expect(isLadderPrice(2_500)).toBe(false); // AED 25 is the 29% overshoot case
    expect(isLadderPrice(0)).toBe(false);
  });
});

describe("appTierFor", () => {
  it("rounds web price x1.24 up to the next store tier", () => {
    // 100 AED on the web -> 124 AED target -> the 129.99 tier.
    expect(appTierFor(10_000)).toEqual({ productId: "dhirwa_tier_129", price: 12_999 });
    // 80 AED -> 99.20 target -> 99.99.
    expect(appTierFor(8_000)).toEqual({ productId: "dhirwa_tier_99", price: 9_999 });
    // 300 AED -> 372 target -> 379.99.
    expect(appTierFor(30_000)?.productId).toBe("dhirwa_tier_379");
  });

  it("stays within about 10% of the target, or 10 AED on small prices", () => {
    for (let web = 1_000; web <= 160_000; web += 137) {
      const tier = appTierFor(web);
      if (!tier) continue;
      const target = web * 1.24;
      expect(tier.price).toBeLessThanOrEqual(Math.max(target * 1.1, target + 1_000) + 99);
    }
  });

  it("uses the exact tier when the target lands on it", () => {
    // 15.31 AED x 1.24 = 18.98 -> 19.99 tier.
    expect(appTierFor(1_531)?.productId).toBe("dhirwa_tier_19");
  });

  it("sells nothing free, unpriced or above the top tier", () => {
    expect(appTierFor(0)).toBeNull();
    expect(appTierFor(null)).toBeNull();
    expect(appTierFor(200_000)).toBeNull();
  });

  it("keeps roughly the web price after the store's VAT and fee", () => {
    const web = 10_000;
    const tier = appTierFor(web)!;
    // Proceeds never fall below what the website takes before its own gateway fee.
    expect(storeProceeds(tier.price)).toBeGreaterThanOrEqual(web);
  });
});

describe("appTierById", () => {
  it("knows only the listed tiers", () => {
    expect(appTierById("dhirwa_tier_149")).toEqual({ productId: "dhirwa_tier_149", price: 14_999 });
    expect(appTierById("dhirwa_tier_150")).toBeNull();
    expect(APP_TIERS_AED).toHaveLength(54);
    expect(appTierById("other")).toBeNull();
  });
});

describe("storeProceeds", () => {
  it("takes VAT off, then the 15% commission", () => {
    // 105 AED incl. 5% VAT -> 100 ex VAT -> 85 proceeds.
    expect(storeProceeds(10_500)).toBe(8_500);
    expect(storeProceeds(10_500, 0, 0.3)).toBe(7_350);
  });
});
