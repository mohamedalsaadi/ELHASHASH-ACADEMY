"use client";

import { Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { canStoreBuy, hapticSuccess, storeBuy, storeState } from "@/components/app/native";
import { useRouter } from "@/i18n/navigation";
import { appTierFor } from "@/lib/app-price";
import { errorText, reportClient } from "@/lib/client-log";
import type { AppOffer } from "@/lib/app-offer";
import { formatMoney } from "@/lib/format";

type State = { kind: "idle" } | { kind: "working" } | { kind: "confirming" } | { kind: "done" } | { kind: "late" } | { kind: "error"; message: string };

/**
 * Every place the store apps sell something renders this instead of the website's price and checkout link.
 * The price is the store tier (web AED price x 1.24, see lib/app-price); buying goes through Apple or Google via
 * RevenueCat, and the RevenueCat webhook grants access. "price" sits inside a card link, so it stays plain text.
 */
export function AppBuy({ offers, variant }: { offers: AppOffer[]; variant: "price" | "row" | "plans" }) {
  const t = useTranslations("app");
  const tc = useTranslations("common");
  const tk = useTranslations("catalog");
  const locale = useLocale();
  const sellable = offers.map((o) => ({ offer: o, tier: appTierFor(o.aed) })).filter((x) => x.tier !== null);
  const price = (minor: number) => <span className="num">{formatMoney(minor, "AED", locale)}</span>;

  if (variant === "price") {
    const cheapest = sellable.reduce<number | null>((m, x) => (m === null || x.tier!.price < m ? x.tier!.price : m), null);
    return cheapest === null ? null : <span className="font-semibold">{price(cheapest)}</span>;
  }
  if (!sellable.length) {
    return variant === "plans" ? <p className="text-small text-ink-muted">{tc("notInApp")}</p> : null;
  }
  return (
    <div className={variant === "plans" ? "grid gap-3" : "flex items-center gap-2"} data-app-buy={offers.map((o) => o.skuId).join(" ")}>
      {sellable.map(({ offer, tier }) => (
        <BuyButton key={offer.skuId} skuId={offer.skuId} label={variant === "plans" && offer.accessType ? tk(`planKind.${offer.accessType}`) : null} price={price(tier!.price)} t={t} />
      ))}
    </div>
  );
}

function BuyButton({ skuId, label, price, t }: { skuId: string; label: string | null; price: React.ReactNode; t: ReturnType<typeof useTranslations<"app">> }) {
  const router = useRouter();
  const te = useTranslations("checkout.errors");
  const [state, setState] = useState<State>({ kind: "idle" });

  // Why the server said no, when the buyer can do something about it.
  function refusal(error: string | undefined) {
    if (error === "profile_incomplete" || error === "guardian_required") return te(error);
    return t(error === "purchases_blocked" ? "buyBlocked" : error === "rate_limited" ? "buyLimited" : "buyFailed");
  }

  async function buy() {
    if (!canStoreBuy()) {
      reportClient("client.app", `purchase ${skuId}: no store plugin or key in this app`);
      return setState({ kind: "error", message: t("buyFailed") });
    }
    setState({ kind: "working" });
    try {
      const res = await fetch("/api/app-purchase", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ skuId }) });
      const data = (await res.json().catch(() => ({}))) as { orderId?: string; productId?: string; appUserId?: string; error?: string };
      if (!res.ok || !data.orderId || !data.productId || !data.appUserId) {
        // A refusal never reaches the store, so this line is its only record.
        reportClient("client.app", `purchase ${skuId}: refused ${res.status} ${data.error ?? ""}`);
        return setState({ kind: "error", message: refusal(data.error) });
      }
      if ((await storeBuy(data.productId, data.orderId, data.appUserId)) === "cancelled") return setState({ kind: "idle" });
      setState({ kind: "confirming" });
      // The store has charged; wait for its webhook to open the course (usually a few seconds).
      for (let i = 0; i < 30; i++) {
        await new Promise((r) => setTimeout(r, 1500));
        const s = (await fetch(`/api/app-purchase?order=${encodeURIComponent(data.orderId)}`).then((r) => r.json()).catch(() => ({}))) as { status?: string };
        if (s.status === "PAID") {
          hapticSuccess();
          setState({ kind: "done" });
          router.refresh();
          return;
        }
      }
      setState({ kind: "late" });
    } catch (e) {
      // The store plugin keeps Apple's or Google's own reason in `data`; its message alone only says "cancelled".
      const data = (e as { data?: { underlyingErrorMessage?: string } } | null)?.data;
      reportClient("client.app", `purchase ${skuId}: ${errorText(e)} | ${await storeState()} | ${data?.underlyingErrorMessage || JSON.stringify(data ?? null)}`);
      setState({ kind: "error", message: t("buyFailed") });
    }
  }

  const busy = state.kind === "working" || state.kind === "confirming";
  return (
    <div className="grid gap-1.5">
      <button type="button" onClick={buy} disabled={busy || state.kind === "done"} aria-busy={busy} className="btn btn-primary justify-between gap-3 disabled:opacity-60">
        <span>{label ?? t("buy")}</span>
        {price}
      </button>
      <p role="status" className="flex min-h-5 items-center gap-1.5 text-small text-ink-muted">
        {state.kind === "done" && <Check aria-hidden="true" className="app-done size-4 text-ink" strokeWidth={2.25} />}
        {state.kind === "confirming" ? t("confirming") : state.kind === "done" ? t("bought") : state.kind === "late" ? t("confirmLater") : state.kind === "error" ? state.message : ""}
      </p>
    </div>
  );
}
