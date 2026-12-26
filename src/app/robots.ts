import type { MetadataRoute } from "next";
import { routing } from "@/i18n/routing";
import { siteUrl } from "@/lib/seo";

const CLOSED = [
  "admin",
  "dashboard",
  "teacher",
  "parent",
  "checkout",
  "orders",
  "account",
  "notifications",
  "live",
  "signin",
  "signup",
  "forgot",
  "reset",
  "verify",
  "offline",
  "me",
  "review",
  "invite",
];

/** A rule matches every address that starts with it, so each area starts at its language: a leading wildcard would also catch a course called "medicine" under "me". */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // The longer rule wins, so the public teacher pages stay open although they start like the closed teacher area.
        allow: ["/", ...routing.locales.map((l) => `/${l}/teachers/`)],
        disallow: [...routing.locales.flatMap((l) => CLOSED.map((area) => `/${l}/${area}`)), "/api"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
