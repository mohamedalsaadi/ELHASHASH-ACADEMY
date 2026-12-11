// The one list of every outside service the site and the store apps use, and which environment variables switch each on.
// The website and the apps are the same server, so one registry covers both. `integrations.test.ts` fails when code reads
// an environment variable that is not listed here, so a new integration cannot slip in unregistered. Values are never read
// out: only "set" or "not set". `scripts/integrations-probe.mjs` and the `integration-steward` agent (`.claude/agents`) use it.

export type Severity = "blocks" | "degrades" | "optional";
export type Surface = "web" | "app" | "both";

export type Integration = {
  id: string;
  name: string;
  /** Every one of these must be set for the integration to be on. */
  required: string[];
  /** Other variables it reads (switches, templates, tuning). Listed so the registry covers every read in `src`. */
  extra?: string[];
  surface: Surface;
  /** How bad it is when off: the site cannot work, a feature is lost, or nothing important happens. */
  severity: Severity;
  /** What happens when it is off. */
  whenOff: string;
  /** What to do when it is off, only if someone has to. */
  action?: string;
  /** Black-box check with no secret: this route answers `unset` when the integration is not configured. */
  probe?: { method: "GET" | "POST"; path: string; unset: number };
};

export const INTEGRATIONS: Integration[] = [
  { id: "database", name: "Neon Postgres", required: ["DATABASE_URL"], extra: ["MIGRATE_DATABASE_URL"], surface: "both", severity: "blocks", whenOff: "The site cannot run." },
  { id: "auth", name: "Auth.js session secret", required: ["AUTH_SECRET"], extra: ["SESSION_RECHECK_MS"], surface: "both", severity: "blocks", whenOff: "Sign-in, codes and unsubscribe links fail." },
  { id: "social", name: "Google and Microsoft sign-in", required: ["AUTH_GOOGLE_ID", "AUTH_GOOGLE_SECRET"], extra: ["AUTH_MICROSOFT_ENTRA_ID_ID", "AUTH_MICROSOFT_ENTRA_ID_SECRET"], surface: "web", severity: "optional", whenOff: "The social buttons are hidden; password sign-in remains. Hidden inside the apps by design." },
  { id: "mail", name: "Resend email", required: ["RESEND_API_KEY", "MAIL_FROM"], surface: "both", severity: "degrades", whenOff: "No email is sent (logged as mail.send)." },
  { id: "mail-inbound", name: "Resend inbound support mail", required: ["RESEND_INBOUND_SECRET"], surface: "web", severity: "optional", whenOff: "Mail to the support address does not become a ticket.", probe: { method: "POST", path: "/api/webhooks/resend-inbound", unset: 503 } },
  { id: "blob", name: "Vercel Blob (uploads)", required: ["BLOB_READ_WRITE_TOKEN"], surface: "both", severity: "degrades", whenOff: "Homework, cover and PDF uploads are refused." },
  { id: "video", name: "VdoCipher (paid video)", required: ["VDOCIPHER_API_SECRET"], extra: ["VDOCIPHER_WHITELIST_HREF"], surface: "both", severity: "blocks", whenOff: "Paid lessons cannot play. Preview deployments need the key in the Preview scope too; the whitelist belongs on Production only." },
  { id: "ziina", name: "Ziina (AED cards, the live gateway)", required: ["ZIINA_API_KEY"], extra: ["ZIINA_ENABLED", "ZIINA_TEST", "ZIINA_MONTHLY_CAP_AED"], surface: "web", severity: "blocks", whenOff: "AED cannot be charged on the website. Not used inside the apps.", probe: { method: "POST", path: "/api/webhooks/ziina", unset: 500 } },
  { id: "paymob", name: "Paymob (Egypt, behind a flag)", required: ["PAYMOB_SECRET_KEY", "PAYMOB_HMAC_SECRET"], extra: ["PAYMOB_ENABLED", "PAYMOB_INTEGRATION_CARD", "PAYMOB_INTEGRATION_WALLET", "PAYMOB_INTEGRATION_KIOSK", "PAYMOB_INTEGRATION_VALU"], surface: "web", severity: "optional", whenOff: "EGP cannot be charged; off by decision (Ziina only)." },
  { id: "stripe", name: "Stripe (behind a flag, test keys only)", required: ["STRIPE_SECRET_KEY", "STRIPE_WEBHOOK_SECRET"], extra: ["STRIPE_ENABLED", "STRIPE_CURRENCIES", "STRICT_CURRENCY"], surface: "web", severity: "optional", whenOff: "No Stripe payments; off by decision. Never switch to live keys without the owner." },
  { id: "iap", name: "RevenueCat (in-app purchase)", required: ["NEXT_PUBLIC_REVENUECAT_APPLE_KEY", "NEXT_PUBLIC_REVENUECAT_GOOGLE_KEY", "REVENUECAT_WEBHOOK_AUTH"], surface: "app", severity: "degrades", whenOff: "The apps can browse but cannot sell a course.", action: "Owner: RevenueCat account, the two public SDK keys, the webhook secret and the 54 store products (docs/store-submission.md section 6).", probe: { method: "POST", path: "/api/webhooks/revenuecat", unset: 503 } },
  { id: "push", name: "Firebase Cloud Messaging (push)", required: ["FIREBASE_SERVICE_ACCOUNT"], surface: "app", severity: "optional", whenOff: "Push notifications are silently off; everything else works." },
  { id: "store-links", name: "Store listing and forced update", required: ["NEXT_PUBLIC_APP_STORE_ID"], extra: ["NEXT_PUBLIC_APP_MIN_VERSION"], surface: "app", severity: "optional", whenOff: "No App Store link and no forced update." },
  { id: "whatsapp", name: "WhatsApp Cloud API", required: ["WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_ACCESS_TOKEN", "WHATSAPP_TEMPLATE"], extra: ["WHATSAPP_GUARDIAN_TEMPLATE", "WHATSAPP_INVITE_TEMPLATE", "WHATSAPP_API_VERSION", "WHATSAPP_API_BASE", "SUPPORT_WHATSAPP"], surface: "both", severity: "optional", whenOff: "WhatsApp sign-in codes and guardian or invite messages are off; the password form remains." },
  { id: "ai", name: "Gemini (AI grading and drafts)", required: ["GEMINI_API_KEY"], extra: ["AI_ENABLED", "AI_MODEL", "COWORKER_MODEL"], surface: "both", severity: "optional", whenOff: "Every AI feature returns nothing; the rest is unaffected." },
  { id: "turnstile", name: "Cloudflare Turnstile (bot check)", required: ["NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY"], surface: "web", severity: "optional", whenOff: "No bot check on signup, contact and /teach." },
  { id: "redis", name: "Upstash or Vercel KV (rate limits)", required: ["UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN"], extra: ["KV_REST_API_URL", "KV_REST_API_TOKEN"], surface: "both", severity: "optional", whenOff: "Rate limits use the database table instead." },
  { id: "sentry", name: "Sentry", required: ["SENTRY_DSN"], surface: "both", severity: "optional", whenOff: "Server errors go only to the SiteLog table." },
  { id: "cron", name: "Cron secret", required: ["CRON_SECRET"], surface: "web", severity: "degrades", whenOff: "Every scheduled job (retention, coworker, digests) answers 401." },
  { id: "coworker", name: "Sentinel (GitHub auto-PR bot)", required: ["GITHUB_COWORKER_TOKEN"], extra: ["COWORKER_ENABLED", "COWORKER_REPO"], surface: "web", severity: "optional", whenOff: "Sentinel only reads and reports; it opens no pull requests." },
  { id: "site", name: "Site identity and gate", required: ["APP_URL"], extra: ["SITE_PASSWORD", "SUPPORT_EMAIL", "SUPPORT_PHONE", "OFFICIAL_CONTACTS"], surface: "both", severity: "degrades", whenOff: "Links and emails fall back to https://dhirwa.ae and the default inbox. SITE_PASSWORD must stay empty in production." },
];

