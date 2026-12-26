import { join } from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

// HSTS belongs on the real origin only: pinning http://localhost in a dev browser is a nuisance to undo.
const isProduction = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Client router cache: a visited page is reused for 30 s and a prefetched one for 60 s (Next 15 defaults to 0 and 5 min). Server
  // actions that call revalidatePath still clear it, so a change a person makes shows at once.
  experimental: { staleTimes: { dynamic: 30, static: 60 } },
  // Covers are private blobs behind /api/covers; the optimizer resizes them to the card or page and caches the result.
  images: { localPatterns: [{ pathname: "/api/covers/**" }, { pathname: "/flags/**" }] },
  // Pages that kept the old state after a saved form: see the loader.
  webpack: (config) => {
    config.module.rules.push({ test: /react-dom-client\.production\.js$/, loader: join(process.cwd(), "scripts/react-ping-fix.cjs") });
    return config;
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
          ...(isProduction
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" }]
            : []),
          // Camera, microphone and screen sharing are not granted to anyone: live lectures open an
          // external meeting, so this page never needs them.
          { key: "Permissions-Policy", value: "camera=(), microphone=(), display-capture=(), payment=(), usb=(), geolocation=()" },
          // The Content-Security-Policy is set per request in src/middleware.ts, where the
          // development server's needs can differ from production's.
        ],
      },
    ];
  },
};

export default createNextIntlPlugin()(nextConfig);
