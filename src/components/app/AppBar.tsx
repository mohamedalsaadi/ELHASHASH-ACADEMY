"use client";

import { ChevronLeft } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect, useState } from "react";
import { Wordmark } from "@/components/brand/Mark";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { RAIL_QUERY, useMedia } from "./useMedia";

/**
 * The store apps' top bar: the mark on a tab's root screen, a back button on every screen below it.
 * The screen's own h1 is the big title; once it scrolls under the bar, its text appears small in the bar (iOS-style).
 */
export function AppBar({ roots, backLabel }: { roots: string[]; backLabel: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const locale = useLocale();
  const isRoot = roots.includes(pathname);
  const [title, setTitle] = useState("");
  const [showTitle, setShowTitle] = useState(false);
  const [hidden, setHidden] = useState(false);
  const railLayout = useMedia(RAIL_QUERY);

  useEffect(() => {
    const main = document.getElementById("main-content");
    if (!main) return;
    let io: IntersectionObserver | null = null;
    let current: Element | null = null;
    const watch = () => {
      const h1 = main.querySelector("h1");
      if (h1 === current) return;
      current = h1;
      io?.disconnect();
      setTitle(h1?.textContent?.trim() ?? "");
      setShowTitle(false);
      if (!h1) return;
      io = new IntersectionObserver(([e]) => setShowTitle(!e.isIntersecting), { rootMargin: "-56px 0px 0px 0px" });
      io.observe(h1);
    };
    watch();
    // A screen can stream in after the route changes (loading skeleton first), so look again when the content does.
    const mo = new MutationObserver(watch);
    mo.observe(main, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io?.disconnect();
    };
  }, [pathname]);

  // Like a native app: the bar slides away while reading down and comes back on the first move up. It stays put next to the
  // rail (tablets and open folds) and while a sheet or popup is open.
  useEffect(() => {
    let last = window.scrollY;
    let frame = 0;
    const railShown = () => {
      const rail = document.querySelector(".app-rail");
      return !!rail && getComputedStyle(rail).display !== "none";
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const y = window.scrollY;
        if (y < 56 || railShown() || document.querySelector("dialog[open]")) setHidden(false);
        else if (y > last + 4) setHidden(true);
        else if (y < last - 4) setHidden(false);
        last = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  // A new screen, or folding / unfolding / rotating into another layout, always starts with the bar showing.
  useEffect(() => setHidden(false), [pathname, railLayout]);

  function back() {
    // Opened straight on an inner screen (a notification, a shared link): there is no history to go back to.
    if (window.history.length > 1) router.back();
    else router.push(roots[0] ?? "/");
  }

  return (
    <header data-hidden={hidden || undefined} className="app-bar glass sticky top-0 z-30 border-b border-hairline/60 pt-[env(safe-area-inset-top)] print:hidden">
      <div className="grid h-14 grid-cols-[3rem_1fr_3rem] items-center px-1">
        {isRoot ? (
          <Link href={roots[0] ?? "/"} className="col-span-2 flex min-h-11 items-center px-3 text-ink">
            <Wordmark locale={locale} headerMark className="text-[1.3rem]" />
          </Link>
        ) : (
          <>
            <button type="button" onClick={back} aria-label={backLabel} className="grid size-11 place-items-center rounded-full text-ink transition-colors duration-(--dur-fast) ease-(--ease-out) active:bg-raised">
              <ChevronLeft aria-hidden="true" className="size-6 rtl:-scale-x-100" strokeWidth={1.75} />
            </button>
            {/* The brand sits in the bar until the screen's own title scrolls under it; then the title takes its place. */}
            <div aria-hidden="true" className="relative grid min-w-0 place-items-center">
              <span className={`col-start-1 row-start-1 transition-opacity duration-(--dur-fast) ease-(--ease-out) ${showTitle ? "opacity-0" : "opacity-100"}`}>
                <Wordmark locale={locale} className="text-[1.15rem]" />
              </span>
              <p className={`col-start-1 row-start-1 max-w-full truncate text-center font-display text-body font-semibold transition-opacity duration-(--dur-fast) ease-(--ease-out) ${showTitle ? "opacity-100" : "opacity-0"}`}>
                {title}
              </p>
            </div>
          </>
        )}
      </div>
    </header>
  );
}
