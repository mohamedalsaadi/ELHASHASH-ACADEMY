"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { MotionPathPlugin } from "gsap/MotionPathPlugin";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useId, useRef } from "react";

gsap.registerPlugin(ScrollTrigger, MotionPathPlugin, useGSAP);

// One ridge, drawn like the logo's outer ridge: two shoulders closing in on one peak at the centre.
// A 1440 x 360 grid. The svg keeps its 4:1 shape and is clipped at the sides on a narrow screen, so the peak
// stays in the middle and the gold point stays a circle.
const RIDGE =
  "M0 306C140 300 240 268 340 262C430 257 470 240 540 196C610 152 660 78 720 70C780 78 830 152 900 196C970 240 1010 262 1100 268C1200 275 1300 300 1440 306";
const FOOT = { x: 540, y: 196 };
const SUN = { x: 720, y: 30 };
// The start-side slope from the shoulder to the peak, then clear of it: the point rises like the sun.
const CLIMB = `M${FOOT.x} ${FOOT.y}C610 152 660 78 720 70L${SUN.x} ${SUN.y}`;

/**
 * The ridge line and the gold point.
 *
 * "climb" (home hero): the point rests on the slope, and scrolling the first screen moves it up and over the peak
 * while the sky warms. Scroll stays native.
 * "summit" (the last section): the point is already up; the line draws once as the section arrives.
 *
 * Without JS the climb rests at its first frame and the summit at its last. Reduced motion shows the last frame of
 * both (brand.css).
 */
export function Ridge({ variant }: { variant: "climb" | "summit" }) {
  const root = useRef<HTMLDivElement>(null);
  const glowId = useId();
  const climb = variant === "climb";

  useGSAP(
    () => {
      const el = root.current!;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const sun = el.querySelector("[data-sun]");
        const glow = el.querySelector("[data-glow]");
        if (climb) {
          const path = el.querySelector<SVGPathElement>("[data-climb]")!;
          gsap
            .timeline({ defaults: { ease: "none" }, scrollTrigger: { start: 0, end: () => window.innerHeight * 0.55, scrub: 0.6, invalidateOnRefresh: true } })
            .to(sun, { motionPath: { path, align: path, alignOrigin: [0.5, 0.5] } }, 0)
            .to(glow, { opacity: 1 }, 0)
            .to(el.closest("section")?.querySelector(".sky-dawn") ?? null, { opacity: 1 }, 0);
        } else {
          gsap
            .timeline({ scrollTrigger: { trigger: el, start: "top 80%", once: true } })
            .from(el.querySelector("[data-line]"), { strokeDashoffset: 1, duration: 1.6, ease: "power2.inOut" }, 0)
            .from(sun, { y: 70, autoAlpha: 0, duration: 1.4, ease: "power3.out" }, 0.5)
            .from(glow, { opacity: 0, duration: 1.8, ease: "power2.out" }, 0.6);
        }
      });
      return () => mm.revert();
    },
    { scope: root },
  );

  return (
    <div ref={root} aria-hidden="true" className={`ridge flex justify-center overflow-x-clip ${climb ? "ridge-climb" : ""}`}>
      <svg viewBox="0 0 1440 360" fill="none" className="aspect-[4/1] w-[max(100%,52rem)] max-w-none shrink-0 overflow-visible rtl:-scale-x-100">
        <defs>
          <radialGradient id={glowId}>
            <stop offset="0" stopColor="var(--color-summit)" stopOpacity=".55" />
            <stop offset=".45" stopColor="var(--color-summit)" stopOpacity=".16" />
            <stop offset="1" stopColor="var(--color-summit)" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* Behind the land, so the ridge cuts the light the way a hill cuts a sunrise. */}
        <circle data-glow="" cx={SUN.x} cy={70} r={210} fill={`url(#${glowId})`} opacity={climb ? 0 : 1} />
        <path d={`${RIDGE}V360H0Z`} fill="var(--color-ground)" />
        <path data-line="" d={RIDGE} pathLength={1} strokeDasharray="1 1" stroke="var(--color-ink)" strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinecap="round" />
        {climb && <path data-climb="" d={CLIMB} />}
        <circle data-sun="" cx={climb ? FOOT.x : SUN.x} cy={climb ? FOOT.y : SUN.y} r={10} className="fill-summit" />
      </svg>
    </div>
  );
}
