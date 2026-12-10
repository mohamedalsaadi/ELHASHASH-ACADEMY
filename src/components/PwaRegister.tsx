"use client";

import { useEffect } from "react";

/**
 * Registers the installability worker on the website, in production only; it never caches lessons or payments.
 *
 * The store apps must never run it. Android's WebView sends the app's User-Agent ("DhirwaApp/android") only on its own
 * requests, not on a service worker's, so once the worker controls the app every full page load reaches the server
 * without the app identity: the page comes back as the website (website header, website prices, Ziina checkout) instead
 * of the app (app bars, store prices, in-app purchase). So inside the apps this removes the worker and its cache, and
 * loads the page again straight from the network when the worker had served it.
 */
export function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (/\bDhirwaApp\//.test(navigator.userAgent)) {
      void navigator.serviceWorker
        .getRegistrations()
        .then(async (registrations) => {
          if (!registrations.length) return;
          await Promise.all(registrations.map((r) => r.unregister()));
          try {
            await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
          } catch {}
          // data-app comes from the server's reading of the User-Agent: absent means the worker served this page.
          if (!document.documentElement.dataset.app) location.reload();
        })
        .catch(() => undefined);
      return;
    }
    if (process.env.NODE_ENV !== "production") return;
    navigator.serviceWorker.register("/sw.js").catch(() => undefined);
  }, []);
  return null;
}
