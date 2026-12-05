import { aedPriceOf, effectivePrice, type Currency, type Priceable } from "./pricing-engine";

/**
 * What `AppBuy` needs to sell one SKU in a store app: today's web price in the SKU's currency and what the website
 * charges in AED (null when it cannot be charged). Plain data, so it crosses to the client component.
 */
export type AppOffer = {
  skuId: string;
  courseId: string;
  accessType: string | null;
  /** Minor units, the SKU's own currency, today's discount applied. */
  price: number;
  currency: Currency;
  /** Minor units of AED, as charged on the website. */
  aed: number | null;
};

type OfferSku = Priceable & { id: string; courseId: string; accessType: string | null; currency: Currency; aedPrice?: number | null };

export function appOffers(skus: readonly (OfferSku | null | undefined)[], now: Date): AppOffer[] {
  return skus
    .filter((s): s is OfferSku => Boolean(s))
    .map((s) => ({ skuId: s.id, courseId: s.courseId, accessType: s.accessType, price: effectivePrice(s, now), currency: s.currency, aed: aedPriceOf(s, now) }));
}
