"use client";

import { usePathname } from "@/i18n/navigation";

// The catalogue (country, grade, subject, course) and /teach: a band of sky at the top of the page that fades into
// the ground. The home page draws its own sky behind the hero, ended by the ridge. Lessons, checkout and the back
// offices stay calm. Pure CSS (brand.css): nothing to load, nothing moves.
const SHOWS = /^\/(?:courses(?:\/c\/[^/]+(?:\/[^/]+){0,2})?\/?$|courses\/[^/]+\/?$|teach\/?$)/;

export function MarketingBackdrop() {
  return SHOWS.test(usePathname()) ? <div aria-hidden="true" className="sky sky-band" /> : null;
}
