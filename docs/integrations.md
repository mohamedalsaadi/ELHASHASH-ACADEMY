# Integrations: what the site and the apps use, and what only the owner can do

Kept current by the `integration-steward` agent (`.claude/agents/integration-steward.md`). The machine list is
`src/lib/integrations.ts`; a test fails if code reads a setting that is not in it. The owner sees live set or not set at
`/admin/integrations`. A no-secret check of production: `node scripts/integrations-probe.mjs https://dhirwa.ae`.

Last full check: 2026-12-11, from the code and a production probe (`scripts/integrations-probe.mjs`): health ok, Ziina and Resend inbound configured, **RevenueCat webhook not configured (503)**. The probe covers webhook-backed services only; the rest show at `/admin/integrations`.

## The website and the apps are one server
The store apps (Capacitor shells) load the same Next.js server as the website. Neon, Auth, Resend, Blob, VdoCipher, Gemini,
WhatsApp, Turnstile, Sentry and the crons need **nothing extra** for the apps. Their keys live in Vercel and were set during the
website build.

## What the apps add (no API can replace these; Apple and Google require them)
| Need | Mandatory | Owner action | If missing |
|---|---|---|---|
| Apple Developer membership and Play Console account | Yes | Own the accounts, agreements, bank and tax forms | No store release |
| Android upload keystore (`ANDROID_KEYSTORE_B64`, `ANDROID_KEYSTORE_PASSWORD`) | Yes | Exists; the alias and key password are read from it, so `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` are optional | Build is unsigned |
| In-app purchase: RevenueCat keys (`NEXT_PUBLIC_REVENUECAT_*`), `REVENUECAT_WEBHOOK_AUTH`, 54 `dhirwa_tier_*` store products | Only if selling in the apps | RevenueCat account, keys, products (`docs/store-submission.md` section 6) | Apps browse but cannot sell |
| `PLAY_SERVICE_ACCOUNT_JSON`, `ASC_*` | No | Only to automate uploads; otherwise upload by hand | Manual upload |
| Firebase files and `FIREBASE_SERVICE_ACCOUNT` | Push only | Optional | No push |

RevenueCat stays: replacing it with direct StoreKit and Play Billing needs the same Apple and Google credentials plus a new plugin
and receipt code, so it saves the owner nothing.

## Payments
Ziina is the only live web gateway. Stripe stays on test keys behind `STRIPE_ENABLED`; Paymob stays behind `PAYMOB_ENABLED`.
Web checkout is refused inside the apps by design.

## Findings fixed on 2026-12-11
- `DAILY_API_KEY` was dead config (Daily was removed): deleted from `.env.example` and `docs/compliance/processors.md`.
- `.env.example` lacked `RESEND_INBOUND_SECRET`, `TURNSTILE_*`, `UPSTASH_*`, `WHATSAPP_API_*`, `WHATSAPP_*_TEMPLATE`, `NEXT_PUBLIC_APP_*`: added.
- `docs/launch-checklist.md` said Stripe was required, Sentry was not installed and there were no crons: corrected.
- The Android build failed on a wrong `ANDROID_KEY_ALIAS` secret: the workflow now reads the alias from the keystore.

## Open, owner only
- Only if the apps will sell courses: RevenueCat setup and the 54 store products.
- Vercel: `VDOCIPHER_API_SECRET` also in the Preview scope if preview deployments should play video.
