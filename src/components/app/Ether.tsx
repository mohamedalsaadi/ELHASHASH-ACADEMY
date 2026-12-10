import { RIDGE_H, RIDGE_LAYERS, RIDGE_W } from "@/components/motion/ridges";

/**
 * The welcome's living map: the brand's ridgelines drifting slower than a breath, and the gold summit point at the foot
 * of them. The drift is CSS (off the main thread); the climb (layers sinking, the point rising to the peak as the visitor
 * swipes) is written by Onboarding onto the elements marked data-climb-*. Complete at rest; still under reduced motion.
 */
export function Ether() {
  return (
    <div aria-hidden="true" className="ether pointer-events-none absolute inset-0 overflow-hidden">
      {RIDGE_LAYERS.map((l, i) => (
        <div key={l.seed} data-climb-layer={i} className="absolute inset-x-0 bottom-0 h-[58%]">
          <div className={`ether-drift ether-drift-${i} absolute inset-y-0 -inset-s-[15%] w-[130%]`} style={{ opacity: l.opacity }}>
            <svg viewBox={`0 0 ${RIDGE_W} ${RIDGE_H}`} preserveAspectRatio="none" className="size-full" fill="none">
              {l.paths.map((d, n) => (
                <path key={n} d={d} stroke="var(--color-contour-2)" strokeWidth={1.25} vectorEffect="non-scaling-stroke" opacity={1 - n * 0.28} />
              ))}
            </svg>
          </div>
        </div>
      ))}
      <div data-climb-summit="" className="ether-summit absolute top-[72%] inset-s-[18%]">
        <span className="ether-dot block size-2.5 rounded-full bg-summit" />
      </div>
    </div>
  );
}
