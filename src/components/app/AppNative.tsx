"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { isOlderVersion } from "@/lib/app-version";
import { setAppVersion } from "@/lib/client-log";
import { bridge, haptic, plugin } from "./native";

const PULL = 80; // px of pull before a release refreshes, as native lists do

/** Where each store sells the app. The App Store id exists only once the app is created in App Store Connect. */
function storeUrl(): string | null {
  if (bridge()?.getPlatform?.() === "android") return "https://play.google.com/store/apps/details?id=ae.dhirwa.app";
  const id = process.env.NEXT_PUBLIC_APP_STORE_ID;
  return id ? `https://apps.apple.com/app/id${id}` : null;
}

type UpdateLabels = { title: string; body: string; cta: string };

/**
 * Native behaviour for the store apps, mounted only when the page is inside one:
 * splash hidden once the page is live, status bar following the theme, Android's back button, the share sheet,
 * outside links in the system browser, pull-to-refresh at the top of any screen, the app version on every error
 * report, and a forced update when the installed build is older than NEXT_PUBLIC_APP_MIN_VERSION.
 */
export function AppNative({ refreshingLabel, update }: { refreshingLabel: string; update: UpdateLabels }) {
  const router = useRouter();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [outdated, setOutdated] = useState(false);
  const start = useRef<number | null>(null);
  const pullRef = useRef(0);
  pullRef.current = pull;

  useEffect(() => {
    if (!bridge()) return;
    void plugin("SplashScreen")?.hide?.();

    // Which build this is: tagged on every error report, and checked against the minimum the site still supports.
    void Promise.resolve(plugin("App")?.getInfo?.())
      .then((info) => {
        const { version, build } = (info ?? {}) as { version?: string; build?: string };
        if (!version) return;
        setAppVersion(`${version} (${build ?? "?"})`);
        if (isOlderVersion(version, process.env.NEXT_PUBLIC_APP_MIN_VERSION)) setOutdated(true);
      })
      .catch(() => undefined);

    // Dark text on the light theme, light text on the dark one.
    const html = document.documentElement;
    const status = () => void plugin("StatusBar")?.setStyle?.({ style: html.dataset.theme === "dark" ? "DARK" : "LIGHT" });
    status();
    const themeWatch = new MutationObserver(status);
    themeWatch.observe(html, { attributes: true, attributeFilter: ["data-theme"] });

    // Android back: close an open sheet or popup first, then go back, and leave the app from the first screen.
    let backHandle: { remove?: () => void } | undefined;
    const app = plugin("App");
    void Promise.resolve(
      app?.addListener?.("backButton", ({ canGoBack }: { canGoBack: boolean }) => {
        const open = document.querySelector<HTMLDialogElement>("dialog[open]");
        if (open) open.close();
        else if (canGoBack) window.history.back();
        else void app?.exitApp?.();
      }),
    ).then((h) => (backHandle = h as typeof backHandle));

    // Android's WebView has no Web Share; route the site's share buttons to the native sheet.
    const share = plugin("Share");
    if (share && !navigator.share) {
      Object.defineProperty(navigator, "share", { configurable: true, value: (data: ShareData) => share.share?.({ title: data.title, text: data.text, url: data.url }) });
    }

    // Links to other sites open in the system browser, so the app never turns into a browser itself.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.origin === location.origin || !/^https?:/.test(a.protocol)) return;
      const browser = plugin("Browser");
      if (!browser) return;
      e.preventDefault();
      void browser.open?.({ url: a.href });
    };
    document.addEventListener("click", onClick, true);

    return () => {
      themeWatch.disconnect();
      backHandle?.remove?.();
      document.removeEventListener("click", onClick, true);
    };
  }, []);

  // Pull-to-refresh: only from the very top, never while a sheet or popup is open.
  useEffect(() => {
    if (!bridge()) return;
    const down = (e: TouchEvent) => {
      start.current = window.scrollY <= 0 && !document.querySelector("dialog[open]") ? e.touches[0].clientY : null;
    };
    const move = (e: TouchEvent) => {
      if (start.current === null) return;
      const d = e.touches[0].clientY - start.current;
      setPull(d > 0 ? Math.min(d, PULL * 1.5) : 0);
    };
    const up = () => {
      if (start.current !== null && pullRef.current >= PULL) {
        haptic();
        setRefreshing(true);
        router.refresh();
        window.setTimeout(() => setRefreshing(false), 900);
      }
      start.current = null;
      setPull(0);
    };
    window.addEventListener("touchstart", down, { passive: true });
    window.addEventListener("touchmove", move, { passive: true });
    window.addEventListener("touchend", up);
    return () => {
      window.removeEventListener("touchstart", down);
      window.removeEventListener("touchmove", move);
      window.removeEventListener("touchend", up);
    };
  }, [router]);

  if (outdated) {
    const url = storeUrl();
    return (
      <div role="alertdialog" aria-modal="true" aria-labelledby="app-update-title" className="fixed inset-0 z-50 grid place-items-center bg-ground p-6">
        <div className="grid max-w-sm gap-4 text-center">
          <h2 id="app-update-title" className="font-display text-h2 font-semibold">{update.title}</h2>
          <p className="text-body text-ink-muted">{update.body}</p>
          {url && (
            <button type="button" className="btn btn-primary" onClick={() => void plugin("Browser")?.open?.({ url })}>
              {update.cta}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (!pull && !refreshing) return null;
  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+3.75rem)] z-40 flex justify-center"
      style={{ opacity: refreshing ? 1 : Math.min(pull / PULL, 1), transform: `translateY(${refreshing ? 0 : Math.min(pull, PULL) / 3}px)` }}
    >
      <span className="rounded-full border border-hairline bg-surface px-3 py-1 text-label text-ink shadow-paper">{refreshingLabel}</span>
    </div>
  );
}
