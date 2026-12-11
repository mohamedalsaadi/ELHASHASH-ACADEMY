// In-app prices in the store apps. Apple and Google keep their fee (15% on the small-business tiers) plus the VAT they
// remit, so the app price is the website's AED price x 1.24, rounded up to one of the consumable products below.
// Owner decision 2026-12-05. Every tier must exist, with exactly this id and price, in App Store Connect and Play Console
// (docs/store-submission.md lists them); a course priced above the top tier is simply not sold in the apps.

/** After this many store refunds a family can no longer buy inside the apps ("buy, watch, refund"; owner decision 2026-12-05). */
export const REFUND_LIMIT = 2;

/** Basis points over the website price: 12400 = x1.24. */
export const APP_PRICE_FACTOR_BP = 12_400;

const steps = (from: number, to: number, by: number) => Array.from({ length: Math.floor((to - from) / by) + 1 }, (_, i) => from + i * by);

/**
 * Whole-dirham steps; each tier sells at <step>.99 AED: every 10 AED to 199, every 20 to 499, every 50 to 999, every
 * 100 to 1999 (54 products). An app price lands within about 10% of the x1.24 target, or 10 AED on small prices.
 */
export const APP_TIERS_AED: readonly number[] = [...steps(19, 199, 10), ...steps(219, 499, 20), ...steps(549, 999, 50), ...steps(1099, 1999, 100)];

export type AppTier = { productId: string; price: number };

/** Minor units of AED charged in the store for a tier step. */
const tierPrice = (step: number) => step * 100 + 99;

/** The cheapest store tier at or above web price x 1.24, or null when the course is free or costs more than the top tier. */
export function appTierFor(webAedMinor: number | null): AppTier | null {
  if (webAedMinor == null || webAedMinor <= 0) return null;
  const target = Math.ceil((webAedMinor * APP_PRICE_FACTOR_BP) / 10_000);
  const step = APP_TIERS_AED.find((s) => tierPrice(s) >= target);
  return step === undefined ? null : { productId: `dhirwa_tier_${step}`, price: tierPrice(step) };
}

/**
 * The prices a teacher picks from on the website, in whole AED: for each store tier, the highest whole-dirham web price
 * whose x1.24 still lands on that tier. So the app price is exact (never the 8-29% overshoot a typed price can get) and
 * the same on iPhone and Android. 54 steps from AED 16 to AED 1612; `app` is what the store charges.
 */
export const WEB_LADDER: readonly { web: number; app: number }[] = APP_TIERS_AED.map((step) => ({
  web: Math.floor(tierPrice(step) / Math.round(APP_PRICE_FACTOR_BP / 100)),
  app: tierPrice(step) / 100,
}));

/** Whether a website AED price (minor units) is one of the ladder steps. */
export const isLadderPrice = (webAedMinor: number) => WEB_LADDER.some((r) => r.web * 100 === webAedMinor);

/** The tier a store product id names, for checking a webhook against the order it pays. */
export function appTierById(productId: string): AppTier | null {
  const m = /^dhirwa_tier_(\d+)$/.exec(productId);
  const step = m ? Number(m[1]) : NaN;
  return APP_TIERS_AED.includes(step) ? { productId, price: tierPrice(step) } : null;
}

/**
 * What the store pays out of a sale, minor units: the price less the VAT it remits and its commission (both fractions,
 * as RevenueCat reports them). Defaults: UAE VAT 5%, the 15% small-business commission. VAT comes off first; the
 * commission is charged on the price without VAT.
 */
export function storeProceeds(price: number, taxFraction = 0.05 / 1.05, commissionFraction = 0.15): number {
  const exVat = price * (1 - taxFraction);
  return Math.round(exVat * (1 - commissionFraction));
}
