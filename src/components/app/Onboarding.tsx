"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { climbFrame, pageAt, swipeProgress } from "./climb";
import { Ether } from "./Ether";
import { haptic, hapticSuccess } from "./native";

export type OnboardPage = { key: string; title: string; body: string; visual: ReactNode; extra?: ReactNode };

type Props = {
  pages: OnboardPage[];
  rtl: boolean;
  labels: { region: string; next: string; pages: string[]; signUp: string; signIn: string; browse: string };
};

/**
 * The apps' front door for anyone not signed in: a three-page story over the living ridge map, where the swipe is the
 * climb. The visitor's finger drives everything (native scroll-snap, so the momentum is the platform's own); nothing
 * advances by itself. "Create account" and "Sign in" stay on every page, so the story never stands in the way.
 */
export function Onboarding({ pages, rtl, labels }: Props) {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const last = pages.length - 1;

  useEffect(() => {
    const el = root.current;
    const tr = track.current;
    if (!el || !tr) return;
    // Visuals hide until their page arrives only once this script runs: without it, everything simply shows.
    el.dataset.ready = "";
    const layers = [...el.querySelectorAll<HTMLElement>("[data-climb-layer]")];
    const summit = el.querySelector<HTMLElement>("[data-climb-summit]");
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let current = 0;
    let peaked = false;
    let frame = 0;
    // Sizes change only on resize; reading them every frame would force layout during the swipe.
    let w = el.clientWidth;
    let h = el.clientHeight;
    let span = tr.scrollWidth - tr.clientWidth;
    const measure = () => {
      w = el.clientWidth;
      h = el.clientHeight;
      span = tr.scrollWidth - tr.clientWidth;
    };

    const paint = () => {
      frame = 0;
      const progress = swipeProgress(tr.scrollLeft, span + w, w);
      const page = pageAt(progress, pages.length);
      if (page !== current) {
        current = page;
        setActive(page);
        haptic();
      }
      // Reduced motion: no parallax travel with the finger; the scene simply stands at each page's height.
      const f = climbFrame(still.matches ? page / Math.max(1, pages.length - 1) : progress, w, h, rtl);
      layers.forEach((layer, n) => {
        layer.style.transform = `translate3d(0, ${f.layers[n] ?? 0}px, 0)`;
      });
      if (summit) summit.style.transform = `translate3d(${f.summit.x}px, ${f.summit.y}px, 0)`;
      if (f.peak && !peaked) {
        peaked = true;
        el.dataset.peak = "";
        hapticSuccess();
      }
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const resize = () => {
      measure();
      schedule();
    };
    const visibility = () => {
      if (document.hidden) el.dataset.paused = "";
      else delete el.dataset.paused;
    };

    paint();
    tr.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      cancelAnimationFrame(frame);
      tr.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", resize);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [pages.length, rtl]);

  function goTo(page: number) {
    const tr = track.current;
    if (!tr) return;
    const target = Math.min(last, Math.max(0, page));
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    tr.scrollTo({ left: (rtl ? -1 : 1) * target * tr.clientWidth, behavior: smooth ? "smooth" : "auto" });
  }

  function onKey(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    const forward = (e.key === "ArrowLeft") === rtl;
    goTo(active + (forward ? 1 : -1));
  }

  const Next = rtl ? ArrowLeft : ArrowRight;

  return (
    <main ref={root} className="onboard" aria-label={labels.region}>
      <Ether />

      <div className="onboard-top">
        <Link href="/courses" className="link-tap inline-flex min-h-11 items-center px-3 text-small font-medium text-ink-muted">
          {labels.browse}
        </Link>
      </div>

      <div ref={track} className="onboard-track" tabIndex={0} role="region" aria-roledescription="carousel" aria-label={labels.region} onKeyDown={onKey}>
        {pages.map((pg, i) => (
          <section
            key={pg.key}
            className="onboard-page"
            role="group"
            aria-roledescription="slide"
            aria-label={labels.pages[i]}
            data-active={i === active ? "" : undefined}
          >
            <div className="onboard-visual">{pg.visual}</div>
            <div className={`onboard-copy${i === 0 ? " as-hero-copy" : ""}`}>
              {i === 0 ? (
                <h1 className="font-display text-h1 font-bold text-balance" style={{ "--i": 0 } as React.CSSProperties}>
                  {pg.title}
                </h1>
              ) : (
                <h2 className="font-display text-h1 font-bold text-balance">{pg.title}</h2>
              )}
              <p className="text-ink-muted text-pretty" style={{ "--i": 1 } as React.CSSProperties}>
                {pg.body}
              </p>
              {pg.extra && <div style={{ "--i": 2 } as React.CSSProperties}>{pg.extra}</div>}
            </div>
          </section>
        ))}
      </div>

      <div className="onboard-foot as-hero-copy">
        <div className="flex items-center justify-between" style={{ "--i": 3 } as React.CSSProperties}>
          <div className="flex items-center" role="group" aria-label={labels.region}>
            {pages.map((pg, i) => (
              <button
                key={pg.key}
                type="button"
                onClick={() => goTo(i)}
                aria-label={labels.pages[i]}
                aria-current={i === active ? "step" : undefined}
                className="onboard-dot grid size-11 place-items-center"
              >
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => goTo(active + 1)}
            aria-label={labels.next}
            className={`grid size-11 place-items-center rounded-full bg-raised text-ink transition-opacity duration-(--dur-base) ease-(--ease-out) active:opacity-70 ${active === last ? "invisible" : ""}`}
          >
            <Next aria-hidden="true" className="size-5" strokeWidth={2} />
          </button>
        </div>
        <div className="onboard-ctas" style={{ "--i": 4 } as React.CSSProperties}>
          <Link href="/signup" className="btn btn-primary w-full">
            {labels.signUp}
          </Link>
          <Link href="/signin" className="btn btn-outline w-full">
            {labels.signIn}
          </Link>
        </div>
      </div>
    </main>
  );
}
