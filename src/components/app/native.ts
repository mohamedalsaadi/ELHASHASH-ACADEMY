// The store apps load the site in a Capacitor WebView, which injects window.Capacitor with the native plugins.
// On the website none of this exists, so every call here is a safe no-op there.

type Plugin = Record<string, ((...args: unknown[]) => unknown) | undefined>;
type Bridge = { isNativePlatform?: () => boolean; getPlatform?: () => string; Plugins?: Record<string, Plugin | undefined> };

export function bridge(): Bridge | null {
  const cap = (globalThis as { Capacitor?: Bridge }).Capacitor;
  return cap?.isNativePlatform?.() ? cap : null;
}

export function plugin(name: string): Plugin | null {
  return bridge()?.Plugins?.[name] ?? null;
}

/** A light tap, as native tab bars give. */
export function haptic(style: "LIGHT" | "MEDIUM" = "LIGHT") {
  void plugin("Haptics")?.impact?.({ style });
}

/** A success buzz, for a finished purchase. */
export function hapticSuccess() {
  void plugin("Haptics")?.notification?.({ type: "SUCCESS" });
}

/** RevenueCat's public SDK keys, one per store (not secrets: they only let the app start purchases). */
function revenueCatKey(): string | undefined {
  return bridge()?.getPlatform?.() === "ios" ? process.env.NEXT_PUBLIC_REVENUECAT_APPLE_KEY : process.env.NEXT_PUBLIC_REVENUECAT_GOOGLE_KEY;
}

/** Whether this app can take a store payment at all (inside a store app, with RevenueCat set up). */
export function canStoreBuy(): boolean {
  return Boolean(plugin("Purchases") && revenueCatKey());
}

/** For the error log: whether this phone allows in-app payments (Screen Time, managed phones) and whose store it is on. */
export async function storeState(): Promise<string> {
  const rc = plugin("Purchases");
  const ask = async (name: string) => {
    try {
      return ((await rc?.[name]?.()) ?? {}) as { canMakePayments?: boolean; countryCode?: string };
    } catch {
      return {};
    }
  };
  const [pay, front] = [await ask("canMakePayments"), await ask("getStorefront")];
  return `can=${pay.canMakePayments} store=${front.countryCode}`;
}

export type StoreBuyResult = "bought" | "cancelled";

/**
 * Buys one store product through RevenueCat for the signed-in user, tagging it with our order id so the webhook pays
 * exactly that order. Throws on a store error; a user who closes the sheet gets "cancelled".
 */
export async function storeBuy(productId: string, orderId: string, appUserId: string): Promise<StoreBuyResult> {
  const rc = plugin("Purchases");
  const apiKey = revenueCatKey();
  if (!rc || !apiKey) throw new Error("store_unavailable");
  const { isConfigured } = ((await rc.isConfigured?.()) ?? {}) as { isConfigured?: boolean };
  if (!isConfigured) await rc.configure?.({ apiKey, appUserID: appUserId });
  else await rc.logIn?.({ appUserID: appUserId });
  await rc.setAttributes?.({ dhirwa_order: orderId });
  const { products } = ((await rc.getProducts?.({ productIdentifiers: [productId], type: "NON_SUBSCRIPTION" })) ?? {}) as { products?: unknown[] };
  const product = products?.[0];
  if (!product) throw new Error("product_missing");
  try {
    await rc.purchaseStoreProduct?.({ product });
    return "bought";
  } catch (e) {
    if ((e as { userCancelled?: boolean } | null)?.userCancelled) return "cancelled";
    throw e;
  }
}
