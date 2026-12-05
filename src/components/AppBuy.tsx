"use client";

import { useTranslations } from "next-intl";
import type { AppOffer } from "@/lib/app-offer";

/**
 * Every place the store apps would sell something renders this instead of the website's price and checkout link.
 * The apps are learn-only for now: "price" (a card or tile, inside a link) and "row" (a lesson rent or live seat in a
 * list) show nothing, "plans" (the course's offers, the live seat notice) shows one neutral line. In-app purchase
 * (RevenueCat through the Capacitor bridge) is wired here later; a "price" spot sits inside a link, so it must stay text.
 */
export function AppBuy({ offers, variant }: { offers: AppOffer[]; variant: "price" | "row" | "plans" }) {
  const t = useTranslations("common");
  if (variant !== "plans") return null;
  return (
    <p className="text-small text-ink-muted" data-app-buy={offers.map((o) => o.skuId).join(" ")}>
      {t("notInApp")}
    </p>
  );
}