/** Variables the platform sets itself; they are not integrations. */
export const PLATFORM_VARS = ["NODE_ENV", "NEXT_RUNTIME", "VERCEL_ENV", "VERCEL_GIT_COMMIT_SHA"];

/** Every variable the registry knows, for the coverage test. */
export function registeredVars(): Set<string> {
  return new Set([...PLATFORM_VARS, ...INTEGRATIONS.flatMap((i) => [...i.required, ...(i.extra ?? [])])]);
}

/** A variable counts as set when it has a real value: not empty and not the `.env.example` placeholder. */
export function isSet(name: string, env: Record<string, string | undefined> = process.env): boolean {
  const v = (env[name] ?? "").trim();
  return v !== "" && !/placeholder/i.test(v);
}

export type IntegrationStatus = { integration: Integration; on: boolean; missing: string[] };

/** Set or not set, never the value. */
export function integrationStatus(env: Record<string, string | undefined> = process.env): IntegrationStatus[] {
  return INTEGRATIONS.map((integration) => {
    const missing = integration.required.filter((v) => !isSet(v, env));
    return { integration, on: missing.length === 0, missing };
  });
}

/** Integrations that are off and matter: blocking ones always, degrading ones for the surface that needs them. */
export function gaps(status: IntegrationStatus[]): IntegrationStatus[] {
  return status.filter((s) => !s.on && s.integration.severity !== "optional");
}
