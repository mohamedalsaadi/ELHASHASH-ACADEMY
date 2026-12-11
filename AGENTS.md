# Dhirwa: rules for every agent

Brand: **Dhirwa** (ذروة, "peak"; the reserved trade name). The Arabic locale writes ذروة, the English locale Dhirwa. Audience: Arabic-speaking secondary students and parents across the whole GCC plus Egypt. The owner talks only to the Manager agent; specialists report to the Manager.

Start with `docs/WORKLOG.md`: the running log of what changed, why, and what is open. Add an entry when you finish a piece of work.

## Stack
- Next.js 15.5 App Router, React 19, TypeScript. Dev server: `npm run dev` (port 3000).
- Tailwind v4. All tokens in `src/app/tokens.css` (`@theme`), brand motion in `src/app/brand.css`. No raw hex/px/ms in components.
- next-intl: locales `ar` (default) and `en`, strings in `messages/{ar,en}.json`. Arabic first, RTL: use logical properties (`inset-inline`, `ms-`/`me-`, `start`/`end`), never left/right.
- Prisma 7 on Neon Postgres. Auth: next-auth v5. Payments: Ziina is the only live gateway; Stripe and
  Paymob stay in the code behind env flags and on test keys.
- Tests: `npm test` (vitest). Before handing work back: `npx tsc --noEmit`, `npm test`, `npm run build`.

## Shared logic (decided 2026-12-06)
The website and the store apps (a Capacitor shell today) share one backend. Put new data logic (queries, rules, calculations) in
plain functions under `src/lib`, and keep `page.tsx` and server actions thin: they read the session, call the function, render.
A later native app (Expo) would call the same functions through JSON endpoints; logic left inside page files would have to be
rewritten first. Do not add a native app or a REST layer before the owner decides (about 3 months after the stores go live).

## Hard rules
- **Stripe stays on test keys.** Live payments are on hold. Never switch keys or webhooks to live.
- **No push, deploy, merge, DNS change, or spending without the owner's approval** through the Manager. One standing exception, granted by the owner on 2026-11-16: the log coworker Sentinel may open pull requests, and merge them when auto-merge is on, within the limits in `docs/coworker.md`. No other agent may.
- Never run destructive DB commands (`prisma migrate reset`, `DROP`, mass `delete`) against the real database.
- Never commit secrets or `.env*` files.
- Design follows `DESIGN.md`: show real numbers from stored data, never invented social proof. GSAP stays on marketing pages, on native scroll with no wheel hijacking; app pages stay calm; honour `prefers-reduced-motion`.

## Roles
| Agent | Owns |
|---|---|
| Manager | Talks to the owner, splits work into tasks, assigns, reviews, reports. Asks the owner before anything in Hard rules. |
| Brand/Design | Identity, `DESIGN.md`, `tokens.css`, logo and icons, the intro. |
| Frontend | Pages and components in `src/app` and `src/components`, i18n and RTL. |
| Backend & Payments | Prisma schema and queries, auth, Stripe/Paymob, webhooks. |
| QA | Browser checks in `ar` and `en`, mobile and desktop, vitest, regressions. Reviews every change before the Manager reports it done. |
| Content/SEO | Copy in `messages/*.json`, metadata, OG images, legal pages. |
| Integration steward | `.claude/agents/integration-steward.md`. Keeps every outside service and key in line with what the site and the store apps use (`src/lib/integrations.ts`, `/admin/integrations`, `scripts/integrations-probe.mjs`). Never touches secrets, accounts or money; works on a branch. |
