# Work log

Read this first if you are an agent picking up the project. Newest entry on top. Each entry says what changed,
why, where, and what is still open. Rules in `AGENTS.md` and design in `DESIGN.md` still win over anything here.
Git history has the rest (`git log --oneline`).

## Standing facts

- **Brand:** Dhirwa (ذروة, "the peak"), since 2026-11-02, when the owner reserved the trade name. Sabboura was
  dropped the same day (a Dubai "Saboura" and an existing trademark). Identity in DESIGN.md §0 and
  `docs/brand/dhirwa-dna.json`. `dhirwa.ae` is live, with its DNS on Vercel; `APP_URL`, `MAIL_FROM` and callbacks point at it.
- **Live site:** https://dhirwa.ae, public. `SITE_PASSWORD` is empty, so the pre-launch gate in
  `src/middleware.ts` is off.
- **Payments (owner decision, 2026-11-02): Ziina only.**
  - `activeGateway` in `src/lib/gateway.ts` returns Ziina for AED and nothing else. Stripe and Paymob code stays but is
    hidden until the owner allows it: `STRIPE_ENABLED=1` / `PAYMOB_ENABLED=1`. With no gateway, checkout says payment
    is not open yet and the API answers `payments_unavailable`.
  - Stripe stays on test keys (AGENTS.md).
  - Ziina (`src/lib/ziina.ts`, `/api/webhooks/ziina`) takes money only once `ZIINA_API_KEY` is set in Vercel and the
    webhook `https://<domain>/api/webhooks/ziina` is registered. Keep `ZIINA_TEST=0` in production.
  - Bank transfer is gone (see the entry below). Do not bring it back without the owner.
- **Marketplace stage, until the end of 2026:**
  - Teachers publish their own courses, sessions, prices and cover picture per country, grade and subject.
  - The old plan ideas (monthly plan, "ways to learn") are hidden, not deleted.
  - Migrations stay additive. Keep the `2027-full-release` tag (`f0bf453`).

## 2026-12-31: the shelf and the home page say what is true today

- **Why:** the owner approved six small fixes. Both UAE courses had nothing on sale, yet the site called them "available" and "new".
- **Not on sale:** `notOnSale()` in `src/lib/catalog.ts` is the one rule (no SKU of any kind on sale, and something locked). It is used by the course card, the subject tiles, the grade tiles and the subject page, which then offers "Tell me when it opens".
- **Order of subjects on a grade page:** on sale, then not on sale, then "coming soon". The owner's order holds inside each.
- **Top bar (`NewsBanner.tsx`):** a course is news for 45 days and only while it can be bought. With no news it says Term 2 courses are coming, until 1 April 2027 (`TERM_2_UNTIL`).
- **Invite-a-friend window:** only for people with an account. It moved from the public home to `/me`, and never shows in the store apps. The admin switch still rules it.
- **Home page:** names the active countries from the database instead of "Egypt and the Gulf", and shows its numbers from 10 published courses on (`STATS_FROM`).

## 2026-12-31: sign-up in two steps, and "Tell me when it opens"

- **Why:** the owner asked for an easy sign-up that collects the rest afterwards and does not let anyone continue without it. The old form had 10 fields. Subjects marked "coming soon" were dead ends.
- **Step one (`/signup`):** Google, or a phone or an email with a password. **Step two (`/complete-profile`):** student or parent, name, phone, country and grade, birth date, the guardian where the country's age rule needs one, and the consent tick. An email is offered to someone who joined by phone. A parent gives a name and a phone.
- **The block:** `User.profilePending` is true for new password and Google accounts only; older accounts are never stopped. The session token carries it and `src/middleware.ts` acts on it, in one place. What stays open is the list in `src/lib/pending.ts`. The form ends the block at once with `refreshSession()` (`src/auth.ts`). A browser whose session is older, because the form was finished on another device, renews itself through `Resume.tsx`.
- **Under 13:** the details form turns the account into a parent account. A Google user under 13 used to be stuck there.
- **Nothing is confirmed about other accounts:** step one gives the same kind of answer for a phone or an email in use. Step two does say that a number is taken, so one account gets 20 tries an hour.
- **WhatsApp code sign-up (`OtpFlow.tsx`)** is unchanged and still off.
- **No text or WhatsApp messages can be sent yet**, so nothing here depends on them. While `whatsappEnabled()` is false the guardian's email is mandatory and the form says the approval link goes there; it may not be the student's own address. An account with only a phone cannot reset its password by itself: the form says so, `/forgot` points to contact, and the owner can set a temporary password on the student's page in `/admin/subscribers`.
- **"Tell me when it opens":** `SubjectInterest`, one row per student, grade and subject. The button is on a subject with no course and on a course with nothing to buy. `/admin/subscribers` lists how many wait for each. Nothing is sent automatically: the owner uses the invite tool on that page, which now leaves out accounts whose details are missing.
- **Numbers to watch:** `profile_viewed` and `profile_completed`, on `/admin/funnel` and, with the drop between steps, `/admin/analytics`. If many stop at step two, shorten it.
- **Migration:** `20261231150000_easy_signup`, additive.
- **Not testable here:** a real Google sign-up. Try one by hand after it is live.

## 2026-12-26: payments, codes and accounts hold under simultaneous requests

- **Why:** the owner approved the "money and accounts" part of the report. Twelve findings, one commit each, on `claude/money-accounts`. No migration, no new setting, no new scheduled job.
- **Orders:** a refunded order stays refunded, for every gateway. A discount code is held by an unpaid order, checked under a lock on the code when the order is created (`claimCoupon`). A payment link made with a code closes after an hour, and the same cart leads back to the same link. Closing an account waits while a payment is under way.
- **Limits:** `takeAttempt` in `src/lib/rate-limit.ts` checks and records in one step. Use it, not `isLimited` with `recordAttempt`, where a limit guards a short code or an outgoing message. It is used for the parent link code, sign-up, the "you have an account" mail and the guardian link.
- **Accounts:** a guardian's number is compared however it was typed and kept with its country code. Changing the email ends the links sent to the old one.
- **Nightly job (`/api/cron/retention`):** also asks Ziina about unsettled orders (`src/lib/reconcile.ts`), closes unpaid ones whose time is over, and issues missing credit notes. The first run goes through all older open orders.
- **Guardian link:** the student can send it again from the account and checkout pages, three times a day. A failed send is logged for the owner.
- **Support mail:** a message about personal data goes to a person without an AI draft, by its words as well as its topic.
- **New log lines for the owner:** `payment.after_refund`, `payment.closed_account`, `payment.recovered`, `payment.credit_note`, `payment.link_expiry`, `guardian.send`.
- **Database tests:** `npm run test:db` runs `dbtests/` with vitest on a throwaway Postgres, also in CI. That is the place for anything about two requests arriving together.
- **Checks:** `tsc`, lint, 804 unit tests, 51 database tests and the build pass. All eight browser halves pass on production builds with retries off, 8 to 11 minutes each. Ziina, email and WhatsApp were stand-ins, so the closing time on a payment link has not been tried with the real Ziina.

## 2026-12-26: browser tests wait until a page is ready

- **Why:** run 51899720371 had three red halves from two tests, `pdf-autosave.spec.ts` and `teacher-coupons.spec.ts:45`. Both acted between the page's load and the moment React takes it over. A slow machine makes that gap longer.
- **Proven here by holding React back:** a PDF chosen in the gap is never sent. An option added to the course list in the gap makes React rebuild the form, so the code was made for the teacher's own course and the refusal was never tested.
- **Fix:** every page a test opens goes through `steady()` in `e2e/fixtures.ts`, which waits for React after `goto`, `reload` and `waitForURL`. `test`'s own page does already; a page from `browser.newContext()` must be wrapped, and lint refuses one that is not. The coupon test also checks that the other teacher's course was really sent.
- **To reproduce a slow CI machine:** `E2E_SLOW=1 CI=1 npm run e2e -- --project=ar-phone --shard=1/2`.
- **Checks:** all eight halves pass on production builds with retries off, twice: slowed down (18 to 22 minutes each) and at normal speed (7 to 8 minutes). `tsc`, lint and 798 unit tests pass. No app code changed.

## 2026-12-26: first full CI run was red, both causes fixed

- **Why:** pull request 1 (run 51890349696) had six green halves. `en-desktop` 2/2 ran into the time limit and `ar-phone` 2/2 failed one test.
- **Time limit:** `next dev` left one of its own JSON files broken for good, so every page answered 500. The browser tests now run on `next build` and `next start` in CI, which is also what visitors get. Local runs keep `next dev`; `CI=1 npm run e2e` gives the CI setup.
- **Tests corrected for it:** `suggest.spec.ts` matched Next's own alert element; `reset.spec.ts` signed out while the page was still loading, which set the session cookie again.
- **Question form on narrow phones:** a real fault. The answer boxes kept a text box's built-in width, so the page was 411px wide on a 360px phone (`w-full min-w-0` fixes it). In CI, with Linux fonts, the page was probably past 412px too, and the tap on a right-answer box missed. A text box in a flex row needs `w-full min-w-0`, not only `flex-1`. 58 signed-in pages were checked at 360px in Arabic: only the two with this form were too wide.
- **Subscribers list:** a deleted account's link was 26px high, now 44px.
- **Checks:** all eight halves pass on a production build, first try, 8 to 9 minutes each with the build. `tsc`, lint, 798 unit tests and the build pass. CI's Linux fonts can only be checked by the next CI run.

## 2026-12-26: five problems from the report fixed

- **Why:** the owner approved fixing the first five problems found by the simulation. One commit each, on `claude/brave-haibt-32e5b6`, with `main` (`ed87278`) merged in first.
- **Marking homework:** both buttons were refused every time. A hidden field named `id` hid the form's own id, so React lost which button was pressed. It is now `submissionId`. A refused mark keeps the typed comment, and an empty mark is refused instead of being saved as 0. Do not name a field `id` in a form with more than one submit button.
- **Parent sign-up with a password:** the form sends an empty birth date for a parent and the check refused it. Empty now counts as missing, in the phone sign-up too. The age rules and the optional email are unchanged.
- **Redoing returned homework:** the page asked for "Allow resubmission", the action did not. Both now use `canHandIn` in `src/lib/assignments.ts`.
- **`robots.txt`:** the rule for the private teacher area also matched `/teachers/<id>`. Rules now start at the language, and `robots.test.ts` lists every page folder as open or closed, so a new folder must be put on one side. No other public page was blocked.
- **Page kept the old state after a saved form (open since 7 November):** a React bug, not ours. When data arrives while React is rendering, the wake-up is lost (facebook/react #35821, fixed in #36134). Next 15.5 bundles the old React, 15.5.31 included; 16.3.0 has the fix. `scripts/react-ping-fix.cjs` applies that one line at build time through `next.config.ts`, and stops the build if React changes. Delete both on the upgrade to Next 16.3 or later. It works in webpack builds only.
- **Measured** on production builds, parent consent and country picker, `ar` and `en`, 400 tries each: 31 stuck without the fix, each with a lost wake-up counted in React; 0 with it, although the same moment came up 90 times.
- **Checks:** `tsc`, lint, 798 unit tests and `npm run build` pass, and the built React chunk holds the fix. The affected browser tests pass in all four projects. The whole suite on a production build failed 13 tests in `ar-desktop` and 12 in `en-phone` before, 3 and 4 after. Of those, the kept comment (React does not call `onReset` for its own reset, so the form uses a native listener) and the upload test (it chose the file before the page had loaded) were corrected and pass again. The rest are not from these fixes: the reset and suggestion-box tests are too loose for a production build, and the link of a deleted account on `/admin/subscribers` is under 44px. CI runs `next dev`, where these three pass.

## 2026-12-26: browser tests green, whole flows simulated, the 144 old findings checked

- **Why:** the split CI run would have finished red, and the owner asked for every open issue to be found by simulation, reported first and fixed after he picks.
- **Tests fixed:** `teacher-coupons` expects `TEACHER` funding. `app-onboarding` measures the page box: `scrollbar-gutter: stable` keeps 15px on desktop that `clientWidth` still counts. `fixtures.ts` retries the one 500 `next dev` causes when it reads its own half-written manifest ("Unexpected end of JSON input"); any other 500 still fails.
- **Sentinel:** `summariseChecks` ignores a cancelled check only when another run of the same check replaced it, so a timed-out job no longer reads as green.
- **New tests:** `e2e/flows.spec.ts` (payment to refund, failed and wrong amounts, written and timed exams, a second child, private downloads) with a stand-in for Ziina that runs only inside the test server (`e2e/ziina-stub.cjs`), and 22 more pages in `signed-in-ui.spec.ts`.
- **Old findings:** all 144 unverified findings from 14 November now have a verdict: 137 real (108 of them small), 6 already fixed, 1 not a bug. The details are not in this public repository; the owner has the report.
- **Checks:** `tsc`, lint, 793 unit tests and the build pass. All eight browser halves pass here, 20 to 26 minutes each. In the first full run one half failed and four needed a retry: `next dev`'s own 500 also hits reloads and second windows, and the payouts test ran out of time. After that fix (`03640f6`) those five passed first time; the other three were not run again.
- **Open:** the first five problems are fixed, see the entry above; the rest of the report waits for the owner. The weekly restore drill stops at its missing-settings exit; the owner needs to add `NEON_API_KEY` and `NEON_PROJECT_ID` in GitHub. The proof for CI is a real run after an approved push.

## 2026-12-25: the CI browser tests finish again (split into eight jobs)

- **Why:** the `e2e` job has given no pass or fail since 13 November. GitHub cancelled it at its 45-minute limit on every push, and a cancelled job skips the report upload.
- **Cause:** too much serial work, not a hang. The suite grew from 100 tests (14.8 and 18.3 min, green, early November) to 629, all in one job with one worker. The last run that finished (12 November) took 36.4 min. At the green runs' 9 to 11 s per test, 629 tests need about 93 to 115 min. First compiles in `next dev` add to it (37 s for the first test on a cold start) but are not the main cost.
- **What:** `.github/workflows/ci.yml` runs one job per Playwright project and half (`--project=X --shard=N/2`). Each job has its own machine, database and server; still one worker. No spec is skipped and the 45-minute limit is unchanged. The one `shots` test is on demand (`APP_SHOTS=1`) and always skipped in CI, so it has no job. To run one job by hand: `npm run e2e -- --project=ar-phone --shard=1/2`.
- **Checks:** all eight halves run locally on fresh databases, two at a time: 12 to 18 min each. The halves of each project hold its 157 tests exactly once. `tsc`, lint, 792 unit tests and the build pass. Expected in CI: about 13 to 20 min per job, from the CI rate plus setup. The real proof is a CI run after the owner approves a push.
- **Then:** the two failing specs, the flaky one and the Sentinel rule were fixed on 26 December, see the entry above.

## 2026-12-24: `/teach` sells the platform, and applications keep their ad tag

- **Why:** the owner's tutor reels (T1 to T3) send UAE teachers to `/teach?src=ig-tutor-1|2|3` before Term 2 (4 January). The page was a bare form: none of the promised benefits, and no record of the reel.
- **Page:** `teach/page.tsx` is now a marketing page: the headline from reel 2, the moving student name on a sample video, three cards (record once, every message in its place, who has been away for seven days), four launch steps, then the same form with the UAE permit note. Sample screens are in `teach/TeachPanels.tsx`, each marked as an example. No prices or share percentage (owner rule for tutor marketing). The Term 2 line turns itself off on 4 January 2027.
- **Source:** `TeacherApplication.src` (migration `20261224120000_teacher_application_src`, one nullable column) is filled from the `dh_src` cookie and shown on the application card in `/admin/teachers`. `currentSrc` now cleans the cookie value before anyone stores it.
- **Form:** a failed send used to empty every field, because React resets a form after its action. It now keeps what was typed. Countries are marked as required.
- **Stuck "sending" fixed (was live, `/signup` too):** the middleware set the `dh_src` cookie on every request with `?src=`, form posts included. A cookie on a server action's answer makes Next refresh the page, and in a production build the second send then never finished on screen. Measured on `/teach` after one corrected mistake: 5 of 5 stuck with a tag, 0 of 15 in the other cases; on `/signup` 1 of 4 with a tag, 0 of 4 without. The cookie is now set on page loads (GET) only. Lead for the open "stale page after a server action" bug: that action sets a cookie too (`ride_country`).
- **Link preview:** `/teach` has its own title and description when shared.
- **Open:** the permit note comes from press reports, not the ministry's own text. Visits to `/teach` are not counted per reel, only applications.

## 2026-12-11: price ladder for teachers (owner decision), Play app created

- **Why:** a typed website price became the app price x1.24 rounded up to a store step, so a teacher typing AED 25 got AED 39.99 in the apps (29% over). Owner chose a ladder: teachers pick from a list, the app price is exact, iPhone and Android are identical.
- **What:** `WEB_LADDER` and `isLadderPrice` in `src/lib/app-price.ts` (one whole-AED web price per store tier: 16, 24, 32 ... 1612, 54 steps; test proves each lands exactly on its tier). `src/components/ui/PriceLadder.tsx` replaces the free price boxes for a teacher on the package and rental forms and the AED live seat; each option shows the app price. Non-AED packages pick the AED charge from the same list. The server refuses an off-list price from a teacher in `updateSku` and `setSeatPrice` (keeping a price a course already has is allowed). The owner (ADMIN) can still type any amount; "use today's rate" is owner only.
- **Not changed:** the owner's live-seat form (`admin/live`), website checkout, the x1.24 factor, webhook. A course priced above the top step (AED 1,612) needs the owner to set it.
- **Open:** Play app "ذروة Dhirwa" (`ae.dhirwa.app`, free) exists on a **Personal** account: closed test with 12 testers for 14 days before production. Apple Paid Apps Agreement is unsigned, so no in-app products yet. RevenueCat has the project and no store app.

## 2026-12-11: integration steward, one registry, no more key chasing

Owner: "most if not all API was done during the website build; I am done with API stuff; make an agent that checks the APIs are
enough and uses new ones if not."

- **Finding:** the apps are the same server as the website, so every website key (Neon, Auth, Resend, Blob, VdoCipher, Ziina, Gemini,
  WhatsApp, Turnstile, Sentry, crons) already covers them. The only app-only needs are the store accounts, the Android upload keystore,
  and in-app purchase (RevenueCat keys, webhook secret, 54 store products). No API replaces those; Apple and Google require them.
  Production probe on 2026-12-11: health ok, Ziina and Resend-inbound configured, **RevenueCat webhook not configured (503)**, so in-app
  purchase is off until the owner sets it up (only matters if the apps sell courses).
- **Built:** `src/lib/integrations.ts` (the registry) with a test that fails if code reads an unregistered setting and a test that
  both languages describe every service; `/admin/integrations` (owner only, set or not set, never values); `scripts/integrations-probe.mjs`
  (no-secret check of production); `.claude/agents/integration-steward.md` (the agent; registers at the next session start);
  `docs/integrations.md` (living summary); AGENTS.md role row.
- **Android build fix:** `mobile.yml` reads the key alias from the keystore, so a wrong `ANDROID_KEY_ALIAS` secret no longer fails the
  release build; the key password defaults to the store password. Tested against a throwaway keystore (wrong alias, empty alias,
  other case, wrong password). Needs to reach `main` and a new tag to take effect.
- **Cleaned:** dead `DAILY_API_KEY`, missing `.env.example` variables, stale launch-checklist rows (Ziina only, Sentry present, seven crons).

## 2026-12-10: app UI redesign for every device, one menu model, Android service-worker bug, free device testing

Owner: Android Play Console approved; "optimise the UI for iOS and Android on all devices"; iPhone and iPad users matter most.

- **Shipped to `main` and tagged `app-v1.1.0` (owner approved, 2026-12-10), including the welcome "the climb":**
  - Signed-out app start screen: three swipeable pages (what Dhirwa is with real counts, how you learn, reach your peak)
    over the ridge map drifting on CSS; the swipe lifts the gold point to the peak. No autoplay, Create account and
    Sign in on every page, two columns from 40rem, still under reduced motion. Code: `Onboarding.tsx`, `Ether.tsx`,
    `climb.ts` (tested), shared `ridges.ts`, `ProductPanels.tsx`, `home-stats.ts`; the intro lands on `[data-intro-target]`.
  - Tests: `e2e/app-onboarding.spec.ts`. The iOS simulator run had crashed at launch: the dummy Firebase API key must be 39 chars.
  - Open: simulator/emulator runs on the final code were still in flight at push time; real-device check on the Honor and an iPhone.
- **Redesign (earlier, same release):**
  - More menu is a native bottom sheet with drag-to-close (`useSheetDrag`), icon chips, chevrons, and a title.
  - The app bar hides on scroll down, returns on scroll up.
  - Popups are page sheets on phones; confirm dialogs are action sheets.
  - The brand intro plays once per install, on the signed-out welcome screen.
  - Loading sheen, 16px fields, short-phone welcome, solid bars, large-title sizes, no double back link. See `docs/plans/app-audit.md`.
- **One nav model.** The phone tab bar, the More sheet and the tablet / open-fold rail are built from the same `tabs` and
  `groups` in `SiteHeader.tsx`, so destinations, order, grouping and icons match (test in `e2e/app-native.spec.ts`). The rail
  gained Help & legal and Delete account (it had neither). Help pages got their own icons.
- **Side menu scroll leak fixed.** `.app-rail` is its own scroll container (`overscroll-behavior: contain`, `touch-action`), so
  scrolling the menu never scrolls the page. The test fails without the fix (page moved 1028 px).
- **Fold and unfold.** `useMedia` follows the window: the More sheet closes when the window becomes a rail layout (a hidden
  open modal had left the whole page inert), the app bar always returns, popups switch between sheet and centred live.
- **Android service-worker bug (found with the free emulators).** `public/sw.js` served every full navigation in the Android
  app, and the WebView does not send the app's User-Agent on service-worker requests, so after the first load the server
  returned the website (web header, web prices, Ziina checkout). `PwaRegister` now unregisters the worker inside the apps and
  reloads once. Needs the preview or live deploy to take effect; installed apps pick it up on their next page load.
- **iPad.** The iOS target is now universal (`TARGETED_DEVICE_FAMILY = "1,2"`): iPads get the tablet layout instead of a scaled
  iPhone. The App Store then needs 13-inch iPad screenshots (docs/store-submission.md). Needs a store build (tag `app-v*`).
- **Payments, checked 2026-12-10.** Code and tests are sound: the apps refuse web checkout (403 `not_in_app`), `/api/app-purchase`
  refuses non-app and signed-out callers, Ziina's webhook answers. **In-app purchase is not live:** the RevenueCat webhook on
  dhirwa.ae answers 503 `not_configured`, so `REVENUECAT_WEBHOOK_AUTH`, `NEXT_PUBLIC_REVENUECAT_APPLE_KEY` and
  `NEXT_PUBLIC_REVENUECAT_GOOGLE_KEY` are not set in Vercel, and the 54 `dhirwa_tier_*` store products must exist (owner steps in
  docs/store-submission.md §6). Until then the in-app Buy button reports a failure.
- **Free device testing.** Playwright 8-device screenshot matrix (`e2e/app-shots.spec.ts`); GitHub Actions Android emulators and
  iOS simulators on the branches `sim-shots-android` and `sim-shots` (results on `*-output` branches); Firebase Test Lab used
  3 of today's 5 physical runs (owner wants no waste: only confirmed builds). See memory `app-ui-test-pipeline`.
- **Sign-in page redesigned** (same day, owner: "not nice"). `AuthShell` is the shared frame for sign-in, sign-up, reset and
  token pages: brand mark, centred heading and lede, flat on phones and a card from 48rem; fields 3.25rem tall with icons,
  a red alert box for errors, "Create account" as its own button. Checked in real Android emulators and the auth e2e specs.
- **Test APKs update in place.** Debug builds use one fixed public test key (`mobile/android/test-signing.keystore`, the owner's
  PC debug key, SHA-256 5cf29243...) and CI sets `APP_BUILD` to the run number, so a new APK installs over the old one and keeps
  the login. Before, every CI APK had a random key and Android refused the update. Not a secret, never signs a store build.
- **Video "تعذّر تشغيل الفيديو الآن" on the test app.** Site log: `VDOCIPHER_API_SECRET is not set` on the preview deployment (the
  test APK loads the `app-test` preview). Owner step: add the Preview scope to that variable in Vercel (not to
  `VDOCIPHER_WHITELIST_HREF`). Production is unaffected.
- **Open:** re-run the emulator and simulator shots on the fixed preview; iOS simulator launch crash (dummy Firebase plist added);
  Google's scan flagged small touch targets and 13 low-contrast spots (Android wants 48dp, DESIGN.md says 44px); replace the
  native date picker on sign-up (its cells fail the scan); two-pane layouts on tablets; deploy to `main` and tag `app-v1.1.0`
  after the owner approves the preview.

## 2026-12-06: test accounting deleted (owner-confirmed), events tagged by platform

- **Deleted on the live DB, one transaction, owner confirmed the list:** 7 test orders (4 "Test Student" Egypt maths/physics orders,
  and the AED 4 + AED 0 + duplicate pending AED 4 orders on ae-12-adv-math), their 6 ledger rows, 6 entitlements, invoices
  AE-2026-000001 and 000002, and 3 open teacher statements (2 for "Elhashash", 1 for Sayed). The Sayed statement double-counted
  money already covered by the 1,819.50 transfer.
- **Kept:** the AED 1,819.50 transfer to Sayed (28 Structure Review sales, balance zero), Biology (2 sales, AED 420 teacher share
  still unpaid), invoices 000003 to 000032 (the sequence now starts at 3, VAT is off), the Egypt courses and the Test Student account.
- **Backup of every deleted row:** `C:\Users\sw-os\Documents\dhirwa-backups\accounting-test-cleanup-2026-12-06.json` (outside the
  public repo; contains buyer ids and order data, keep it private).
- **Events:** `logEventLater` now adds `props.platform` (web, ios, android) so the funnel can be split. `AGENTS.md` has the
  "shared logic in src/lib" rule for a possible Expo app (decision about 3 months after the stores go live).

## 2026-12-06: merged to main and live; Frankfurt functions, foldable layout, rail names, faster tabs

- **Merged and deployed** (owner: "merge and deploy"): the whole branch is on main. The first production build of 63addbd
  failed after about two minutes (cause not read, Vercel logs need a login; the migrate step is the suspect), an empty
  commit redeployed it fine. The AI-consent migration was applied to the live DB first, by hand with `prisma migrate deploy`.
- **Speed:** `vercel.json` pins server functions to `fra1`. They ran in `iad1` (Washington) with the Neon database in
  Frankfurt, so every page paid several Atlantic round trips. Measured on a Honor Magic V5: tab switches 1.1 to 1.9 s before,
  0.3 to 0.9 s after. `experimental.staleTimes` (30 s visited, 60 s prefetched) and full prefetch on the app tabs and the
  rail's main links (apps only: each prefetch is a server render).
- **Layout:** the Honor unfolded is 724 px wide, under the 48rem tablet line, so the phone layout stretched. In the apps only,
  40rem to 48rem now gets the tablet rail (`globals.css`, `:root[data-app]` block). e2e covers 724 px.
- **Rail names:** the rail now opens with the names by default (`public/theme-guard.js`); only a saved "closed" keeps it
  icon-only. Before, it was icons only below 80rem.
- **Notices:** the contact form and the suggestion box now name Google (Gemini).
- **Open:** Apple membership still pending; `GOOGLE_SERVICES_JSON` secret, Apple push key in Firebase and
  `FIREBASE_SERVICE_ACCOUNT` in Vercel for push; first Notifications visit once took over 8 s (cold start, not investigated);
  teachers who use AI marking must be told existing students need to tap Agree.

## 2026-12-06: AI is opt-in, naming Google Gemini (Apple 5.1.2(i)); branch `claude/angry-pascal-4a2d9e`, not pushed

- **Why:** Apple requires explicit permission, naming the third-party AI, before personal data goes to it. Until now
  only a guardian's consent (minors) gated the lesson assistant and AI marking.
- **What:** new column `User.aiConsentAt` (migration `20261206120000_ai_consent`, additive; the production build applies it).
  `hasGuardianConsent(id, "ai")` now also needs it, so the lesson assistant, student-side AI marking (assignments,
  exams) and the teacher's "mark with AI" all refuse a student who has not agreed; a guardian is still needed on top
  for minors. `src/components/AiConsentCard.tsx` shows the agree card in place of the question box on the lesson
  page, and above the submit form on assignments and exams of AI-marking courses. My account has an on/off panel for
  students (`setAiConsent` in `account/actions.ts`). Texts: `aiConsent.*` and `account.ai*` (ar + en).
- **Effect on live data:** every existing student starts with AI off. AI marking skips them (the teacher marks by hand,
  as for any non-consenting student) until they tap Agree. Tell teachers who rely on AI marking.
- **Not covered (open):** the public contact form and the suggestion box send typed text to Gemini for drafts and
  summaries. Both already say so (suggestion box note, privacy policy) but have no tick box. The weekly parent note
  sends only stored progress numbers, no names.
- **Tests:** unit 775 pass; `e2e/ai-consent.spec.ts` (account panel on and off, 4 projects); signed-in pages e2e and build OK.

## 2026-12-06: both store apps finished up to upload; app errors readable from the PC (branch `claude/angry-pascal-4a2d9e`)

- **Why.** The owner wants both apps complete, and every app problem fixable by Claude from the PC. No Apple or Google
  account exists yet, so everything stops at the upload step. Owner choices: GitHub Actions instead of Codemagic (free
  Mac minutes on a public repo), and Dhirwa's own log instead of Sentry.
- **Live data.** The 3 wrong 2026 birth dates were cleared (owner approved); 0 students are under 13. Old values:
  2026-11-08, 2026-08-27 and 2026-11-24, on Grade 12 students `cmw7i2vf3…`, `cmwq4jnys…` and `cmwuxpts1…`.
- **Builds.** `.github/workflows/mobile.yml` replaces `codemagic.yaml` (deleted).
  - It starts on a tag `app-v*` or from the Actions tab.
  - Android: AAB plus a debug APK. iOS: compile on the Mac runner.
  - With the store secrets it signs and uploads to Play internal (draft) and TestFlight.
  - Version: `version` in `mobile/package.json`; the build number is the run number.
  - Signing reads `ANDROID_*` and `ASC_*` secrets; `docs/store-submission.md` §5 lists them.
- **iOS review fixes** (app-store-preflight skill): `PrivacyInfo.xcprivacy` (registered in the project), camera and
  photo usage texts (homework upload). Still open: Apple 5.1.2(i) wants explicit consent naming Google Gemini before a
  student's question or homework goes to AI; that needs an owner decision.
- **Fixing from the PC.**
  - Every `client.*` and `server.error` row carries `meta.platform` (web/ios/android), and app rows carry
    `meta.appVersion`. A new source, `client.app`, records native failures (purchase, push).
  - `scripts/logs.mjs platform=ios version=1.0.0` reads them; Sentinel already scans every ERROR row.
  - `NEXT_PUBLIC_APP_MIN_VERSION` forces old builds to show "Update Dhirwa".
  - Most fixes ship with a normal site deploy, because the apps load the live site.
- **ui-moments.** `--ease-spring`, the skill's "mechanical" spring (ω 38, ζ 0.62, 260 ms, 8% overshoot), drives the
  tab icon press and the purchase tick. Reduced motion sets `--dur-spring` to 0.
- **Skills installed for the user** (`~/.claude/skills`, not in the repo): ui-moments, app-store-preflight-skills,
  publish-mobile-app, and six capawesome Capacitor skills.

## 2026-12-06: simple age rules for the store launch (branch `claude/angry-pascal-4a2d9e`, not pushed)

- **Why.** The owner wants a legal age workflow before the App Store and Google Play, but rejected verified parental
  consent with child profiles as too hard. The simplest legal design is to hold no data about children under 13.
- **Rules (`src/lib/age.ts`):**
  - `CHILD_AGE = 13`: no student accounts under 13, on the website or in the apps. Signup and OTP signup refuse them
    (`child_age`, with a "create a parent account" button), and sign-in refuses any old such account (`ChildAgeError`
    in `src/auth.ts`).
  - A child under 13 studies on a parent's own account. A parent with no child chosen buys for themselves
    (`resolveBeneficiary`), and the parent's home lists "My courses". AI features stay off on parent accounts.
    `learnerFor` (a parent watching a child's plans) is gone.
  - `GUARDIAN_AGE` by the grade's country: AE 13 (no guardian from 13), EG 15, SA 18, and OM/KW/QA/BH set to 18
    without a check. `needsGuardian` drives the existing guardian link before buying, live lessons and AI.
- **Bad birth dates, not children.** 3 live Grade 12 students were stored as born in 2026 (the date picker left on
  today). The owner confirmed every subscriber is over 13. The new sign-in rule would have locked them out, so
  `parseBirthDate` now refuses a date less than 5 years ago (`latestBirthDate`, also the inputs' `max`), and the
  3 stored dates must be cleared before deploy so the profile page asks again (owner approval needed for that
  live-data change). A "move to a parent account" admin tool was built and then removed as unneeded.
- **Text.** /privacy and /terms (ar + en) state the rules; `TERMS_VERSION` and `PRIVACY_VERSION` are now
  2026-12-06, so everyone accepts once again. `docs/store-submission.md`, `docs/compliance/ropa.md` and
  `docs/launch-checklist.md` updated.
- **No migration.**
- **Open:**
  - One lawyer review: the UAE reading of Decree-Law 26/2025, the four unchecked Gulf ages, the legal wording, and
    ADEK/KHDA licensing.
  - Clear the 3 wrong birth dates on the live database before deploy.

## 2026-12-05: real app feel + in-app purchase with refund protection (branch `claude/angry-pascal-4a2d9e`, not pushed)

- **Why.** The owner rejected the first Android test app ("a website inside"). Decisions:
  - App-style screens on the same code: iOS and Android stay identical, and most updates need no store review.
  - Apps for every role.
  - In-app purchase in v1 via RevenueCat (Apple Small Business Program / Google Play 15%), app price = web AED x 1.24 rounded up to a store tier, the store's cut off before the 30/70 split.
  - Full refund protection.
- **Dashboard shell.** Only the shell commit 8a6a72d was cherry-picked onto this branch (rail, popups, screen tiers, safe areas). Merging `trial/dashboard-shell` would have brought the unreleased First Light redesign (333 files) with it.
- **App chrome** (`html[data-app]`, from `appPlatform()`):
  - `SiteHeader` renders `src/components/app/AppBar.tsx` and `AppTabs.tsx` instead of the website header:
    - top bar with the mark on a tab root, and back plus a small title once the page h1 scrolls away;
    - bottom tabs per role: 4 destinations + "More" sheet with the role's sections, account, suggest, help/legal, theme, language, sign out;
    - the rail on tablets.
  - No footer, news banner or marketing backdrop.
  - Signed-out `/` is `AppWelcome`.
  - `AppNative.tsx`: splash hidden once live, status bar follows the theme, Android back (closes a sheet first, exits from the first screen), native share sheet, outside links in the system browser, pull-to-refresh.
  - CSS: no tap flash, no rubber-band, no selection/callout on the chrome.
  - iOS swipe-back: `DhirwaViewController` in `mobile/ios/App/App/SceneDelegate.swift` (not compiled here: no Mac).
  - Plugins added to `mobile/`: app, haptics, status-bar, splash-screen, keyboard, share, browser (Capacitor 8 lines).
- **In-app purchase:**
  - `src/lib/app-price.ts`: 54 consumable tiers `dhirwa_tier_<step>` at <step>.99 AED, `appTierFor`, `storeProceeds`, `REFUND_LIMIT` = 2.
  - Migration `20261205210000_store_gateways`: Gateway + APPLE, GOOGLE (additive).
  - `POST /api/app-purchase`: app UA only; buyer rules shared with the website through the new `src/lib/checkout-buyer.ts`; refuses repeat refunders; creates a PENDING order at the tier, VAT 0 (the store remits it), with `gatewayFee` = the expected store cut (`gatewayFeeSource` STORE). `GET` polls its status.
  - `AppBuy` shows the tier price and buys through RevenueCat (`storeBuy` in `src/components/app/native.ts`, order id in the `dhirwa_order` attribute).
  - `POST /api/webhooks/revenuecat` (Authorization = `REVENUECAT_WEBHOOK_AUTH`) → `src/lib/revenuecat.ts`:
    - `NON_RENEWING_PURCHASE` pays the order: the store's actual cut is recorded, `gatewayOrderId` is set to `rc:<transaction>` (unique), and `applyPaymentOutcome` runs.
    - Sandbox purchases grant access with no ledger rows.
    - `CANCELLATION` calls `revokeOrder`.
  - `applyPaymentOutcome`: store orders post the 30/70 split on the proceeds (price − store cut), VAT 0.
  - `issueDocument`: no invoice or credit note for store orders.
  - Books: APPLE/GOOGLE rows added; the STORE cut is never subtracted again.
  - Admin "refund" refuses store orders.
  - `revokeOrder` was extracted from the admin refund into `src/lib/payments.ts`.
  - Terms: new section "Purchases in the Dhirwa apps" (store refunds, consent to share usage with Apple, blocking after repeated refunds). `TERMS_VERSION` is 2026-12-05. This branch has no re-accept prompt, so the version is simply recorded on new orders and sign-ups.
  - Guide: `docs/store-submission.md` §6 (54 products, webhook, refund settings).
- **Also:** `e2e/signup.spec.ts` and `e2e/otp.spec.ts` now choose a country before the grade.
- **Checks:** `tsc`, 761 unit tests and `npm run build` pass. New tests: `app-price`, `revenuecat`, store cases in `payments`, and the refund action against the real `revokeOrder`.
- **Open:**
  1. Parents cannot buy for a child inside the apps yet; they get a note.
  2. App store purchases outside the UAE storefront convert currency; the ledger records the AED tier estimate until the store reports are reconciled.
  3. iOS swipe-back and the plugins are compiled only by Codemagic.
  4. Three migrations wait for the owner: question_block, push_devices, store_gateways.

## 2026-12-05: store apps aligned with Google Play (open items closed)

- **Merged** `claude/amazing-franklin-93e989` (Capacitor shell, FCM push, RevenueCat plugin) into this branch locally (a3b126e). Not pushed.
- **Erasure.** `eraseAccount` now deletes `PushDevice` rows (the User row is kept, so the cascade never fired); `e2e/erasure.spec.ts` checks it.
- **Privacy** (same version 2026-12-05, one re-accept): Firebase Cloud Messaging, RevenueCat, purchases through Apple/Google, apps are 13+.
- **13+ in the apps** (owner decision): `appRefusesMinor` in `src/lib/app-platform.ts`; password and phone sign-up return `app_age`, sign-in throws `AppAgeError` after the password check. Website keeps the guardian flow.
- **FAQ** hides the Ziina payment answer and the browser-install answer in the app. `/refund`, staff money pages and the plans line stay: not sales, not steering.
- **e2e**: seed students get a 2008 birth date (fixes the checkout.spec redirects to /complete-profile); dummy Google client in `scripts/e2e.mjs` so the app test proves the button is hidden; new store-app cases (under-13 sign-in, FAQ).
- **docs/store-submission.md**: deletion URL /delete-account, UGC answer, 13+ enforced, privacy done, new "Kept in sync" list.
- Checks: tsc, 744 unit tests, build clean. **e2e not run yet** for this change (store-app, checkout, signup, erasure specs).
- **Open.** Owner approves push (applies `question_block` and `push_devices` migrations). In-app purchase server work is its own session.

## 2026-12-05: store-app review rules (learn-only apps)

- **Why.** The App Store and Google Play apps are a Capacitor wrapper that loads dhirwa.ae with `DhirwaApp/ios` or `DhirwaApp/android` on the User-Agent. Owner decision 2026-12-05: learn-only apps, nothing sold inside them and no hint to buy elsewhere (App Store 3.1.1 and 3.1.3, Play payments policy); no Google/Microsoft sign-in in the apps (Google refuses OAuth in WebViews; App Store 4.8).
- **Detection.** `src/lib/app-platform.ts`: `appPlatform()` (server, reads `headers()`) and `platformOf(ua)` (+ test). Reading headers makes a page dynamic; every page touched already was.
- **One buy spot: `AppBuy`.** Owner decided later the same day that in-app purchases (RevenueCat, Apple Small Business Program and Google Play at 15%) come in the first app version, so every place the app would sell renders `src/components/AppBuy.tsx` instead of the web price and checkout link: props `offers: AppOffer[]` (from `appOffers(skus, now)` in `src/lib/app-offer.ts`: skuId, courseId, accessType, today's price and currency, the AED charge) and `variant`. For now "price" and "row" render nothing and "plans" one neutral line (`common.notInApp`). Rendered at: `CourseCard` price (price), subject tiles in `courses/c/[country]/[level]` (price), the course page header (price), lesson rent rows and live seat rows (row), the course page `#packages` block with the offers the web would show (plans), and the live page seat notice (plans). The follow-up wires store prices (web price x 1.18, rounded up to a store tier) and RevenueCat there; a "price" spot sits inside a card link, so it must stay text.
- **Hidden in the app, outside AppBuy.** Course page "renew" links, the AED conversion notice and JSON-LD offers; `/me` subject prices and bundle, dashboard pending payment and receipts, parent "last payment" and "buy for", premiere 5% offer, account referral card and receipts, NewsBanner discounts and offers (new courses stay), home promo cards and referral popup, footer refund link and the PWA install button. `/checkout` redirects to the course of the first SKU (or `/courses`); `/orders/[id]` and `/checkout/result` redirect to the dashboard; `POST /api/checkout` answers 403 `not_in_app` before anything else. Ziina stays blocked in the app either way. Free units and owned courses work as before.
- **Sign-in.** `SocialButtons` renders nothing in the app (both platforms), and its action refuses too.
- **Account deletion.** Public `/delete-account` (ar, en), linked from the footer, `/privacy` and the sitemap: this is the Google Play deletion URL. Teachers get "Request account deletion" on `/account`, which opens a support ticket (topic `deletion`) for an admin; erasing a teacher stays manual because courses and payouts must be settled first.
- **User content (App Store 1.2).** "Report" on public reviews (`/teachers/[id]`, signed-in only), on answered threads under a lesson (the asker) and on every question in `/teacher/questions` (staff). A report is a support ticket (topic `report`) with the text quoted; 10 a day. `src/lib/report.ts`, `src/lib/report-actions.ts`, `components/ReportButton.tsx`.
- **Block.** Migration `20261205120000_question_block` (additive): `QuestionBlock(teacherId, studentId)`, cascades with either account. A teacher blocks or lets back a student from `/teacher/questions`; `askQuestion` answers `blocked` while the row exists. The block belongs to the course's teacher even when an admin sets it.
- **Other.** `manifest.ts` orientation `any`. `/privacy`: Cloudflare Turnstile named among the processors, an "Apps" section (notification token kept for that device and erased with the account, no ads or tracking SDK), the deletion page linked; `PRIVACY_VERSION` 2026-12-05.
- **Tests.** `app-platform.test.ts`, `app-offer.test.ts`, `report.test.ts`, `report-actions.test.ts`, teacher deletion request in `account/actions.test.ts`, blocked asking in `lessons/[lessonId]/actions.test.ts`; e2e `e2e/store-app.spec.ts` (app User-Agent: no price, no checkout link, checkout redirect and API 403, no social buttons, deletion page and footer link; plus a website control). `tsc`, 739 unit tests and `npm run build` clean; `store-app.spec` passes 24/24 on all four projects. The two signed-in cases of `checkout.spec` fail for a reason older than this change: the e2e seed gives students no date of birth, so checkout sends them to `/complete-profile` (rule from 7148de3). Fix the seed separately.
- **Open.** (1) Migration not applied to the live database (owner's yes needed, or the production build applies it on merge). (2) The web app does not store push tokens yet; when the app session adds that table, `eraseAccount` must delete it, as the privacy text now promises. (3) Staff pages (teacher earnings, admin) still show money in the app; they are business tools, not sales. (4) The FAQ and `/refund` pages still describe paying on the website; the refund link is hidden in the app but the pages open if typed. (5) "Questions come with the monthly and semester plans" (`questions.plansOnly`) names plans but no price or place to buy; reword if review objects.

## 2026-12-05: store apps (Capacitor shell) and push notifications (local, not pushed)

- **Why.** Owner decision 2026-12-05: learn-only apps on the App Store and Google Play at the same time, built in the cloud by Codemagic (no Mac). Apple 4.2 rejects a bare web wrapper, so native push is part of the value.
- **App (`mobile/`, own `package.json`).** Capacitor **8.6.3**, not 9: 9.0 shipped 2026-11-30 and `@capacitor-firebase/messaging` 8.7 still pins its iOS Swift package to Capacitor 8. App id `ae.dhirwa.app` (proposed; cannot change after the first upload). Loads `https://dhirwa.ae/ar`, adds `DhirwaApp/ios|android` to the user agent, shows `www/index.html` when offline. Icons, splash and a white status-bar icon come from the brand mark (`npm run icons`). Android `MainActivity` grants Widevine `RESOURCE_PROTECTED_MEDIA_ID` to `player.vdocipher.com` and `dhirwa.ae` only; iOS inline playback is Capacitor's default. iOS has the APNs AppDelegate hooks, `App.entitlements`, a `GoogleService-Info.plist` slot, iPhone only. FCM auto-init is off on both, so a phone gets a token only after a signed-in person allows notices.
- **Push.** `PushDevice` (migration `20261205200000_push_devices`, additive). `POST /api/push/register` (signed in; a token moves to whoever signed in last). `NativePush` (layout) runs only inside the app: asks once, registers, and deletes the token on sign-out. `src/lib/push.ts` sends FCM HTTP v1 with its own signed Google token (no SDK), in the user's language, and deletes tokens FCM calls unregistered. Every notice from `createNotification` and the new `notifyMany` (which replaced all six `notification.createMany` sites and only pushes rows really stored) is pushed after the response. No `FIREBASE_SERVICE_ACCOUNT` = no push.
- **Builds.** `codemagic.yaml`: `android-release` (AAB to Play internal, draft) and `ios-release` (IPA to TestFlight); secrets as Codemagic groups `firebase` and `google_play`, keystore `dhirwa_upload`, API key `dhirwa_asc`. `APP_STORE_APPLE_ID` is a placeholder.
- **In-app purchases (owner decision later on 2026-12-05, replaces "learn-only").** `@revenuecat/purchases-capacitor` 15.1.0 in `mobile/` (JS name `Purchases`; its iOS package also pins Capacitor 8). Android declares `com.android.vending.BILLING`. RevenueCat is configured only from JavaScript, so the keys are the public SDK keys `NEXT_PUBLIC_REVENUECAT_APPLE_KEY` / `NEXT_PUBLIC_REVENUECAT_GOOGLE_KEY` (placeholders in `.env.example`), not Codemagic secrets. No purchase UI and no server side yet (webhook, grant, ledger). Pricing rule in the guide: consumable `dhirwa_tier_<aed>`, app price = web x 1.18 rounded up; the stores also keep UAE VAT, so 100 AED web nets about 96.3 AED in the app.
- **Owner guide:** `docs/store-submission.md` (accounts, Firebase, Codemagic, listing text ar/en, privacy and data-safety answers, age rating, review notes, screenshot sizes). Firebase and RevenueCat added to `docs/compliance/processors.md`.
- Checks: `tsc`, unit tests (new `push.test.ts`), `npm run build` clean; `gradlew assembleDebug` builds on this PC (JDK 21, SDK 36; adaptive icons need `assets/icon-background.png`, because `@capacitor/assets` always points the icon XML at a background image); `npx cap sync` exits 0 (on Windows the iOS Swift-package symlink step fails without Developer Mode; Codemagic's Mac redoes it).
- **Open.** (1) Privacy policy must name push, in-app purchases, Firebase and RevenueCat before submission (new `PRIVACY_VERSION`). (2) Demo reviewer account. (3) Needs a real phone: VdoCipher FairPlay in WKWebView, iOS push, Widevine on a real Android. (4) iOS home-screen name is "Dhirwa" (Android shows ذروة in Arabic); localising it needs an `InfoPlist.strings` variant group. (5) Not pushed, not deployed.

## 2026-12-05: dashboard shell (from trial/dashboard-shell 8a6a72d, cherry-picked onto the store branch without the First Light redesign)

- **Why.** The owner dislikes page-to-page hopping in the signed-in app. Trial only: nothing committed, nothing pushed; delete the worktree if rejected.
- **Rail.** Signed-in desktop (md and up) gets a fixed rail at the inline-start edge (`src/components/AppRail.tsx`, rendered by `SiteHeader`): main items, the role's sections (admin 23, teacher 13-14, parent 2, reusing `adminNavItems()` / `teacherNavItems()` exported from the section navs), then notifications, suggest, account, theme, locale, sign out, collapse. 15rem expanded, 4.5rem icons-only (`--rail-w`, `--rail-w-collapsed` in tokens). The collapsed state lives in `localStorage.rail` and is applied before paint by `public/theme-guard.js`. While the rail shows, the site header and the role's own `.subnav` row (`data-section`) are hidden; the footer stays. Phones are unchanged (header + TabBar).
- **Popups.** `/account`, `/notifications` and `/suggest` open over the current page through intercepting routes (`src/app/[locale]/@modal/(.)*`), wrapped in `src/components/RouteModal.tsx` (native dialog; Esc, backdrop, close and Back all close it; after a form was sent inside, the page behind is refreshed on close). A direct load is still the full page. `@modal/page.tsx` (empty) is required: without a match for `/{locale}`, sign-out (a server-action redirect to `/{locale}`) left the page stuck pending.
- **Checked.** tsc, unit tests, build clean. In the browser (seeded preview): student, admin, teacher, parent; ar and en; 1440 and 375 wide; every teacher section from the rail; saving the profile and sending a suggestion inside the popups; collapse surviving a reload; sign-out from a popup and from a directly loaded `/account`.
- **Screen sizes (same day, second pass).**
  - Below 48rem (phones, folded foldables down to 280px, an open Fold at ~690px): header + TabBar, popups full screen.
  - 48-80rem (tablets, iPads in both orientations, landscape phones): rail as icons by default.
  - 80rem and up: rail with labels.
  - The reader's own choice still wins (`localStorage.rail`), and `public/theme-guard.js` follows rotation. The toggle has no React state: CSS shows the half matching `html[data-rail]`.
  - Short screens (height under 35rem) scroll the whole rail.
  - `viewportFit: "cover"` with safe-area padding on the body (`--safe-x`), header, rail, phone popups and `MobileNav`.
  - On dual-screen foldables (`horizontal-viewport-segments: 2`) the popup stays on one screen.
  - Matrix of 13 sizes × ar/en (280x653 to 1920x1080): no sideways scroll, right layout, popups inside the screen.
- **Open.** Collapsed icons show their names only on hover (`title`), not on keyboard focus. The greeting on `/dashboard` reads the session name, so a renamed profile shows there only after the session refresh (same on main). Closing a popup with the browser Back button does not return focus to the rail.

## 2026-12-05: email optional, terms allow WhatsApp promotions (phone gate dropped)

- **Phone gate dropped.** The first version (2633e05) sent every signed-in person without a phone to `/complete-profile`. Main's newer profile flow (country, grade and birth date after sign-in, the phone asked at checkout, `src/lib/profile.ts`) won, so the gate and `profile-gate.ts` are gone. A phone is still required at password sign-up and before any purchase.
- **Email optional.** Password sign-up (`signUpSchema`), the account profile form and `updateProfile` accept no email; the welcome and "already registered" mail go out only when one was given. Phone sign-up and the Google/Microsoft paths already worked this way. Password reset is still by email, so a person with no email resets through the WhatsApp code once WhatsApp is on.
- **Terms.** New "Phone number and promotional messages" section in `/terms` (ar and en), a line in `/privacy`, and the sign-up tick text now names WhatsApp promotions. `TERMS_VERSION` and `PRIVACY_VERSION` are `2026-12-03`; `TERMS_EFFECTIVE` (start of that day, Dubai) is the cut-off, so every student or parent who accepted earlier, or never ticked, is asked once more. No migration: `termsAcceptedAt` is compared with the date.
- Tests: signup schema cases. `tsc`, unit tests and `npm run build` clean. e2e seeds set `termsAcceptedAt`; the e2e suite was **not** run.
- Open: no WhatsApp promotion sender exists yet (only code and guardian templates), and there is no stored "stop" flag; add both with the first campaign template. Bundling the promo consent into the terms tick is the owner's call; Meta and the UAE PDPL read a separate unticked box as stronger evidence. `/signin` still accepts an email for staff and old accounts.
 **Consent limit:** accounts whose `termsAcceptedAt` is before 2026-12-03 never accepted the promotion wording, so a later campaign must send only to accounts accepted on or after that date.

## 2026-12-04: books, payout log and gateway fees (pushed 2026-12-05)

- **Why.** The first real payout (Sayed, 1,820 AED) was worked out by hand: owed money was not gathered per teacher and course, a transfer left no record, and the gateway fee Ziina keeps was not counted anywhere.
- **Model (migration `20261204100000_payout_books`, additive).** `PayoutTransfer` (one row per course a transfer settles, append-only, a mistake is a negative row), `GatewayCashout` (Ziina paying out to the bank), and `Order.gatewayFee` / `gatewayFeeSource`. Nothing is a stored balance: owed = sum of `LedgerEntry.instructorPayout` - sum of `PayoutTransfer.amount`; a gateway holds collected - fees - cash-outs; Dhirwa keeps platform share - gateway fees. Dhirwa covers the fee for now, so it never reduces the teacher.
- **Code.** `src/lib/books.ts` (+ test), `/admin/books` (owed per teacher and course with a record-transfer form, the transfer log, per-gateway balance with a cash-out form, Dhirwa's net), `admin/books/actions.ts`. `markPayoutPaid` now also books per-course transfers and takes the amount really sent. `recordIntentFee` stores Ziina's `fee_amount` when an intent completes; "Read fees from Ziina" back-fills older orders.
- **Open.** (1) Migration applied to the live database on 2026-12-04 with the owner's yes. (2) Then record Sayed's 1,820 AED transfer on the Books page (course "مراجعة هيكل الرياضيات الفصل الدراسي الأول", date and bank reference from the owner). (3) Run "Read fees from Ziina", then check whether `fee_amount` includes the 5% VAT on fees against Ziina's 2.6% + 1 AED. (4) Sayed's 2026-11 statement (338.80 AED, OPEN) overlaps what was already sent by hand: do not mark it paid; the Books page shows the true balance. (5) This branch is behind main (premiere and referral migrations are on main), so ship by rebasing or cherry-picking onto main.

## 2026-11-25: end-of-stream offer and link-source tracking

From the 25 Nov business review: stream 1 brought 48 new accounts in one night and no paid order since, and the
$45 Instagram ad cannot be tied to sign-ups because only the stream page read `?src=`. Built on the unshipped
attendee discount (entry below, cherry-picked into branch `stream-offer-src`).
- **Offer with a deadline:** the attendee's `RW-P-` coupon now gets `endsAt` = stream end + 48 h
  (`ATTEND_REWARD_HOURS`, `lib/premiere-reward.ts`); checkout already refuses an expired coupon (`couponState`).
  The stream page shows a card «خصمك 5% لحضور البث» with a live countdown and a button to the course while the
  discount is usable (`attendOfferEnds`). The page refreshes itself once when the live window closes (`WatchingNow`
  `endsAt`), never mid-stream, because a refresh would reload the player. Notice, page and admin wording say 48 hours.
- **Source tag from any page:** the middleware stores `?src=` or `utm_source` in cookie `dh_src` (30 days, latest tag
  wins, `lib/src-tag.ts`). Visitor events logged with `logEventLater` get it in `props.src` when they have none;
  `signup_completed` (password, WhatsApp, Google) and `checkout_started` read it with `currentSrc()`. Not on
  `order_paid` (webhook: the cookie there is not the buyer's).
- `/admin/funnel` has a "Where students came from" table per tag: opened sign-up, made an account, paid (an account
  with a PAID order with money in it; free-code orders do not count). Accounts made before this have no tag.
- Privacy policy names the new cookie; `PRIVACY_VERSION` 2026-11-25.
- Ad links must now carry a tag, e.g. `https://dhirwa.ae/ar?src=ig-story-1` or Meta's `utm_source`.
- Tests: `src/lib/src-tag.test.ts`; `e2e/premiere.spec.ts` checks the 48 h end and the countdown card.
- Open: the 5% never stacks with another code, so a student holding NEW20 gets nothing extra from attending; whether
  a reminder email near the deadline is worth adding.

## 2026-11-25: lesson PDFs save themselves after upload (teacher Helmy Yasser, ae-12-biology)
- What the log showed: his three video uploads all finished and saved (lessons 1 to 3, no error in `SiteLog`). The PDF lesson "ملف الشرح" has 0 pages saved: the pages were never attached, so the lesson page said "ملف هذا الدرس غير متاح للعرض بعد. تواصل مع الدعم". The old PDF flow only attached the pages when the teacher pressed Save afterwards (the video upload was fixed the same way on 2026-11-23).
- Fix: `PdfUpload` now sets the page list on the live lesson form and submits it when the upload ends, like `VdoUpload`. Both share `src/components/admin/live-form.ts`. PDF upload results (and failures with the stage) are now written to `SiteLog` as `client.pdf_upload`.
- A staff member who opens a PDF lesson with no pages now gets a message saying nothing is saved yet, not the "contact support" one.
- The upload message for videos says processing can take a few minutes. The third video's "error" is not in the log; the likeliest cause is the player opened while VdoCipher was still processing the file.
- Test: `e2e/pdf-autosave.spec.ts` (the Blob endpoints are answered by the test).
- Open: the 20:17 UTC error on his edit page was "Discount is above your 20% limit" shown as a generic server error. The price form should say so in words.

## 2026-11-25: admin and teachers can preview unpublished courses
- The course page, the lessons and the exams list now use one rule, `courseVisibleTo` in `src/lib/catalog.ts`: published for everyone, drafts also for an admin and for the course's own teacher. Anyone else still gets not-found.
- A draft shows a «معاينة مسودة» banner, is `noindex`, and is not counted as a `course_viewed` event. The admin course editor's link reads «Preview course page (draft)» while the course is unpublished.
- Not changed: a draft's unpublished exam papers stay hidden on the exams list (teachers open them from `/teacher/exams`), and the assignments and leaderboard pages are student views.
- Test: `e2e/draft-preview.spec.ts`.

## 2026-11-24: 5% off one course for watching a free stream live

Owner asked that everyone who attends Part 2 live gets 5% off an upcoming course, and that the ad says so.
- `Premiere.attendReward` (migration `20261205100000_premiere_attend_reward`, default off). Ticked by default on the
  create form; a per-stream on/off button in `/admin/premieres` and `/teacher/premieres`.
- The watching-now ping (`/api/premiere/<id>/seen`) mints the reward while the stream is live, for anyone signed in who
  is not course staff: an owned `RW-P-<premiere>-<user>` coupon, 5%, platform-funded, one use, no expiry, plus one
  notice (`lib/premiere-reward.ts`). Checkout already applies `RW-` coupons by itself (`referral-reward.ts`): one
  course, never on top of another discount. Checkout wording now says "your discount", not "referral".
- The stream page says «احضر البث المباشر واحصل على خصم 5% على دورتك القادمة» before and during the live window.
- Open: whether the platform or the shared split should pay for it (platform for now, like the referral reward).

## 2026-11-24: free live stream marketing (share, next stream, real numbers)

Part 1 (`math-12-free`, 23 Nov) had 57 students join and 256 page visits, but every visit came without `?src=`,
so no one could tell which ad worked. Part 2 is Tuesday 24 Nov 21:00 Dubai (planned slug `math-12-free-2`).
- **Share + ad tracking:** the stream page has a WhatsApp link (`?src=share-wa`) and the phone share sheet (`?src=share`).
  The admin and teacher lists show visits and joins per source (`sourceCounts` in `src/lib/premiere-stats.ts`).
  Ads must link with their own tag: `?src=ig-story`, `?src=ig-reel`, `?src=wa`.
- **Next stream:** after a stream's live window, its page shows the course's next stream. Per upcoming stream, the
  button «أبلغ من حضر البثوث السابقة» notifies (in-app + email, unsubscribe honoured) everyone who reminded, opened or
  joined the course's earlier streams; `dedupeKey premiere-invite:<id>:<user>`, so a second press sends nothing.
  It is a button, not automatic, so test streams email nobody.
- **Real numbers:** an upcoming stream shows how many joined the course's earlier streams (from 20 up). During the
  live window the player pings `POST /api/premiere/<id>/seen` every 30 s (new table `PremiereSeen`, migration
  `20261204100000_premiere_seen`); "watching now" shows on the page from 10 up and always in the admin list.
- Ads for Part 2 (not in git, `marketing/`): `marketing/premiere/render.mjs --kicker --part --tag p2` and reel PL2
  (`marketing/reels/pl2/`, voice `pl2`, `score.py pl2`, `marketing/reels/new/dhirwa-reel-pl2.mp4`, -15.2 LUFS).

## 2026-11-23: the free live stream plays like a stream (locked player)

During its live window (and the video length is known) a premiere hides the VdoCipher timeline and pause button
behind our own bar (LIVE dot, elapsed time, mute, full screen). Taps on the picture do nothing once it plays; a pause
resumes, a speed change resets, and anything that moves the viewer more than 4 s from the live point is snapped back
(`VdoFrame` `live` prop, `liveAtSec` in `src/lib/premiere.ts`, clock from the server's `now`, not the viewer's).
Staff see the normal player; staff add `?live=1` to check the locked one. After the window the replay is the normal player.
**Open, unverified on a real video:** the VdoCipher v2 docs do not confirm that a parent page can set `currentTime`,
`muted` or `playbackRate` on the iframe, nor how tall the player's own bar is (ours is `h-14`). Test with `?live=1` on a
real upload before the ad goes out. It is a deterrent, not a lock: a viewer can still reload, use another browser
tab or screen-record. The LIVE wording stays honest by promising no chat or questions.

## 2026-11-23: a finished video upload saves its lesson by itself

- Sayed lost two uploads of lesson 8 (VdoCipher ids 6226a836..., b035befe...): the first because Save was never pressed after "Uploaded", the second because he added lesson 9 mid-upload, which re-renders every lesson form (keyed by render time) and wiped the upload box.
- `VdoUpload` now submits the form itself after filling the id, and if its form was replaced it finds the new one by the hidden record `id`. Copy changed from "press Save" to "saving now".
- e2e: `vdo-upload.spec.ts` fakes VdoCipher, saves another lesson mid-upload, and checks the video lands on the right lesson (fails on the old code).
- Open: lesson 8 still has no video in production; the uploaded file is in VdoCipher as `b035befefb364d75a90b62259d2314fb`.

## 2026-11-23: teachers manage free live streams for their own courses

- New `/teacher/premieres` tab with the same form and list as `/admin/premieres` (shared `admin/premieres/PremiereManager.tsx`), video upload included.
- The actions take admins or the course's own instructor (`requireStaff` + `assertCourse`, read from the database); a teacher only sees and edits their own courses' streams.
- e2e: `premiere.spec.ts` "a teacher creates a live stream..." (own course only in the dropdown, another teacher's stream hidden).

## 2026-12-02: free premiere (pre-recorded session that starts for everyone at one time)

- **What:** a marketing funnel. `/{locale}/premiere/<slug>` is public (cover, instructor, real unit and lesson counts, countdown,
  "Join free" to `/signup?next=...`). The video is for signed-in users only and only once `startsAt` has passed.
  Built on branch `premiere-free-session` in worktree `dhirwa-premiere-wt`, from origin/main. Not pushed.
- **Security rule:** the VdoCipher token is created in one place, the `Player` in the page, and only when
  `premiereStage` (`src/lib/premiere.ts`, tested) says "watch". Signed-out, before the start and cancelled never reach it.
  Staff (admin, course instructor) preview any time. No video id is in the HTML before the start (e2e checks the HTML).
- **Why not `LiveSession`:** that feature is a Zoom link behind a paid seat, teacher approval and guardian consent.
  Loosening those gates for a free video would touch paid-seat code, so the premiere is its own two tables
  (`Premiere`, `PremiereRsvp`; migration `20261202100000_premiere`, additive).
- **Admin:** `/admin/premieres` creates a session (course, titles, start time in the course's zone, VdoCipher id or upload,
  length in minutes, replay switch), toggles replay, cancels. The course page shows a card for the next session.
- **Reminders:** "Remind me" stores a `PremiereRsvp`; the daily cron `live-day` (08:30 Dubai) sends an in-app notice and an
  email (kind `LIVE_SOON`, honours unsubscribe) to those users when the session is within 24 hours.
- **Measuring:** `premiere_viewed` and `premiere_joined` events carry `props.src` from `?src=` (for example `?src=ig-story`).
- **Look (owner request 2026-11-23):** branded as a live stream: red pulsing LIVE badge (`LiveBadge`), "LIVE SOON" before the start, "Going live in" countdown, LIVE tag on the player and the share image. The owner asked for the "pre-recorded" line under the player to be removed (2026-11-23).
- **Late joiners:** `VdoFrame` takes `startAt` and tries to seek to the live point. VdoCipher's v2 docs do not confirm that
  `video.currentTime` can be set, so test it on a real video; if the player refuses, the viewer starts from 0.
- **Open:** upload the recording, check `VDOCIPHER_API_SECRET` and `VDOCIPHER_WHITELIST_HREF=dhirwa.ae` in production, check the
  VdoCipher plan's bandwidth, then push (owner approval). Ad pictures for the session are not built yet (use `marketing/ads-live`).
  There is no sitemap entry and no add-to-calendar file.

## 2026-11-21: pay button stuck after a refusal; Google accounts can set a password

- **Pay button:** `PayForm` set `busy` before the request and cleared it only on a network error. A refused request
  (guardian_required, coupon, profile_incomplete, gateway) showed the error but left the button on "redirecting" for
  ever. Now `setBusy(false)` on a refusal; on success it still stays locked while the page leaves for Ziina. Seen in
  the log as `client.checkout refused: HTTP 400 guardian_required` (two hits, one student). A student named Saleh
  reported "keeps loading"; no order or log exists for his account, so his exact refusal is unknown.
- **Set a password without an old one:** Google, Microsoft and phone accounts have a random password hash and the
  change form asked for the current one (the WhatsApp-code alternative needs WhatsApp keys and a phone). The account
  page now has "Email me a link to set a password" for students and parents (`sendPasswordLink`, which reuses
  `requestReset`: same mail, limits and 30-minute single-use link). The reset page signs the student out; they sign in
  with email and the new password. Arabic copy by the agent, to be read by the owner.

## 2026-11-21: minimal sign-up after Google (grade and birth date first, phone at checkout)

- **Owner ask:** sign-up should be minimalist: after Google, pick the grade and go to the courses.
- **Flow now:** terms line under the Google and Microsoft buttons (no tick box). After sign-in the profile page asks only
  for country and grade plus birth date (guardian boxes only under 13), then goes to `next` or `/courses`. The phone is
  asked only when checkout sends the student to `complete-profile?phone=1`; `/api/checkout` still refuses an unfinished
  student with `profile_incomplete`.
- **Rules (`src/lib/profile.ts`):** `missingProfile` (grade, dob, phone), `needsGrade` (dashboard guard: grade only),
  `profileIncomplete` (cannot buy: grade, dob and phone). `completeProfileSchema(need)` requires only what is missing;
  `termsAcceptedAt` is set when the form is finished if it is still empty.
- **Existing students:** 25 had a grade and no birth date (legacy and manual grade fixes); they are not forced through
  the form at sign-in. The dashboard birth-date prompt and the checkout gate catch them.
- **Landing:** after the form the student goes to `next`, else to their own country and level (`gradeCoursesUrl`, e.g.
  `/courses/c/ae/12`), not the `/courses` country picker. `/courses` now sends a signed-in student with a grade to that page too; `/courses?all=1` (linked from the
  country, level and subject pages and the search clear link) is the way to every country.
- **Open:** terms acceptance is stamped at form completion, not at the sign-in click. The Arabic copy for the new line and
  hints was written by the agent; the owner should read it. Not tried with a real Google sign-up.

## 2026-11-21: Google sign-ups could not finish the profile form (cause and fix)

- **Cause:** the finish-profile form always posted the optional guardian boxes, empty when left alone. `guardianName`
  was `z.string().min(2).optional()`, which accepts "absent" but not `""`, so every student over 13 who skipped it was
  refused, and the action reported that as the grade error ("Choose your country, then your grade"). Nothing was logged.
  Evidence: of Google sign-ups since 2026-11-19 19:18 (Gulf time) 0 of 6 finished; 11-16 only 3 of 11 did.
- **Fix:** a blank guardian name reads as absent in all three schemas (`blankToUndefined`); guardian errors map to the
  guardian message; a refused form now logs a WARN `profile.complete` with the reason; the guardian boxes show only when
  the birth date says under 13 (`BirthAndGuardian.tsx`, same rule as the sign-up form). Test sends the blank boxes.
- **Law (secondary sources, a lawyer should confirm):** UAE Decree-Law 26/2025 requires documented parental consent
  under 13; for 13 to 17 it asks for reasonable age checks. `docs/compliance/ropa.md` still says "under 18" for guardian
  consent; align it with 13.
- **Open:** Saudi Arabia, Egypt, Kuwait, Qatar and Bahrain are inactive, so the forms offer only the UAE and Oman.
  The 7 stuck Google accounts (phone, grade or birth date missing) finish at their next dashboard or checkout visit.

## 2026-11-21: lesson videos froze or restarted near minute 58 (cause and fix)

- **Cause:** at 90% watched the player calls `completeFromPlayer`, which ran `revalidatePath` on the lesson page. Any
  revalidation in a server action re-renders the open page, so a new VdoCipher token was issued, the play limits were
  judged again (a second `PlayEvent`, since it is past the 5-minute replay window) and the iframe `src` changed, which
  reloaded the video. Evidence: many second plays of the same learner and lesson 50 to 66 minutes after the first,
  mostly "Video 1, Questions 1–8". The video has no stored duration, so the ~64-minute length is inferred.
- **Fix:** `markDone(..., refresh = false)` for the player (no revalidation; the dashboard is `force-dynamic`), and
  `VdoFrame` keeps its first `src` for its whole life, so no other action on the page can reload the video.
- **Open:** no course has `maxPlays` today. With a cap, the old behaviour would also have replaced the player with the
  "plays used" notice at 90%. Other actions on the lesson page (confidence, questions) still re-render the server side and
  can log an extra play; the player itself no longer reloads. Ask one student to watch past minute 58 to confirm.

## 2026-11-20: Google sign-ups with no country or grade (cause and fix)

**What was seen.** 5 of the 33 Google sign-ups since 15 Nov have no grade (a student's country comes from the grade), phone or birth date. They are the 5 newest students (19 and 20 Nov).

**Cause.** A first Google sign-in creates the STUDENT row at once (`src/auth.ts`); grade, phone, birth date and guardian come afterwards from `/complete-profile`. Only `/dashboard` sent an unfinished student there.
- Google was sent to the `next` page (a course, the cart) instead, so the profile step was skipped.
- One of the 5 then enrolled in a free course through checkout and opened a lesson without ever finishing the profile.
- A missing birth date reads as an adult (`isMinor`), so that account also skipped the guardian check.

**Fix.**
- `src/lib/profile.ts`: `profileIncomplete` and `completeProfileUrl`.
- `SocialButtons`: with a `next` page, Google goes to `/complete-profile?next=…`; `complete-profile` keeps `next` through errors and goes on there afterwards.
- Checkout page and `/api/checkout` refuse an unfinished student (`profile_incomplete`; texts in `checkout.errors`).

**Open.**
- The 5 existing accounts stay as they are until they next open the dashboard or checkout, which now sends them to finish. They were not edited.
- A student who browses without buying still has no grade; this is not forced anywhere except the dashboard.

## 2026-11-20: site errors cleared (view transitions removed, WebGL guard, stale-chunk reload, log noise)

I read the site log (`SiteLog`) for the last 7 days: 93 errors.
- **Page-transition errors were most of them.** These were "Transition was aborted …", "View transition update callback timed out" and "Document hidden".
  - `next-view-transitions` froze the old page until the new route mounted. On slow lesson pages that hit the browser's 4 s cap, and every aborted transition was an unhandled rejection.
  - Fix: the package is removed. `src/i18n/link.tsx` is a plain `next/link`, `LocaleSwitch` uses `next/navigation`'s router, and the `<ViewTransitions>` wrapper and the `::view-transition` CSS are gone.
- **"Error creating WebGL context".** The student-home trail (`Ride.tsx`) now catches a WebGL failure and hides the empty canvas. The subject buttons still work.
- **ChunkLoadError after a deploy.** `reloadOnStaleChunk` (`src/lib/client-log.ts`) reloads the tab once, guarded by sessionStorage, from both error boundaries.
- **Errors that were not ours.** These came from wallet extensions (`window.ethereum`), Firefox iOS (`__firefox__`), Android in-app browsers ("Java object is gone") and scripts from other origins. `isForeignError` now keeps them out of the log; there is a test.
- **Not code, still open:**
  - VdoCipher trial limit (4 videos): an owner plan decision.
  - `CRON_SECRET` for the coworker cron (owner env; last seen 2026-11-16).
  - One Gemini 503 (transient).
  - auth "pkce cookie missing" / AccessDenied: user-side sign-in aborts.
- **Local dev writes to the production log.** The 2026-11-18 23:18 to 23:20 `server.error` rows (Blob credentials, `referralPopupEnabled` missing) came from a local dev server on the live DB, not from production. Both routes answer 200 live.
- **Unexplained.** "Cannot read properties of null (reading 'parentNode')" on the course page (5 times, no filename) is not in our code; most likely an in-app browser or translator script. It is left as is.

## 2026-11-19: invite-a-friend ad (home popup, email, picture) with an admin switch

Why: the referral link only lived on the account page, so few people saw it. Not committed, not pushed.
- **Popup:** `src/components/home/ReferralPopup.tsx`, mounted on the home page. A native `<dialog>` (small centred card,
  `backdrop:bg-black/15`, so the page stays visible). Opens once per visit (`sessionStorage["dh-referral-ad"]`) after the intro:
  there is no end event, so it watches `data-intro` on `<html>` (`public/intro-guard.js`). `?referral=1` forces it for previews.
  It asks `GET /api/referral-ad` (no-store), so the home page stays cached. Signed-in student or parent: their own link, copy,
  share (`navigator.share`, else WhatsApp). Visitor: a sign-up button. Teacher and admin: nothing.
- **Switch:** `PlatformSetting.referralPopupEnabled` (migration `20261130130000_referral_popup_switch`, default OFF, so deploying
  changes nothing until the owner ticks it on Admin > Settings). It also needs the referral reward above 0. Action
  `saveReferralPopup`, kept apart from `FinanceConfig`.
- **Email:** `src/lib/referral-ad-email.ts` (direction on body and wrapper div, inline styles, one sign-up button, no personal
  link). Admin > Settings has "Email me a test copy" (Arabic and English, to the admin only) and "Copy HTML" buttons.
- **Picture:** `marketing/referral/render.mjs` (untracked, run from the worktree) writes feed 1080x1350 and story 1080x1920 PNGs
  in Arabic and English. `next/og` was not used: the site's OG route has no Arabic font.
- **One source of words:** `messages/*.json` `referralAd` (also listed in `src/i18n/client-messages.ts`). The ad promises only
  what exists: the sender gets the reward, once, on one course, not combined, after the friend's first payment; the friend gets nothing.
- **Checked:** tsc, eslint, 684 tests, `next build`; popup in a browser in `ar` and `en` (opens after a simulated intro, once per
  visit, scrim and close work, no sideways scroll). Not checked: the API against a database (the live DB has no new column
  until the build applies the migration, so the browser run stubbed the API answer), Gmail and Outlook rendering, the real test email.
- **Open:** owner turns the switch on after the deploy and presses the test-copy button.

## 2026-11-19: who bears a discount code (platform, shared, or teacher)

- **Rule (owner):** every discount that existed before this is shared by teacher and platform, and stays so. A code now says who bears it: `PLATFORM` (platform only), `STANDARD` (teacher and platform, shared at the platform-share rate, the old default) or `TEACHER` (teacher only). A code a teacher generates is `TEACHER`; older teacher codes stay shared, and editing a teacher code never changes its funding.
- **Money:** `splitLine` takes a `teacherDiscount`: the platform share is taken from the price before it, so the teacher bears all of it (capped at the teacher's share, so pay never goes below zero). `OrderItem.teacherDiscount` stores the part of the line's discount that is the teacher's alone; `payments.ts` adds it back before splitting. Bundles and package sale prices are unchanged (shared).
- **Where:** `applyFundedCoupon` (`pricing-engine.ts`) is now the one place both the checkout page and `/api/checkout` apply a code; a teacher code is capped at `10000 - platformShareBp`; a course-limited platform code discounts only that course. Migration `20261130120000_coupon_teacher_funding` (enum value and column, additive). Admin: coupon form has the funding select and an optional course; platform-only needs a percent, teacher-only needs a course.
- **Open:** admin referral reward coupons stay platform-funded. Not pushed; the migration runs with the build after the owner approves.

## 2026-11-19: students moved to the UAE, country required at sign-up, invite email direction

- **Why:** students skipped the country or picked a grade under the wrong one (the grade list was one long select grouped by country). A student's country is the country of their grade; there is no separate field.
- **Migration** `20261130110000_students_to_uae`: every STUDENT with a grade in another country gets the UAE MOE general grade of the same level. No grade, or no active UAE grade at that level, means untouched. Runs with the production build after the owner approves the push; not run locally.
- **Sign-up, WhatsApp sign-up and Google "complete profile"** now use `src/components/CountryGrade.tsx`: country first (no default), then only that country's grades. The three server actions check the pair with `gradeInCountry` (`src/lib/catalog.ts`); the schemas require `countryId` for a student. The grade picker in the account page is unchanged.
- **Invite email (`course-email.ts`) and `emailLayout` (`mail.ts`):** direction was only on `<html>`, which Gmail and Outlook drop, so Arabic mail opened left to right. `dir`, `direction` and `text-align` are now on `<body>` and the wrapper div, and the gaps beside the lesson action and teacher photo follow the direction.
- **Students with no grade** get UAE grade 12 in the same migration (owner decision; "13" was a typo).

## 2026-11-17: invite unregistered students to a course (web notice and email)

- `/admin/subscribers` has a panel: pick a published course, see how many students have never registered for it (no entitlement at all; a lapsed buyer is not counted) and how many can get email, edit the four short texts, tick the confirmation and send. Each send does at most 150 students: an in-app notice (kind `NEW_COURSE`, so it is optional mail with an unsubscribe link), then the email, one at a time with a 0.6 s pause. Press Send again until "still to reach" is 0; a student gets one notice per course (`dedupeKey invite:<courseId>:<userId>`) and a mailed notice is never mailed again. Failed emails are retried on the next press.
- Code: `src/lib/course-invite.ts`, `src/app/[locale]/admin/subscribers/invite-actions.ts`, panel in `subscribers/page.tsx` (`maxDuration` 300). Strings in `messages/{ar,en}.json` under `office`.
- Not yet run against live data or the real mail provider. Check on production with a small course first; the 300 s limit on a server action is unverified until it runs on Vercel.
- Follow-up the same day: the owner's first press showed 0 emails with no way to tell why. The panel now has "Email me a test copy" (the exact invite to the signed-in admin's address only, nothing stored), a status line (notified in the app, emailed, waiting for email) and the result line also shows the in-app notices created. Students without an address, or who opted out of optional mail, still get only the in-app notice.
- WhatsApp: the panel has an optional tick "Also send on WhatsApp" (off by default, shown only when `WHATSAPP_INVITE_TEMPLATE` is set to an approved Marketing template; setup in `docs/whatsapp-otp.md`). It goes through the existing Meta connection (`sendWhatsAppInvite` in `src/lib/whatsapp.ts`), only to WhatsApp-verified numbers in international form, never under 13 or opted out, 150 per press, stops after 3 refusals in a row and shows Meta's error code. Sends are recorded in the new `Notification.whatsappAt` (additive migration `20261129100000_notification_whatsapp`). The test button also sends the WhatsApp copy to the admin's own number. Not yet run against Meta: the template does not exist until the owner creates and gets it approved.

## 2026-11-16: the second-country play block is off by default

- A student left a VPN on and the lesson player refused them ("opened from a different country"). The rule in `src/lib/play-limits.ts` (a play from a second country within 6 hours of another play on the same account) is now a per-course option, `Course.blockCountryChange`, default off for every course. Nothing is stored per student, so everyone who was refused can watch again as soon as this ships. The owner switches it on per course with a checkbox on `/admin/courses/[id]` (admin only; a teacher saving the form does not change it). Migration `20261128120000_course_country_check` is additive.
- Unchanged: "one person at a time" (parent and child), the IP cap `maxIps` (default 4 distinct IPs per day, which a VPN can also trip; clear or raise it on the course) and the device cap.

## 2026-11-16: full logging and Sentinel, the log coworker

- **Logging.** The site log now records what used to go to `console.*` or nowhere: payment failures (`payment.gateway`, `payment.orphan`, `payment.mismatch`, `payment.webhook`, post-commit steps), mail (`mail.send`), WhatsApp (`whatsapp.send`), video playback (`video.playback`), auth refusals (`auth.refused`), Gemini (`ai.error`), uploads and PDFs, database and schema health, rate-limit and OTP limits, Turnstile fail-open, support-ticket saves, cron heartbeats (`cron.<name>`), and browser errors (`client.*`, through the now public but rate-limited `/api/log` and the new `ErrorReporter`). Helpers: `src/lib/log-error.ts`, `src/lib/cron-log.ts`, `src/lib/client-log.ts`; `logEvent` gained a `sample` window to drop repeats. Every source is described in `docs/log-sources.md`.
- **Known problems.** `src/lib/log-catalog.ts` explains each known failure in both languages and says who acts (owner, coworker or nobody); `/admin/logs` shows it beside each line and lists the catalog.
- **Retention.** `/api/cron/retention` now prunes SiteLog too; an additive migration adds `SiteLog(level, createdAt)`.
- **Sentinel.** `src/lib/coworker/*`, `GET /api/cron/coworker`, `.github/workflows/coworker.yml`, tables `CoworkerCase` and `CoworkerControl`, a panel on `/admin/ai`. Contract and limits: `docs/coworker.md`. It ships in shadow mode (auto-merge off). `AGENTS.md` records the owner's one exception to the no-push rule.
- **Open (owner):** create the GitHub token and save it as `GITHUB_COWORKER_TOKEN` in Vercel; add the repository secrets `APP_URL` and `CRON_SECRET`; read its first pull requests, then turn auto-merge on at `/admin/ai`. Check whether `main` has branch protection that blocks the token. Not yet seen live: an end-to-end run against the real GitHub API (the engine is tested against a fake client only).

## 2026-11-10: open-items sweep (CI, Sentry, VdoCipher lock, least-privilege migrations, e2e)

- **CI was red on every push.** `npm ci` failed (lock written by npm 11, CI on Node 22 / npm 10), then the build failed prerendering `/sitemap.xml` with no database. Fixed: Node 24 in `.github/workflows/ci.yml`; `src/app/sitemap.ts` is `force-dynamic`. The check job passed in a clean worktree.
- **Error reporting.** `src/instrumentation.ts` (`onRequestError`) sends server errors to Sentry through `src/lib/sentry.ts` (plain envelope POST, no SDK; query strings dropped). Does nothing until `SENTRY_DSN` is set in Vercel.
- **VdoCipher domain lock.** `VDOCIPHER_WHITELIST_HREF=dhirwa.ae` adds `whitelisthref` to each playback token (`src/lib/vdocipher.ts`). Opt-in, so it can be switched off if the plan rejects it.
- **Least-privilege database.** The build migrates with `MIGRATE_DATABASE_URL` when set (`scripts/migrate-if-production.mjs`), so `DATABASE_URL` can become the limited role from `docs/db-least-privilege.sql`. Order is in the SQL header.
- **Teacher question import.** `docs/question-import-template.md`: the line format and six sample questions (they parse 6 of 6).
- **e2e.** Full suite 227 passed, 21 failed: every failure was `e2e/signup.spec.ts` still testing the old under-18 guardian rule. Updated it to `MINOR_AGE = 13` (guardian WhatsApp number; the old "under 13 refused" test now checks that a guardian number equal to the student's is refused). Signup and live specs then passed 52 of 52.
- `scripts/preview.mjs --prod` (launch config `seeded-prod`) builds and runs `next start` on the throwaway database.
- **Stale page after a server action: measured, not fixed.** Production preview, a student with no grade picking a country: 12 of 12 fresh visits update; returning visits (cookie cleared, same tab) stay on the old view about 1 in 15 (26/30, 36/40, 59/60, 56/60 across runs). Ruled out: the `/` to `/me` rewrite (stale on `/ar/me` too, and removing the rewrite did not help), a redirect instead of `revalidatePath` (still 1 in 40), hydration timing (still stale after a 1.5 s pause), `next-view-transitions` (its hook only acts on back/forward). Two modes seen: the action finished and set the cookie but React kept the old tree; or the POST had not finished after 8 s. A reload always shows the right page. Next is 15.5.28; next step is a minimal repro for the Next.js tracker, or retrying after a Next upgrade.

## 2026-11-11: student home order and new-course strip; teachers' manual

- Signed-in students see `/me` (a rewrite of "/"; the earlier `src/app/[locale]/page.tsx` is the visitor page). Subjects they already hold now come first in the ride and under "Continue learning"; each subject section below lists only the courses they have not joined. New `NewRoller` (`src/components/home/NewRoller.tsx`, CSS `.roller` in `brand.css`) loops cards of courses of their grade created in the last 45 days that they do not hold; it pauses on hover or focus and stays still for reduced motion.
- Arabic PDF manual for teachers (16 chapters, screenshots of the seeded preview, not of real accounts) was built outside the repo with headless Chrome. It is not committed: the repo is public.

## 2026-11-11: guardian age is 13; parent WhatsApp approval; parent watches for under-13s (local, unpushed)

- `MINOR_AGE = 13` (`src/lib/age.ts`). Under 13 a guardian must approve; 13 and over sign up alone (and may pay; the owner accepted that). Under-13 signups are now allowed (the old "too young" block is gone).
- Signup, phone signup and Google profile ask for the guardian's WhatsApp number (`guardianPhone`). `src/lib/guardian.ts` sends the link: WhatsApp when keys exist (template in `docs/whatsapp-otp.md`), otherwise the optional guardian email. The link page now needs a button press (`guardian/confirm/actions.ts`); with WhatsApp it creates the parent account by phone, links the child and signs the parent in.
- A parent of an under-13 child opens the child's lessons and live class from the parent account (`learnerFor` in `catalog.ts`; "Watch with your child" block on the child page). Plays, IPs and the plays cap are counted per learner, so parent and child share them. Rules in `src/lib/play-limits.ts`: never two people at once (15 min window), a second country within 6 hours is blocked, then the IP and play caps.
- Migrations `20261111100000_play_limits` and `20261111200000_guardian_whatsapp` are not applied yet. Terms and privacy text updated to 13. Open: have a lawyer check the 13 to 17 payment position; live classes have no concurrency check (external meeting link); build not run locally, because the build applies migrations.

## 2026-11-11: teacher-set subscription length and playback limits (local, unpushed)

- Every package type now takes "access days" set by the teacher (semester 120, year 365, revision 60 by default); saving days clears any old fixed end date. `src/app/[locale]/admin/actions.ts`.
- Per course: `maxPlays` (plays per lesson per student, empty = unlimited) and `maxIps` (distinct IPs per account per 24h, default 4, empty = off). New `PlayEvent` table logs each play; a refresh within 5 minutes is not a new play. Rules in `src/lib/play-limits.ts`, enforced in the VdoCipher player on the lesson page. Staff are exempt.
- Open: watch-time limits need VdoCipher licence rules (not wired); existing paid entitlements keep their stored end dates.

## 2026-11-08: Phone sign-in with WhatsApp codes (local commit, not pushed, switched off)

- **Flow** (`signin/OtpFlow.tsx`, `signin/otp-actions.ts`): number with the country-code list, 6-digit code on WhatsApp, then a short profile for a new number. `/signup` redirects to `/signin` when it is on; a "use a password instead" link keeps the old form. Off until `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_ACCESS_TOKEN` are set, so production is unchanged today.
- **Model:** table `OtpCode` (migration `20261110300000_otp_codes`): keyed hash only, 10 minutes, 5 tries, single use. A signed proof (`lib/otp.ts`) carries "this phone was verified" to the final step; the `otp` credentials provider in `auth.ts` turns it into a session. Teachers and admins are refused (password only). Sender: `lib/whatsapp.ts` (Meta Cloud API template; `WHATSAPP_API_BASE` overrides the host for tests).
- **Limits:** 3 codes per number per 15 min, 10 per network address per hour, 10 code checks per number per 15 min. No daily global cap. The code request never reveals whether a number has an account.
- **Legacy numbers** stored as typed (`0501234567`) are not opened by a code (that text fits several countries); the owner signs in with the password. Open: a link-your-number step.
- Tested with a stand-in for the Meta API (`e2e/otp.spec.ts`, skipped unless the variables are set; see `docs/whatsapp-otp.md`). **Not tested against real WhatsApp.** The setup guide for Meta, Google and Microsoft is in `docs/whatsapp-otp.md`.
- Password reset, receipts and consent mail still go by email.

## 2026-11-07: Easier sign-up (local commit, not pushed)

- **Social buttons** (`components/auth/SocialButtons.tsx`) on both `/signin` and `/signup`, each shown only when its keys are set. Google was already coded; **Microsoft** (`microsoft-entra-id`, keys `AUTH_MICROSOFT_ENTRA_ID_ID` and `_SECRET`) is new. Microsoft may create a student account but never opens an existing one (it does not vouch for the email like Google), and its account stays unverified until the email link is used. Neither is live: no keys are set in production.
- A social account now takes its language from the page the visitor was on (it was always Arabic), logs `signup_completed` with `method`, and lands on the home page after the finish step. Password sign-ups log `method: password`.
- **Guardian fields** show only after a birth date under 18.
- **Phone lookups** (sign-in, parent link, parent checkout) go through `findUserByPhone`, so a local number finds an account stored as `+971…`. This also fixes the parent paths, which only matched the exact text.
- Not done from the review: phone optional at sign-up, one combined sign-in/sign-up screen, email one-time codes, the terms line instead of a tick (lawyer first), Apple.

## 2026-11-07: Dynamic marketing backdrop (local commit, not pushed)

- New GSAP backdrop (`src/components/motion/Backdrop.tsx`, `MarketingBackdrop.tsx`, mounted in `[locale]/layout.tsx`): drifting ridgelines with scroll parallax, two soft lights, a pointer-led gold summit. Home, catalogue and `/teach` only; lazy chunk, so app pages never load GSAP. The intro is unchanged. Looked at in the browser in light, dark, Arabic and a 375 px phone (no console errors, no sideways scroll); not measured for frame rate. The signed-in student home is the same address as the public home, so it shows the backdrop too.

## 2026-11-07: Suggestion box with AI summary, terms tick on the Google step (local commit, not pushed)

- **Suggestion box:** public page `/suggest` (footer link). Anonymous on purpose: stores kind, text (phone numbers and emails masked), the signed-in role and locale, no name, email or user id. Tables `Suggestion` and `SuggestionDigest`, migration `20261110200000_suggestions` (the production build applies it on push). 5 notes an hour per address, honeypot field.
- **AI summary:** `/admin/suggestions` has a button that sends the notes no digest has covered yet (up to 100, each cut to 600 characters, masked again) to Gemini and stores themes, urgent items and next steps in the page language; the notes it read are marked so the next run reads only new ones. Needs `GEMINI_API_KEY`. Not tried against the live model: e2e runs with AI off, so only the box, the list and the schema are tested. The model call has a 45 s limit (`timeoutMs` in `askJson`).
- **Privacy page** now says the box is anonymous and the text goes to Google (Gemini) for the summary. Lawyer read still open. No retention rule yet for old suggestions.
- **Google profile step** now has the required terms tick; `termsAcceptedAt` is stored.

## 2026-11-07: Signup polish (local commit, not pushed)

- **Phone:** a country-code list (UAE, Saudi, Kuwait, Qatar, Bahrain, Oman, Egypt, or "other" to type +code) beside the number, in signup, the teacher form and the Google profile step (`src/components/ui/PhoneField.tsx`, `src/lib/phone.ts`). New numbers are stored as `+<code><number>`. Sign-in still accepts a local number: it tries the exact text, then every picker country (`phoneCandidates`), so old and new accounts both work.
- **Red star** after each mandatory label (`Req`), plus a "* required" note, with `required` on the inputs.
- **After signup** a student lands on the home page; a teacher, whose application waits for approval, gets a "Go to the home page" button.
- **Country:** the home now takes the country from the student's grade, so it is never asked again. Changing country means changing grade in Account (link on the home). `clearCountry` is gone.
- Open: a legacy local number and a new +code number for the same phone are two different strings, so signup will not catch that duplicate.

## 2026-11-07: Security and compliance audit fixes (local commit, not pushed)

- **Why.** The owner asked for a 12-domain security audit and a 20-point legal check, then for every fix that can be made in code. The findings were reported in chat, not in this public repository.
- **Sign-in.** A missing account now costs the same time as a wrong password (`NO_ACCOUNT_HASH` in `src/auth.ts`). Google sign-in needs `email_verified` and no longer links into an admin or teacher account: staff sign in with a password. New hashes use `BCRYPT_COST` (12, `src/lib/schemas/auth.ts`); old hashes keep verifying.
- **Cookies and routes.** The country and language cookies are `HttpOnly`/`Secure` in production. `src/middleware.ts` redirects a signed-out visitor from `/admin`, `/teacher`, `/parent`, `/orders`, `/account`, `/dashboard`, `/notifications` and `/complete-profile` to sign-in, because a streamed page answered 200 before its guard ran. `/api/blob/upload` answers a bad body with 400, not 500.
- **Messages.** The browser gets only the namespaces client components read (`src/i18n/client-messages.ts`); `/admin` and `/teacher` add the staff dictionary through `StaffMessages`. A vitest check fails the build if a client component reads a namespace that is not listed. This removes the admin labels from every visitor's page and cuts the dictionary by about 64%.
- **Legal.** Signup has a required terms and privacy tick box, and the time is stored in `User.termsAcceptedAt`. The privacy policy now states where data is processed, the legal basis, the language cookie and the unsubscribe switch, and shows its real date (`PRIVACY_VERSION` is `2026-11-07`). The footer, privacy and terms show the seller name, address and licence number only once the owner fills them in the admin settings. **The new privacy wording needs a lawyer's read.**
- **Email.** Optional mail (reminders, answers, progress notes) carries an unsubscribe link and the `List-Unsubscribe` one-click headers. `/api/unsubscribe` checks an HMAC of the user id. The account page has the same switch. Receipts and system mail always send (`isOptionalKind` in `src/lib/unsubscribe.ts`).
- **Colour.** The light-mode Saudi, Kuwaiti and Bahraini line colours were darkened to pass contrast (Bahrain was 2.74:1).
- **Repo.** The business-plan `.docx` is untracked and ignored (its history stays until the repo is private). The Neon host is gone from the docs. `docs/db-least-privilege.sql` creates the limited app role.
- **Migration.** `20261110100000_email_optout_terms` adds two nullable `User` columns. `scripts/migrate-if-production.mjs` applies it in the Vercel Production build before `next build`, so pushing `main` migrates. Every `User` query selects the columns, so the build order matters (code without them fails with P2022, the 2026-11-05 outage). `/api/health` checks both columns.
- **Owner actions left.** Make the GitHub repository private. Run `docs/db-least-privilege.sql` and point Vercel's `DATABASE_URL` at the new role. Fill the seller name, address and licence in the admin settings. Create a support mailbox and set `SUPPORT_EMAIL`. Decide VAT-inclusive display before VAT is switched on. Dependency advisories (postcss inside Next, a nested zod) stay as the owner decided in audit item #23.

## 2026-11-07: Full redesign, intro, dark mode and reworded copy (branch `redesign-2026`)

- **Why.** The owner asked for the whole site and the intro redone with Apple's guidelines and GSAP, and the wording
  redone with the highest-starred open translator as a reference. Same name and logo.
- **Design.** `DESIGN.md` and `docs/brand/dhirwa-dna.json` are rewritten; read them instead of the Contour notes in older
  entries. Neutral grounds, ink pills, gold only for what a student reached or earned. Token names stayed, so call sites
  did not rename. Device-following dark mode with a toggle (`public/theme-guard.js`, `ThemeToggle`). Phone tab bar for
  signed-in users (`TabBar`). Summit, hop-scene, Landmark and the network map's board are deleted.
- **Motion.** GSAP on marketing pages only: `components/brand/Intro.tsx` and `components/motion/Motion.tsx`. Native scroll.
- **Copy.** 374 of 1,435 Arabic strings changed, plus the English that went with them. Legal text is untouched. One term
  per concept (DESIGN.md §8). LibreTranslate ran locally over every string as a reference and was weak, so Arabic is
  hand-written and `docs/copy-review-2026-11.csv` lists translator output, final text and reasons. Course is now دورة,
  not كورس, across the site. `messages-parity.test.ts` guards keys and placeholders. Unused keys were deleted.
- **Preview.** `node scripts/preview.mjs` (launch config `seeded`) runs port 3200 on a throwaway database and seed.
- **Out of scope.** Transactional emails and PDF receipts keep the old look.
- **Release check on a production build.** `next dev` hid two bugs, so the suite was also run against `next build` and
  `next start`. Both bugs are in `main`, and neither comes from the redesign.
- **Fixed: English signed-in home in Arabic.** The signed-in rewrite in `src/middleware.ts` skips the intl middleware, so
  no locale header was set and next-intl could fall back to Arabic. It was live: `https://dhirwa.ae/en` with a session
  cookie served `/ar/...` and `/en/en` links. The rewrite now sets the header, and `e2e/student.spec.ts` covers it.
- **Open: a tap can leave the page stale in production.** After a server action the page sometimes keeps the old view
  until a reload. Choosing a country is the clearest case. The action saves and the response holds the new page, but React
  never commits it: the transition lane stays suspended with no ping, and every promise it waited on is fulfilled. Measured
  with a local probe: the page updated in 6 of 12 fresh visits, 7 of 12 with the service worker blocked, 9 of 12 returning
  visits. Cause not found. The confidence tap on a lesson failed the same way in earlier runs. The country test in
  `e2e/student.spec.ts` stays strict and fails on this: 214 passed, 4 failed, 2 skipped on the production build.
- **Test fixes.** The reset tests matched Next's route announcer as well as the real message, and `live.spec.ts` checked
  the refusal before it had happened. The grade count on the student home now uses a plural.
- **Released.** The owner approved the push on 2026-11-07. `39b307d` is on `origin/main` and live on dhirwa.ae, checked
  signed out in `ar` and `en` on phone and desktop. The English fix is confirmed there with a fake session cookie.
- **Open.** The stale page after a server action, and the footer contact address (`CONTACT_EMAIL`), which still shows a
  personal Gmail.

## 2026-11-06: Receipts CSV, teacher receipt columns, referral list, existing-student DOB

- `/admin/finance/receipts/export?period=YYYY-MM` exports one row per issued document with its
  `receipt_pdf_url`. The tax page links it. A CSV cell cannot embed a file; the URL is the practical
  attachment. The teacher earnings CSV adds receipt number, acknowledgement time, corporate tax and
  `paid_out`.
- The payout column arrived after the first sales, so a migration backfills historical
  `instructorPayout = instructorNet`. The corporate tax was off, so this is the correct historical payout.
- Admin → Marketing now lists referrals, their status, discount and reward coupon. The percentage settings
  remain in Admin → Settings.
- A student with no birth date gets a non-blocking card on the dashboard. The server action validates and
  stores it; existing access is unchanged.
- Verified: `npx tsc --noEmit`, 323 unit tests, `npm run build`. The admin CSV routes were not browser-tested.

## 2026-11-06: Model 1, every market charged in AED

- **One charged currency.** `Sku.aedPrice` is the amount actually charged. A package already priced in AED
  uses its own price when no explicit AED price is set. Every other package needs an AED price to be sold
  online; without one the site shows “payment opens soon”.
- **Checkout is AED.** `priceSkus` prices the cart in AED, so Ziina is the only gateway needed. The local
  price stays on the course page and at checkout as a labelled reference. `OrderItem.displayPrice` and
  `displayCurrency` keep what the buyer saw for the receipt and audit.
- **Admin.** The package form and the rental form now have an “AED price (charged)” field. Leaving it empty
  pauses online sale for that package. The local price is unchanged.
- **Copy.** Checkout says the local list price, the AED charge, and that the buyer’s bank may add an FX fee.
  Receipts show the local reference and state the AED charge.
- **Rate suggestion.** Admin → Settings stores an AED-per-unit rate for each non-AED currency. A package or
  rental form has a “use today’s rate” checkbox; when the AED price is empty, saving computes it from the
  local price and the stored rate. The AED price remains the charge; checkout never reads the rate.
- **Conversion notice.** The course page, checkout and receipt state that the final amount is charged in AED
  and the local amount is an approximation. When a rate is saved, the course page and checkout show it, for
  example “1 OMR ≈ 9.55 AED”. Receipts keep the local list price per line.
- **Open.** Set an AED price on every sellable package. Confirm Ziina’s international-card support and the
  exact international fee in writing (about 4.1% + AED 1). The migration `20261109205000_aed_charged_prices`
  is written but not deployed.

## 2026-11-06: Market currency, referrals, receipts and tax, simple parent purchase, age assurance

- **Market currency.** `activeGateway` is the one truth; Stripe is now opt-in per currency with `STRIPE_CURRENCIES`
  instead of catching every currency. `canCharge` and `chargeableCurrencies` feed a “payment opens soon” note on
  cards, course pages and subject tiles. `cheapestSku` never compares prices across currencies. `priceSkus` reports
  a currency that differs from its course country; `STRICT_CURRENCY=1` turns the report into a refusal after the
  data audit.
- **Parent buys without a link.** A parent can enter a registered student’s phone at checkout, confirm a masked
  name, and attest guardianship. Access goes to the student; the parent still needs the student’s code for
  visibility. `Order.beneficiaryDeclaredAt` records the declaration. The student is notified when the course
  arrives.
- **Referrals.** One code per person, platform-funded on both sides, teacher pay calculated before the discount.
  `Order`/`OrderItem`/`LedgerEntry` carry `platformDiscount`; the platform share absorbs it and can never go
  negative. One reward coupon per family, owner-locked, after the first payment. Settings live in Admin → Settings.
- **Receipts and tax.** A numbered `Document` per paid order (invoice, credit note on refund) with a gapless
  `DocumentSequence`, snapshot seller/buyer/lines, and an English PDF in Blob. Per-market VAT lives on `Country`
  behind the global master switch. The 9% corporate-tax contribution is a contractual deduction from teacher pay,
  off by default. Teachers acknowledge each receipt and each monthly statement; `/api/cron/statements` issues
  statements on the 1st. `/admin/finance/tax` exports a VAT201-style CSV and PDF per market and currency.
- **Age assurance.** Signup asks for a date of birth, blocks under-13, and emails a guardian a confirmation link
  for under-18s. Live, AI grading and self-purchase require a verified consent. A parent purchase records the
  verification. Legacy consent rows are grandfathered in the migration. Privacy copy updated.
- **Compliance docs.** `docs/compliance/` now holds the ROPA, processor/DPA register, data-residency recommendation
  and licensing questions.
- **Cleanup.** Removed the unused `gsap` and `lenis`. Fixed the stale `summit-scene` reference and the “no GSAP”
  claim. Live avatar was never in the code; the idea is dropped.
- **Open.** Migrations are written but not deployed. The legal name, licence, address and TRN are still the
  owner’s. Referral percentages, VAT and corporate tax are all off until the owner sets them. The currency audit
  must run before `STRICT_CURRENCY=1`. Receipt PDFs are English-labelled; the Arabic copy is the HTML receipt.
  DPA acceptance and the MASDAR questions are owner actions.

## 2026-11-06: AI cost logging, teacher credentials, Terms clauses, accessibility, funnel

- **AiRun.** Every model call now records kind, model, token counts, the student when a minor's work was sent, and
  the outcome. Never the prompt or the reply. The table is in the health check, so a missing migration fails loudly.
- **Teacher credentials.** Years teaching and a qualification, optional and masked like every public text, shown
  under the teacher's name. "Who teaches my child" now has something behind it.
- **Terms.** Three sections for what had none: teacher content stays the teacher's with a licence to host and
  translate; student work stays the student's with a licence to mark and show it to them and their guardian; AI
  output is a suggestion a human decides; third-party video and a copyright takedown contact.
- **Superlative removed.** "Your country's best teachers" was unsubstantiated and aimed at parents; it now says
  what is true, that teachers are approved for the curriculum.
- **Accessibility statement** at `/accessibility`, linked from the footer and the sitemap, with what is in place,
  what we do not control, and a five-day response promise.
- **Funnel dashboard** at `/admin/funnel`: course views, checkout starts, orders paid attributed, and paid orders
  by currency for the last 30 days. Each person is counted once per day per step, which the page says.

## 2026-11-06: Conversion batch one (free unit, best value, phone hero, grades, signup)

- **The free first unit is now visible and one click away.** The header carries "watch the first unit free"
  beside Subscribe, the unit summary wears a "first unit free" badge, and free lessons say so in their row.
  It was the strongest risk reversal on the site and nothing labelled it.
- **"Best value" is computed, not asserted.** The badge now goes to whichever plan actually has the lowest
  price per lecture, from `effectivePrice` and `lecturesIn`. The semester card had it unconditionally, next to
  real savings numbers.
- **The phone hero starts at the headline.** The intro is skipped below 768px and the top padding drops from
  `min(80vw,20rem)` to `min(45vw,10rem)`, which was putting both CTAs below the fold on a 667px screen.
- **The grade range is consistent.** Only grades 10 to 12 exist in the catalogue; the metadata said so and the
  hero said "grades 1 to 12". The hero and the catalogue lede now say 10 to 12. Dashed grade stations are no
  longer links: a parent who tapped one landed on "no subjects yet".
- **Signup keeps the guardians consent tick** after a failed submit. The password is still not echoed back into
  the HTML, which is why that field alone is re-entered.
- **The three trust reassurances already in the translations** (one device, card payment, Arabic and English)
  are rendered under the hero instead of sitting unused.

Verified: 264 unit tests, build, and 72 e2e (public, signup, checkout, roles) across both locales and viewports.

## 2026-11-06: Consent and terms are recorded against the right document

The signup guardian consent stored `CONSENT_VERSION` from `live-rules.ts`, the live-lecture wording, so the row
could not prove which privacy text a guardian agreed to. A new `src/lib/legal.ts` holds `TERMS_VERSION` and
`PRIVACY_VERSION`; signup records the privacy one, and live-lecture consent keeps its own version.

Nothing recorded a buyer accepting the terms either. `Order` now carries `termsVersion` and `termsAcceptedAt`,
written by the checkout route when the order is created (the act of pressing Pay). Orders an admin creates leave
them null, because that is not a purchase acceptance.

`e2e/signup.spec.ts` now asserts the stored consent version is the privacy one. Bump the constants when the text
at `/terms` or `/privacy` changes.

## 2026-11-06: Account erasure, the promise the policy already made

The privacy page has always said "you can ask to delete your account at any time", and no such path existed.
It could not exist as a real delete either: `Order.userId` and `Order.beneficiaryId` are `onDelete: Restrict`,
because an invoice has to survive for accounting and tax.

Erasure now anonymises instead. `User.deletedAt` marks the account; `eraseAccount` deletes every row that is the
person's own activity (submissions and their Blob files, questions, practice/exam/quiz attempts, lesson views,
review schedule, progress, attendance, notifications, tokens, device, parent code and links, guardian consents,
special requests, entitlements), detaches analytics rows from the person while keeping the counts, drops their
support tickets, then blanks name, phone, email, photo, bios, grade and password (replaced with a value no
password can match). Orders and ledger entries stay, pointing at the anonymous row. Sign-in and any live session
are refused for a deleted account.

Staff are refused: courses, assignments, exam papers and bank items point at them with `ON DELETE RESTRICT`, so
their removal goes through support. The account page shows the "delete account" form only to students and parents.

Verified by `e2e/erasure.spec.ts` in both locales and viewports: after deleting, the row is anonymous, the lesson
view is gone, and the old phone number can no longer sign in.

## 2026-11-06: Refund policy rewritten to say one thing

The refund page opened with "all sales are final", then promised a 30-day refund window for two cases, and the
checkout consent line repeated the harsh half at the moment of payment. That is both internally contradictory and
hard to defend under consumer-protection rules that survive contract terms.

It now opens with the actual rule: the content unlocks on payment, so there is no change-of-mind refund for a
package already opened; if something went wrong we refund in full; and nothing in the policy limits a statutory
right. The refund list gained unavailable-or-materially-different and unauthorised-payment. The suspension clause
now says a refund may be declined "without affecting any right the law gives you". The Terms clause and the
checkout consent line were aligned to the same sentence.

Still the owner's: the legal entity name, licence, address and TRN, without which the policy cannot name who is
selling.

## 2026-11-06: sslmode switched to verify-full

`DATABASE_URL` ended in `sslmode=require`, which `pg-connection-string` 8.x treats as `verify-full` but warns
about. It now says `sslmode=verify-full` in `.env.local` and in Vercel Production and Preview.

The Vercel variable is sensitive, so it cannot be read back: `vercel env pull` returns `[SENSITIVE]`. It was
replaced through `vercel env update` with the same connection string used locally, after checking that host
(the pooled Frankfurt endpoint), database and role match what the launch
checklist documents for production. The production deployment was then rebuilt from the same source
(`vercel redeploy`, no local upload) and re-aliased to dhirwa.ae.

Verified: `prisma migrate status` from `.env.local` prints no SECURITY WARNING and reports the schema up to
date; the live site renders and `/api/health` answers 200 after the redeploy.

## 2026-11-06: DMARC and SPF fixed

Two records were wrong or missing on `dhirwa.ae`. `_dmarc` contained the literal placeholder from the checklist,
`rua=mailto:<an inbox you read>`, so reports had nowhere to go, and the root had no SPF at all (DKIM was fine).

Now published through the Vercel DNS API and confirmed on 1.1.1.1 and 8.8.8.8:

- `_dmarc` TXT: `v=DMARC1; p=none; rua=mailto:dmarc@dhirwa.ae`
- root TXT: `v=spf1 include:amazonses.com ~all`

`p=none` stays until reports look clean; `dmarc@dhirwa.ae` is received by the Resend inbound MX already on the
root. SPF sits on the root because the `send` host is a CNAME to Resend's infrastructure and cannot also carry a
TXT record. DMARC passes on DKIM alignment regardless, so the SPF is hygiene rather than the load-bearing record.

## 2026-11-06: Migrations run in the production build

The outage on 2026-11-05 happened because code shipped ahead of its schema. The fix that stops it repeating is
now in the build: `npm run build` runs `node scripts/migrate-if-production.mjs` before `next build`, and that
script runs `prisma migrate deploy` only when `VERCEL_ENV=production`. Preview builds run branch code, and a
branch can carry an unreviewed migration while Preview points at the same Neon project, so previews must never
migrate. Locally `VERCEL_ENV` is unset, so `npm run build` never touches production.

Verified: preview and unset print "skipping migrations" and contact no database; the production path was run by
hand against Neon and reported "No pending migrations to apply"; a local `npm run build` skipped and compiled.

## 2026-11-05: Release deployed, health endpoint hardened

`main` was 27 commits ahead of `origin`; the live site was still `32b8c01`. Pushed (`0a17396`) and Vercel built
it. Verified against production: home and courses render, signup asks for a guardian, the privacy page states the
180-day window and no longer lists Daily, `/api/health` answers 200 with the new schema assertions, and
`/api/cron/retention` answers 401 (route deployed, `CRON_SECRET` not set yet).

`/api/health` now fails with 503 when a column or table the code selects is missing, so today's outage would
have been visible to a monitor instead of hiding behind a 200. Results are cached for 30 seconds.

Still the owner's: `CRON_SECRET`, `sslmode=verify-full`, the DMARC `rua` placeholder and the missing SPF
record, 2FA on the five dashboards, and the Neon restore drill.

## 2026-11-05: Production outage, cause and fix

**Symptom.** dhirwa.ae answered 200 but every page rendered the error boundary ("حدث خطأ"), and the browser
console showed a server-components render error with only a digest.

**Cause.** The deployed code was ahead of the production schema. `origin/main` (`32b8c01`) selects
`User.liveApproved` through `cardInclude` (`src/lib/catalog.ts:104`) and reads `User.passwordChangedAt` in
`auth()`; neither column existed. Six migrations were pending on Neon, the newest applied being
`20261106120000_teacher_countries`. Postgres returned `P2022 column does not exist`, the query threw, and
because the shared header reads the session, every route failed. `/api/health` still answered 200 because it
only runs `SELECT 1`, which is why this could not be seen from an uptime check.

**Fix.** `npx prisma migrate deploy` against Neon, with the owner's approval. Six additive migrations applied;
`prisma migrate status` now says the schema is up to date. Verified by rendering `/ar`, `/en` and `/ar/courses`:
real headings, zero console errors.

**Lesson.** The handoff already said "deploy must run `prisma migrate`". It was still missed, so the health
endpoint now hides a class of failure that matters more than connection loss. Consider making it check a
column the newest migration adds, or have the deploy run migrations automatically.

## 2026-11-05: Three-angle review (critic, UI, security) and its fixes

**Why.** The owner asked for three independent senior reviews of the whole platform: an adversarial critic,
a UI engineer and a security engineer. Each worked read-only and returned findings with `path:line`. The
merged plan is `~/.claude/plans/release-3-agents-one-zesty-whale.md`; this entry records what was built.

**The three that mattered most.**

1. **Password rules disagreed in six places, and sign-in validated policy, not credentials.** A teacher
   approved through `/teach` (8–11 characters) or an admin who changed their own password to 10–11 could
   never sign in again. One `PASSWORD_MIN`/`PASSWORD_MAX` now feeds every creator; sign-in only checks the
   credential. The minimum is 8, matching the copy students already read.
2. **The privacy policy was false in two places.** Support messages were documented as deleted after
   handling and analytics as purged at 180 days; neither happened, because the purge died with the
   reminders route. There is now a daily `/api/cron/retention` job (behind `CRON_SECRET`) that deletes
   behavioural events after 180 days and closed tickets after 90, and the policy states those periods.
3. **A minor's work went to Gemini with no consent record.** Automatic grading now requires a
   `GuardianConsent` row, which signup collects: a guardian's name and a checkbox, written in the same
   transaction as the account. `GuardianConsent.parentId` is nullable and rows carry a `source`.

**Also shipped.** `opensAssignment` now checks `startsAt` (the bug `hasPlan` had already fixed for exams);
malformed Basic-auth headers 401 instead of 500; unpublished covers are not served; promotion links go
through `safeNext`; `/api/checkout` and the staff password change are throttled, and the two `chpw:`
throttles actually record failures now. Signup and `/teach` no longer reveal which address has an account.
`applyPaymentOutcome` only treats the event insert's unique violation as a replay. Stripe refunds carry an
idempotency key. Exam and practice questions have accessible names; the password reveal is 44px; anchor
targets land below the sticky header; `.btn-outline` follows `DESIGN.md` §7; lesson state is spoken;
`--color-up` reaches AA on paper; map stations use the router `Link`; six copies of the field styles became
one; admin tables wrap instead of scrolling sideways. Nine `pick()` sites the first sweep missed, the dead
Daily path and the dead `masteryOf` are gone. `docs/HANDOFF.md`, `AGENTS.md`, the gap plan, `remaining.md`,
the launch checklist and the privacy processor list no longer describe Daily, a Basic-auth gate or a
reminders cron.

**Verification.** 262 unit tests, `tsc` and `npm run build` green. The full Playwright suite ran 190 passed
and 4 failed, and all four were the same case: the new consent checkbox on `/signup` (16px input, label on
one line at Arabic desktop width). The row now has a 44px height and the tap-target spec treats a wrapped
checkbox's label as its target; that spec then passed 12/12 and `e2e/signup.spec.ts` 8/8. New specs:
`e2e/signup.spec.ts` (consent recorded; no consent, no account) and `e2e/retention.spec.ts` (the job
refuses callers without the secret).

**Follow-up: the two tests the audit asked for.** `e2e/security.spec.ts` proves the parent-link code stops
after ten wrong tries (the correct code is refused too, and no `ParentLink` row is written) and that a password
reset ends a session that was already open. Both were run red with the protection removed. The session test is
only observable if the JWT re-checks the user row on every request, so `RECHECK_MS` reads
`SESSION_RECHECK_MS` (default five minutes) and the e2e harness sets it to 0. The parent-link test waits for
each server action's response; the first version used fixed sleeps and silently skipped attempts.

**Home page data cache.** The comment said a five-minute `revalidate` kept the home page fast; it did
nothing, because `SiteHeader` reads the session in the layout and that makes every route dynamic. The route
now says so plainly, and the catalogue queries are wrapped in `unstable_cache` (production only) with the
same five minutes. Measured against a throwaway database: 533 ms cold, then 44 ms and 28 ms. Making the
page itself cacheable still means moving the session out of the header, which is unchanged below.

**Deliberately not done.** Moving the unread-badge query out of `SiteHeader`. The header calls `auth()` and
a notification count in the shared layout, which is what makes every route dynamic, so the home page's
`revalidate = 300` never applies. Fixing it means a session endpoint plus a client header — a redesign of
the auth UI, not a one-file change — and it should be its own reviewed piece. Also left alone: the local
`panel` constant in `parent/page.tsx` (4px of padding drift), and the metadata ternaries that choose
between two whole sentences rather than two stored fields.

## 2026-11-05: Audit items 31, 29, 56, 46 and 55 (last five code items)

**Why.** These were the last five code items in `docs/audit.md`; #47 is left and it is an environment string.

**What changed.**
- **#31, the language fallback.** `pick(ar, arabic, english)` already existed but reached only three files. A codemod
  (`ar ? xAr : xEn` → `pick(ar, xAr, xEn)`) moved 161 call sites in 56 files. Four icon ternaries (`ar ? ArrowLeft :
  ArrowRight`) and the deliberate bilingual subtitle on `courses/c/[country]/[level]` stay as they are. `pick()` has a
  new unit test.
- **#29, subscriber dates.** `admin/subscribers` formatted every end date in `Africa/Cairo`. Access ends on a day
  boundary in the course country's zone, so a Kuwaiti student's last day could read a day early. Both pages now format
  per course zone; the detail page's live-session start does too. Account-level events (signup, last seen, orders) keep
  the office day.
- **#56, scoped search.** `matchesQuery` from `src/lib/arabic-search.ts` now powers four more boxes: the course page
  narrows its unit trail (`filterUnits`, new and tested), the course's homework list filters by assignment title, the
  teacher questions page filters by question, student or lesson, and the teacher roster filters by name, phone, course
  or lesson. New keys in `common`, `catalog`, `homework`, `teacher` and `questions`.
- **#46, dedupe.** `generateMetadata` and the page body each queried `courses/[slug]` and `teachers/[id]`. Both now share
  a React `cache()`d loader. `now` is captured inside the loader so the two callers cannot key differently.
- **#55, tap targets.** Measured live with a new `e2e/tap-targets.spec.ts` rather than trusting the 2026-11-01 count.
  Three remained: the wordmark link (37px tall), short footer links (26px wide) and the visually-hidden skip link, which
  is exempt by design. The first two are fixed. The spec runs in both locales at phone and desktop width.

**The e2e suite was red before this work, and is green after it.** Two causes, both reproduced on `060900b`:
the 2026-11-05 live seed gives `studentAe` a whole-course grant, so the two checkout tests that expect a 400 price
found nothing; they now sign in as a new `studentAe2`, seeded with the same grade and no entitlement. And `oneDevice`
binds an account to one browser fingerprint, so every Playwright project after the first was blocked on the live join
page; the live spec now releases the account's device first (`clearDevice`).

**Open.** #47: set `sslmode=verify-full` in `DATABASE_URL` (Vercel and `.env.local`). That silences the
`pg-connection-string` 8.x warning; behaviour is unchanged under `pg` 8.23. Steps are in `docs/launch-checklist.md`.

## 2026-11-05: Reminders removed from the system

Owner decision, taken deliberately after the earlier "switch it off" step was reversed: remove it
rather than keep it dormant.

- Deleted `src/app/api/cron/reminders/route.ts`, `.github/workflows/reminders.yml`, the
  `vercel.json` cron entry, and the two assertions that expected the route to answer 401
  (`e2e/public.spec.ts`, `scripts/smoke.mjs`).
- **This also ends the weekly parent digest, the owner's morning briefing and the 180-day analytics
  purge**, because all three lived in the same route. Nothing calls them now.
- The `EXPIRING` and `LIVE_SOON` values remain in the `NotificationKind` enum in the database. The
  code no longer writes them, but shrinking a Postgres enum means recreating the type on a live
  table — not worth the risk for two unused labels. Existing rows with those kinds are harmless.
- The owner can clear them whenever they choose:
  `DELETE FROM "Notification" WHERE kind IN ('EXPIRING','LIVE_SOON');`
- Also recorded: audit items **9, 17, 23 and 33 are declined** at the owner's decision.
- Verified: 250 unit tests, `npx tsc --noEmit`, `npm run lint` (0 errors), `npm run build`.

## 2026-11-05: Audit items 6, 34, 35, 40 — CSP, AI disclosure, honest privacy copy, schedulers on

- **#6 A script policy that actually blocks.** `src/middleware.ts` now issues a per-document nonce and
  sets `default-src 'self'`, `script-src 'self' 'nonce-…'`, `object-src 'none'`, `base-uri 'self'`,
  `form-action 'self'`, `frame-ancestors 'none'`, plus the three player origins in `frame-src`. The
  nonce goes on the request too, because that is how Next stamps its own streamed inline scripts.
  `'unsafe-inline'`/`'unsafe-eval'` and websockets are dev-only. The one hand-written inline script
  (the intro guard) moved to `public/intro-guard.js` so nothing needs an inline exception; `'strict-dynamic'`
  is deliberately avoided because it would block that non-nonced file. Verified in **production mode**:
  header strict, all 30 script tags nonced, a real browser loaded `/ar/privacy` with zero CSP
  violations. `e2e/public.spec.ts` asserts the header and the guard file.
- **#34 Automatic AI grading is opt-in per course.** New `Course.aiGrading` (additive migration,
  default false) with a toggle in the admin course form; the submit action only queues a suggestion
  when the course opted in. The privacy policy now names Google (Gemini) as a processor and says what
  is sent, in Arabic and English.
- **#35 The privacy policy now describes the analytics that exist.** The cookies section claimed
  "strictly necessary only, no analytics" while `AnalyticsEvent` rows are written per account and per
  device id. Rewritten in both languages: first-party events in our own database, no third-party
  tracker, no sale of data, consent banner promised if an external tracker is ever added.
- **#40 The scheduled jobs are on again.** `vercel.json` runs the daily 05:00 cron and
  `reminders.yml` runs every ten minutes. **This will go red until `CRON_SECRET` matches between
  GitHub and Vercel** — that failure is the signal, not a regression.
- Verified: 248 unit tests, `npx tsc --noEmit`, `npm run build`, `e2e/public.spec.ts` 7/7 (ar).
  Deploy note: three new columns (`Course.aiGrading` and the earlier two) exist only in migrations —
  a deployment that skips `prisma migrate` will fail every course query.

## 2026-11-05: First five audit fixes (items 1, 2, 3, 5, 24)

Chosen from `docs/audit.md`: the four S1/S2 items that were small, plus the leaderboard bug.

- **#1 Exams no longer open for free.** `courses/[slug]/exams/[examId]/page.tsx` and `startExam`
  require the course's staff, a **running** plan, or an attempt the student already owns. First cut
  used `hasPlan`, which ignored `startsAt`, so a plan bought for next term would have opened a paper
  early; `hasPlan` now checks the start too (it was documented as "what homework needs" but nothing
  called it). A student whose plan has ended keeps sight of a result they already sat, and may resume
  an attempt they legitimately started. Covered by `e2e/exam-access.spec.ts` — four cases: no plan,
  future plan, expired plan with a sat paper, running plan — plus `assignments.test.ts` for the rule.
- **#2 The parent-link code is no longer brute-forceable.** `linkChild` now allows ten tries per
  parent per 15 minutes and counts every failure, including an unknown phone, and compares the stored
  hash with `timingSafeEqual`. Six digits is a million-wide space; the window is what closes it.
  No automated test yet — an e2e needs eleven UI submissions, noted as a follow-up.
- **#3 A password reset now ends existing sessions.** New `User.passwordChangedAt` (additive
  migration), stamped by all four existing-user password writes (self change, admin change, admin
  reset, token reset). The JWT carries the value from sign-in and the 5-minute database re-check
  refuses a token whose stamp no longer matches. Worst case an old session survives five minutes
  instead of seven days.
- **#5 CSV exports can no longer carry a formula.** `csvCell` prefixes values starting with
  `= + - @` or a control character with an apostrophe. Covered by two new cases in `csv.test.ts`.
- **#24 The leaderboard no longer double-counts XP.** `awardPractice` returned the running total
  (`saved.xp`) and both callers stored it on the attempt while the leaderboard sums attempts; five
  5-XP runs counted as 75. It now returns the XP earned by that attempt. This also fixes the "XP
  earned" label on both result screens (#25).
- Verified: 241 unit tests, `npx tsc --noEmit`, `npm run build`, and e2e `exam-access`,
  `reset`, `lessons` all green on ar-desktop.

## 2026-11-05: Instructor comparison block on the subject page

- When several teachers publish a course for the same grade and subject, the catalogue used to list
  their courses flat with no way to see who is who. The subject page now opens with one card per
  teacher, above the course list, and the card leads into that teacher's course.
- `src/components/teachers/InstructorCard.tsx` and `InstructorBlock.tsx`: photo (or the initial in a
  circle), name, bio clamped to three lines with a cross-language fallback, a live chip when
  `liveApproved`, the summed lesson count, "open the course" and a link to the existing
  `/teachers/[id]` page. One card per **teacher**, not per course: a teacher with two courses for the
  subject gets one card and their lessons are summed.
- **Shows nothing about students.** No counts, no averages, no outcomes — those are minors' data and
  comparing teachers on work they set would mislead. There is no rating or review data anywhere in
  the schema, which is why none appears.
- Renders for a single teacher too, so the layout never changes shape. No migration was needed:
  `Course` has only an index on `(gradeId, subjectId)`, so two published courses can already share
  them.
- `cardInclude` in `src/lib/catalog.ts` now also selects `instructor.photoUrl/bioAr/bioEn/liveApproved`;
  every existing caller ignores the extra fields.
- Verified: `e2e/instructors.spec.ts` (two teachers, one teacher, profile link) green on ar-desktop
  and en-desktop; 239 unit tests, `npx tsc --noEmit`, `npm run build`.

## 2026-11-05: Exam readiness index on the course page

- Wave-1 item #1. `src/lib/readiness.ts` is pure and unit-tested (10 tests): coverage of openable
  lessons (35), practice accuracy from `PracticeAttempt.marks/maxMarks` (35), the one-tap confidence
  share (15) and recency decayed over 14 days (15), with the weights renormalised over the signals a
  student has actually produced.
- **Honesty rules baked into the maths:** no practice means the score is capped at 55 — watching is
  not readiness — and the card says exactly that. A unit is only named as the gap when it has at
  least three marked attempts and sits under 80%; otherwise the gap is the unit with the most
  unfinished lessons. Nothing predicts a grade the teacher has not given.
- Rendered as one card under the progress bar on `courses/[slug]`, carrying `data-readiness` for the
  tests. Readiness is only computed for a signed-in non-staff student.
- Caught while wiring: the page already declares a **local** `opens` helper, so importing the
  `opens` of the same name from `lib/learning` shadowed it and used it before its declaration — a
  temporal-dead-zone crash. The import was dropped and the local helper reused.
- Verified: 239 unit tests, `npx tsc --noEmit`, `npm run build`, and `e2e/lessons.spec.ts` (4 tests,
  ar-desktop) asserting the score is an integer in range and stays capped without practice.

## 2026-11-05: One-tap confidence after each lesson

- Wave-1 item #2. `LessonConfidence` enum (`GOT_IT | SHAKY | LOST`), nullable on `LessonView`
  (migration `20261105140000_lesson_confidence`). Null means "not answered", never "lost", so
  existing rows keep their meaning.
- After a lesson is completed, three small buttons appear under it; one tap stores the answer and
  the current one shows pressed (`aria-pressed`). No text box, no reminder, no streak pressure, and
  the answer is overwritten rather than kept as history — it is the student's current feeling.
- Access is re-checked in the action (`hasLessonAccess`), the same guard `markLessonComplete` uses,
  so a lesson cannot be rated by someone who cannot open it.
- This is the keystone for the readiness index (#1) and the teacher's class pulse (#11), both of
  which read this column.
- Verified: 229 unit tests, `npx tsc --noEmit`, `npm run build`, and
  `e2e/lessons.spec.ts` (3 tests, ar-desktop) including the new tap-then-pressed check.

## 2026-11-05: Innovations roadmap, and Arabic-tolerant catalogue search

- `docs/plans/innovations.md`: 28 ideas across student, teacher, parent, owner and platform, each
  chosen because the data already exists. Owner rules applied throughout: algorithm-first, AI drafts
  only, no leaderboards or invented social proof, nothing exposing a minor's data to another minor.
- Shipped wave-1 item: **Arabic-tolerant search** (`src/lib/arabic-search.ts`). Postgres `contains`
  could not see through أ/إ/آ/ا, ة/ه, ى/ي, diacritics, tatweel or Arabic-Indic digits, so real
  Arabic queries missed. `normalizeSearch` folds both sides; `matchesQuery` requires every token and
  also matches when one side carries "ال" and the other does not. `/courses` now loads published
  courses and folds in memory (capped at 500 — see the `ponytail:` note).
- `e2e/search.spec.ts` covers five spellings including diacritics and tatweel, plus a no-match case.
  Its selector is scoped to `#results` because the sitewide "new course" banner also links to that
  course and would have made the test pass with search broken.
- Bugs found while inventorying, not yet fixed (recorded in the roadmap): `PracticeAttempt.xp` stores
  the cumulative total rather than the run's XP, so the weekly leaderboard re-counts prior XP;
  `LessonView.watchedSec` is read by admin but never written; exam marks never reach the homework
  average or the review schedule; `masteryOf` and `QuizAttempt` have no callers.
- Verified: 229 unit tests (12 new), `npx tsc --noEmit`, `npm run build`, `e2e/search.spec.ts` green
  on ar-desktop and en-desktop.

## 2026-11-05: Live lectures by external meeting link, with guardian consent

- Owner decision: no integrated video vendor. The teacher hosts on Zoom / Teams / Google Meet and
  pastes the link per session. The app decides who sees it and when; the video is someone else's
  product. Recording was declined, so nothing is stored from a session.
- `LiveSession.roomUrl` keeps its column and now carries the teacher's link. `scheduleLive` and
  `updateLive` validate it through `src/lib/live-rules.ts`: https only, host allow-list
  (`zoom.us`, `teams.microsoft.com`, `teams.live.com`, `meet.google.com`). A bad host redirects to
  `?error=link`. `closeRoom`/`deleteRoom` are no longer called anywhere.
- Join page: the Daily iframe is gone. The ladder (cancelled → ended → signed-out → no seat →
  consent → countdown → no link → one device) ends in an external link with `noopener`. The
  attendance row is still written on load and now means "opened the link", not "attended".
- `GuardianConsent` (additive migration `20261105120000_guardian_consent`): one row per student,
  written only by a linked parent from `/parent`, never overwritten, stamped with `rulesVersion`.
  Every `STUDENT` account is treated as under 18 because no birth date is collected anywhere. This
  closes a gap where `privacy/page.tsx:158` already claimed guardian consent was required.
- `liveApproved` is finally wired: `liveInstructor` / `liveOffered` / `liveApprovedOn` gate the
  course page, dashboard, student home, join page, cron reminders and checkout. `canPublishLive`
  gates `scheduleLive`, `updateLive` and `setSeatPrice`. Default false, so live is hidden until an
  admin approves a teacher.
- Daily is dead but present: `src/lib/daily.ts` is unreferenced, and the CSP still allows it.
- Verified: 217 unit tests (7 new in `live-rules.test.ts`), `npx tsc --noEmit`, `npm run build`.
- `e2e/live.spec.ts`: 7 tests, green on `en-desktop` and `ar-desktop`. They cover the consent gate, the
  join link (href, `target=_blank`, `rel=noopener`, no iframe), the parent recording consent, a
  student with no seat, a cancelled lecture, and both sides of the teacher approval gate.
- Attendance wording now matches what is actually recorded: `office.attendees`,
  `parent.attendedMonth`, `homework.liveTitle` / `homework.noLive` and the weekly parent digest all
  say "opened the link" in English, and "رابط حصة مباشرة" / "روابط … فُتحت" in Arabic. No English
  string claims attendance any more; the remaining Arabic matches are "محاضرة", not a claim.
- Open: stale `daily.co` URLs in `LiveSession.roomUrl` need a
  one-off owner-approved cleanup; attendance copy in parent/admin still says "attended".

## 2026-11-04: Live streaming hidden, scheduled reminders switched off

- Owner decision: hide live streaming for now, keep recorded lessons, and re-enable live per teacher
  once an admin approves them. Nothing was deleted; the model, routes and pages all stay.
- `User.liveApproved` (`Boolean @default(false)`) with an additive migration. Because the default is
  false, shipping it hides live for every existing teacher without touching their data.
- `src/lib/live.ts`: `liveApprovedFor(instructorId)` for single lookups and `liveApprovedOn(course)`
  for pages that can read it through the relation.
- Admin toggle on `admin/teachers/[id]` (`setTeacherLive` in `admin/actions.ts`), with Arabic and
  English copy. Admin can turn one teacher on and off again.
- Scheduled reminders off: `vercel.json` crons emptied and `reminders.yml` lost its `schedule:`, so
  nothing calls `/api/cron/reminders` on its own. The route and the workflow file are kept; a manual
  dispatch still works once `CRON_SECRET` matches Vercel. Owner is handling the 401 separately.
- **Still open:** the gate is not wired into the UI yet, so live remains visible. Surfaces to gate:
  course page, checkout, `/live/[id]`, dashboard, student home, teacher live, parent pages.

## 2026-11-04: Reminders workflow could not be parsed at all

- `.github/workflows/reminders.yml` held its curl command inline after `run:`, and that command contains
  `Authorization: Bearer …`. A colon followed by a space inside a plain YAML scalar marks a mapping, so the
  file was invalid and GitHub created no jobs — this is why run #4 showed "Failure in 0s". Moved the command
  into a `|` block scalar. The only such occurrence in `.github/`; `ci.yml` is unaffected.
- Checked with a YAML parser: the committed version raises `ScannerError: mapping values are not allowed
  here`, the fixed one parses to one step. Still needs the owner's push and a manual re-run.

## 2026-11-04: Money tests — settlement, replay and the double-grant guard

- `src/lib/ziina.test.ts` (9 tests) drives `syncPaymentIntent` with a stubbed `fetch`, so the real
  decide-from-Ziina's-answer path runs: settles only a `completed` intent whose amount equals
  `total + vat` and whose currency matches; a short, long or foreign-currency amount sets `mismatch`
  and writes nothing; `failed` → failed, `canceled` → expired, an open intent records nothing; an
  order with no intent makes no outbound call. One test pins the event id (`ziina:<id>:<status>`) as
  identical across three deliveries — that id is what makes a replay a no-op downstream.
- `src/lib/payments.test.ts` (8 tests) drives `applyPaymentOutcome` against a fake transaction that
  models the two database guarantees it leans on: unique `gatewayEventId`, and a PAID transition
  that only counts when the order was not already PAID. Covers: one payment grants one entitlement
  and one 30/70 ledger row (9000 / 21000 on a 30000 net, VAT off); a replay returns `false` and
  grants nothing; a fresh event id on an already-paid order still grants nothing; a mismatched
  amount throws and leaves the order PENDING; failed and canceled grant nothing; a parent's payment
  grants the child. This is the first unit test in the repo to touch `payments.ts`, which the
  codebase had kept out of unit tests on purpose — the fake models the contract, it does not prove
  the database enforces it. The end-to-end proof still needs a real Postgres.
- `vitest.config.ts`: added the `@/*` → `src/*` alias. Without it no module importing `@/…` could be
  unit tested at all, which is why every earlier test covered only alias-free helpers.
- Not covered yet: refund reversal on the ledger end to end, and the webhook route's own guards
  (`not_configured`, `too_large`, unknown id) — cheap to add next.
- Verified: `npx tsc --noEmit` clean, `npm test` 210 passed (28 files), `npm run build` green.

## 2026-11-04: Phase 2 started, end-to-end suite on a throwaway database

- `npm run e2e` (`scripts/e2e.mjs`): starts a local Postgres 18 (`embedded-postgres`, UTF-8) in a temp folder,
  applies every migration, runs `prisma/seed.ts` and `e2e/seed.ts`, runs Playwright against `next dev` on port 3200,
  then deletes the database. It never reads the production `DATABASE_URL`, and blanks every service key (mail, Daily,
  Gemini, Ziina, Stripe, Blob), so nothing leaves the machine. `e2e/seed.ts` refuses any other database.
- Personas (`e2e/personas.ts`, password `e2e-pass-1234`, test database only): admin, a teacher in Egypt and one in the
  UAE, a student in each country, a parent linked to the Egypt student.
- `playwright.config.ts`: the installed Chrome (no browser download), four projects: ar and en, desktop and Pixel 7.
- Specs: public pages (lang/dir, intro mark, no retired names, no sideways scroll, catalogue, price, health, cron
  401); role boundaries (every role against admin, teacher and parent areas, signed out, wrong password); student home
  scoped to its country; parent sees the linked child; `/teach` application, refused sign-in while pending, admin
  approval, then sign-in (desktop only: 3 applications an hour per address).
- Result: 66 passed, 2 skipped (the phone runs of `/teach`), about 13 minutes.
- `vitest.config.ts` excludes `e2e/`; the not-found page carries `data-not-found` for the tests.
- Finding, not changed: the sitewide "New" bar (`NewsBanner`, in the shared layout) shows the newest courses of every
  country, so an Egypt student sees UAE courses there. Scoping it per country would make the layout dynamic; owner call.
- Added later the same day: checkout (`checkout.spec.ts`), password reset (`reset.spec.ts`), lesson access
  (`lessons.spec.ts`), helpers in `e2e/db.ts`, and an `e2e` job in `.github/workflows/ci.yml` (not yet seen green on
  GitHub). Live step-by-step state for the next agent: `docs/HANDOFF.md`.
- Open in Phase 2: exam and homework e2e, payment and refund tests, load test, accessibility pass, Sentry and uptime, restore drill, and the
  e2e job in GitHub Actions.

## 2026-11-03: Gap audit, session re-check, health check, smoke test, CI

- `docs/platform-gap-plan.md`: what is missing and the six-phase order (switch on keys, full testing, live sessions,
  lesson embeds, AI employees, product gaps).
- **Stale sessions closed:** `src/auth.ts` now re-checks the account against the database at most every 5 minutes; a
  deleted account loses its session, a demoted one its role. (Staff pages already read the role on every call.)
- `/api/health` (app plus database) for uptime checks; `scripts/smoke.mjs <url>` is a black-box check of public pages,
  protected pages and secret endpoints (all pass locally; on the live site only /api/health fails until deployed).
- `.github/workflows/ci.yml` (types, tests, build on every push) and `reminders.yml` (calls the reminder cron every 10
  minutes; needs repo secrets `APP_URL` and `CRON_SECRET`).
- Knowledge graph built with graphify into `graphify-out/` (git-ignored): 1,483 nodes, 80 communities. Rebuild with
  `python -m graphify update .`. The auto-rebuild commit hook was not installed (blocked); owner can allow it.
- Still the owner's: `CRON_SECRET`, `GEMINI_API_KEY`, Blob token in Vercel; GitHub secrets above. Not deployed.

## 2026-11-03: New minimalist intro, "Hop"

- The owner rejected the 3D logo intro (not minimal, not the logo, poor motion) and asked for two Apple/Pixar options.
- **Hop**: `src/components/three/hop-scene.ts`, flat SVG, the mark exactly as in the header. The ridges
  draw out from the peak; the gold point hops in, lands on the outer ridge, the ridges spring it up to its place.
  Test: `hop-scene.test.ts` (ends on the exact mark; hops from the start side in both directions).
- A second option, B "Light" (the mark in relief revealed by a raking 3D light), was shown; the owner chose A, so
  B and `summit-scene.ts` were deleted. The home hero no longer loads three.js.
- The hero copy padding now switches at `lg`, so below lg the mark sits in the band above the copy.

## 2026-11-03: Teachers by country, teacher self-registration, country-first student ride

- **Why:** the owner asked that teachers choose their country and create subjects (another country needs approval),
  that teachers register themselves with the owner only approving, and that the student ride ask the country first.
- **Data (additive migration `20261106120000_teacher_countries`, not yet applied to production):** `TeacherCountry` (a
  stored country grant, back-filled from existing `TeacherSlot` rows), `TeacherCountryRequest`, `TeacherApplication`,
  `TeacherApplicationCountry`, enum `ApprovalStatus`. `teacherCountryIds` now unions grants and slot-derived countries.
- **Teacher:** new `/teacher/subjects` page: country first, the country's grades and subjects, add a subject (instant,
  slug from the English name, existing subject of the same name is reused, grades added without the delete-all of
  `setGradeSubjects`), and request another country (sees its subjects first, owner is notified).
- **Self-registration:** public `/teach` (linked from sign-up). Creates only a `TeacherApplication`; the owner approves
  or rejects on `/admin/teachers`; approval creates the INSTRUCTOR account and country grants in one transaction and
  emails the applicant. Invites still work.
- **Student ride:** `/me` asks the country first (cookie `ride_country`, one year, "Change country" link), shows only
  that country's grades and subjects, caps the ride at 8 cars, fixes the lede count, recomputes the phone layout on
  rotation, and softens back cars. Pure helper `resolveCountry` is tested.
- **Deploy order:** apply the migration to the production database first, then deploy; the new code reads the new tables.

## 2026-11-03: The intro is the brand logo, drawn in 3D

- **Why:** the owner wanted the intro to be the logo itself: the ridge lines drawn exactly like the brand, then the
  yellow sphere comes out on top, Pixar-minimal. It replaces the solid mountain and the flag.
- **What:** `summit-scene.ts` builds the three ridges from `RIDGES` in `brand-svg.ts` (the same paths as `Mark.tsx` and
  every icon) as round, softly lit tubes, draws them outer to inner, then the gold sphere is born at the outer peak,
  stretches up to the mark's summit point and settles with a small squash. Colours come from tokens (`contour-6`,
  `summit`); timings, framing, skip, reduced motion and pausing are unchanged.

## 2026-11-03: Summit intro redrawn as a sculpted mountain with a flag

- **Why:** the owner found the line-only version unclear ("not the mountain, not the animation to the top") and asked
  for a minimalist Pixar/Apple-style mountain with a flag on top.
- **What:** `summit-scene.ts` now builds a solid, lit mountain (polar height grid, vertex colours from rock to a crisp
  snow cap) on a round plinth. It grows out of the map, a glowing climber walks a gold switchback trail to the top,
  the pole is planted and a gold flag unfurls and keeps waving. Colours still come from tokens (`contour-1/2/3/6`,
  `summit`, `night-2`); timings, framing, skip, reduced motion and pausing are unchanged.

## 2026-11-03: Minimal Contour intro (owner chose A over B)

- **Why:** the owner kept option A (Contour) and asked for a minimalist version that works on laptop and phone.
- **What:** `summit-scene.ts` now draws eight thin snow lines (six on a phone) with only the top one gold, a fine gold
  trail in one gentle curve and a single gold summit point; the flag and colour ramp are gone. The peak is taller.
  Framing measures the free space beside `.as-hero-copy`, so the mountain sits beside the text on a laptop and above
  it on a phone. `brand.css` quiets the still contour field behind the hero (`.stage:has(> canvas)`).
- **Removed:** option B (`dawn-scene.ts`) and the `?intro=dawn` switch. Kept: any `?intro=` link replays the intro.

## 2026-11-03: Intro option B "Dawn Relief" for the owner to compare; email sender fix

- **Why:** the owner asked for a second, comparable intro and mountain that looks right on laptop and phone.
- **What:** `src/components/three/dawn-scene.ts`: a lit relief mountain with shader contour lines, a gold ridge
  route and one summit pulse, on the same 4 s timeline. It frames itself into the free space beside the hero copy.
  `Summit.tsx` shows it only for `?intro=dawn`; the default is still option A. `Intro.tsx` replays the intro for any
  `?intro=` link. DESIGN.md §6 and `dhirwa-dna.json` describe it as under review.
- **Open:** the owner picks A or B; then delete the loser, the `?intro` switch and the replay rule.
- **Email:** `src/lib/mail.ts` now cleans `MAIL_FROM` and falls back to `Dhirwa <no-reply@dhirwa.ae>` (the stored
  value made Resend reject every send with "Invalid from field"). The reset form allows 5 requests per email per
  hour and then stays silent, which hides failures during testing. Production has `RESEND_API_KEY`, `MAIL_FROM`,
  `ZIINA_API_KEY` and `APP_URL=https://dhirwa.ae`; `SITE_PASSWORD` was removed, so the site is public.

## 2026-11-02: Rebrand to Dhirwa, identity "Contour" (uncommitted on `redesign-aurora`)

- **Why:** the owner reserved the trade name Dhirwa and asked for a full redesign with a new intro (design-dna,
  genjutsu bunshin standard, three.js).
- **Identity:** survey-paper pages, a night-map `.stage`, contour lines (`contour-1..6`) as the one ornament, one
  summit-gold point (`summit`), trail-green primary `#1F7356`, Reem Kufi for the name ذروة only. Mark = three ridge
  lines plus a gold dot (`src/app/brand-svg.ts`, `Mark.tsx`, `icon.svg`, OG images, manifest).
- **Intro:** `src/components/three/Summit.tsx` + `summit-scene.ts` replace the Board (4.0 s: contour rings lift into a
  peak, a gold trail climbs, a flag lands; copy at 3.2 s, guard clears at 4.4 s). The student-home `Ride` is now a
  trail with waypoints.
- **Pages:** home redesigned as a "climb"; catalogue trail map; auth side panel (`signin/AuthShell.tsx`); every other
  page re-skinned through tokens. Strings in `messages/*.json`.
- **Review round 1 fixed:** gold focus ring on the map; the course header buy button always reaches a plans section;
  ink check on Bahrain's colour; the intro clock starts at page load; list markup; promo `h3`; homework tile grid;
  `--text-lede` token; dead CSS.
- **Open:** the share images are English only (Satori needs an Arabic font file to shape ذروة); Paymob's fallback
  billing email is now `SUPPORT_EMAIL` → `MAIL_FROM` → `no-reply@example.com` (Paymob is off). Nothing committed,
  pushed or deployed.

## 2026-11-02: Rebrand to Sabboura, identity "Chalkboard"

- **Why:** the owner registered the trade licence as Sabboura (سبّورة, the classroom blackboard) and asked for the
  whole site, intro included, to follow the name.
- **Direction:** `docs/brand/sabboura-dna.json` (design-dna profile from a described style) and DESIGN.md §0-§1.
  Slate board for the heroes, exercise-book paper for pages, coloured chalk as the one ornament, board-green actions,
  Ruqʿah (Aref Ruqaa, `--font-hand`) for the Arabic wordmark and chalked words only. Token names are unchanged
  (`aurora-*` became `chalk-*`, `planet-*` became `wood`), so app pages re-skin without edits.
- **Mark:** a slate board on a wooden ledge with a stick of yellow chalk, one chalk stroke writing س
  (`src/app/brand-svg.ts`, `Mark.tsx`, `icon.svg`). Generated icons and share images use the same geometry on paper.
- **Intro:** the planet is gone (`Planet.tsx`, `planet-scene.ts`, `land.ts` deleted). `src/components/three/Board.tsx`
  + `board-scene.ts`: chalk draws axes and a parabola, a wave, a benzene ring, then writes سبّورة / Sabboura and
  underlines it, shedding dust; idle motes drift in three depth layers with pointer parallax. Same 4.2 s contract,
  guard and skip as before; reduced motion gets the finished board. Diagrams are not mirrored in Arabic.
- **Copy:** every "A+ Academy" became سبّورة (Arabic) or Sabboura (English); legal lines read "سبّورة (Sabboura)".
  New home headline ("مدرّسك على السبّورة، أينما كنت." / "Your teacher at the board, wherever you are."), closing
  title and footer tagline. Emails, AI support prompt, Basic-auth realm, manifest, service-worker cache (old caches
  are now deleted on activate), package name.
- **Checked:** browser pane, ar and en, desktop and phone; home intro, courses page, footer, OG image, PWA icon.
- **Open:** buy the domains and handles; licence number and address in the legal pages; the student home (`/me`)
  was not viewed signed in as a student (its colours come from the same tokens). `docs/brand/brand-book.html` and
  `aurora-dna.json` are kept as history.

## 2026-11-02: Student home ("your grade") with the subject ride

- **Routing:** with a session cookie, `src/middleware.ts` rewrites `/{locale}` to `/{locale}/me`, and the address stays `/`.
  The public home keeps its 5-minute cache. `/me` checks `auth()`: a STUDENT gets the grade page; anyone else (parent,
  teacher, admin, stale cookie) gets the public home component; a student without a grade gets a grade picker.
- **Page** (`src/app/[locale]/me/page.tsx`, data in `src/lib/student-home-server.ts`, shaping in `student-home.ts`
  with tests):
  - Hero: "Your {grade}, {country}" with the flag, and the ride.
  - Continue learning: the student's own courses.
  - Bundle offer: the real `BundleRule`s run through `price()` on the cheapest plan of each subject not owned yet,
    linking to checkout with those SKUs.
  - A row per subject with courses: subjects to buy first, then owned ones, with a "Yours" chip.
  - One "Coming soon" line naming the empty subjects.
  - Live sessions in the next 7 days, then a "change grade" link.
- **Ride** (`src/components/three/Ride.tsx` + `ride-scene.ts`): a CatmullRom aurora rail, dotted sleepers, and a car per
  subject drawn on a canvas (`subjectPaths` from `SubjectIcon`).
  - Moved by drag, a sideways wheel, the subject buttons (roving focus, arrow keys) or a tap. Tapping the front car
    scrolls to its row.
  - Frames are drawn only while a car moves. Reduced motion jumps instead.
  - DESIGN.md now allows this second 3D hero.
  - The design used the Aurora DNA values (700 ms settle, ease-out, no autoplay). The genjutsu brainstorm and approval
    steps were not run.
- **Grade setting:** `/account` has a "My grade" picker for students (`GradePicker`, `updateGrade`), and the signup
  page now shares `gradeGroups()` in `catalog.ts`.
- **Checked:**
  - tsc, 183 tests, build.
  - Student view in ar and en, desktop and phone, through a locally minted session for the seeded test student on
    `127.0.0.1`. The owner's localhost session was not touched.
  - Ride buttons, keys and drag; no horizontal overflow; no console errors; admin and signed-out users get the public
    home.
- **Not checked:**
  - Saving a new grade (it would write to the shared database).
  - The bundle box: no active bundle rule exists yet; the unit test covers it.
  - Reduced motion in a real browser.
  - A real phone.

## 2026-11-02: Ziina only, bank transfer removed

- Owner: "we only accept Ziina payment", Stripe hidden until allowed, delete everything about bank transfer.
- Deleted: `lib/transfer.ts`, `lib/bank-email*.ts` (and its tests), `/api/webhooks/bank-email`, `/admin/transfers`,
  `checkout/transfer`, `ReceiptUpload`, `docs/payment-bridge.md`. Also the course-page transfer box, bank details and
  auto-approve in Admin settings, the transfers tab and tile, receipt upload and download, the receipt filter and
  badge on orders, the transfer count in the morning briefing, the strings, the `BANK_*` env vars.
- Public copy (FAQ, terms, privacy) and the support AI policy now say: card, Apple Pay or Google Pay through Ziina, in AED.
- Kept on purpose: the `BankEmail` table, `Order.receipt*` and `PlatformSetting.bank*` columns (migrations stay
  additive until 2027; all were empty), and the MANUAL gateway (free coupons, admin grants, mark-paid).
- Checked: tsc, 179 tests, build; course page, checkout (ar/en), admin home, settings and orders in the browser.
- **Open:** only AED can be paid. A SKU in another currency shows "payment not open"; today all 12 SKUs are AED.
  The terms page still lists seven currencies.

## 2026-11-02: AI operations, phase 1 (solo owner, no staff)

- Plan: `C:\Users\sw-os\.claude\plans\rebrand-to-a-magical-meteor.md` (owner, teacher, student and parent AI
  steps; recommended stack; phases 2–3 still open).
- `src/lib/ai.ts` `askJson()` is now the only Gemini call (plain fetch plus zod). `AI_MODEL` env overrides the
  model, and `AI_ENABLED=0` turns every AI feature off. `ai-grading.ts` uses it.
- **Bank transfers:** an alert that lands in NEEDS_REVIEW now notifies every ADMIN (`notifyAdmins` in
  `notify.ts`). Before this, nobody was told about the queue.
- **Support inbox:** contact-form messages are stored as `SupportTicket`. Gemini drafts a reply grounded in the
  policy text in `src/lib/support.ts`. The owner edits and sends it at `/admin/support`; nothing is sent
  automatically. There is a new tile on the admin home. The email copy to `CONTACT_EMAIL` still goes out.
  **Keep `POLICY` in `support.ts` in step with the FAQ and policy pages.**
- **Homework:** the AI mark suggestion now runs once on submit (`after()`, capped at 300 a day per course). The
  teacher button still works. A resubmission clears the old AI mark.
- **Cron (daily 05:00 UTC):** a morning briefing to admins with the last 24 h of sales and signups, plus what is
  waiting and what is overdue. The Sunday parent summary is now an AI-written note per child, from numbers and
  teacher feedback only; the model never sees the child's name. It falls back to the fixed sentence.
- FAQ: dropped the stale "Unit 1 is free" entry (both languages).
- **Open:**
  - Migration `20261105120000_support_tickets` is **not applied yet**. Until it is, `/admin`, `/admin/support`
    and the briefing fail on the missing table. Run `npx prisma migrate deploy` before deploying.
  - Live-session reminders use windows of an hour or less on a daily cron, so most never fire. This needs an
    hourly scheduler (Vercel Pro or an external one).
  - The generic `AiRun` log and `/admin/ai` queue were left out. Add them when there is a second kind of AI
    draft to approve.

## 2026-11-02: New home planet and dawn intro

- The constellation is replaced by a planet (`src/components/three/Planet.tsx`, scene in `planet-scene.ts`):
  continents as dots from Natural Earth 110m (public domain), packed into `land.ts` (15 KB, regenerate with a
  d3-geo script: land and the Egypt + GCC region masks on a 0.9° grid). Ocean and atmosphere shaders, a beam on
  each capital, arcs from Cairo and Abu Dhabi. Colours come from `--color-planet-*` and the aurora tokens.
- Intro is now 4.2 s: back-lit crescent, dawn sweeps across while the planet turns to the Gulf, capitals light,
  arcs draw; the copy rises at 3.2 s (`brand.css`, guard timer 4.4 s in `Intro.tsx`). Reduced motion: one still frame.
- Framing follows the window shape, and the planet turns by the off-axis angle so the Gulf faces the viewer.
- Checked: tsc, tests, build; ar/en desktop and ar phone in the browser pane. Not seen on a real phone yet.

## 2026-11-01: Free unit cancelled, no teacher marketing

- Owner decision: no free unit. Migration `20261104120000_cancel_free_units` set the 4 free units to paid (ids in
  the SQL comment, **applied to Neon**). The admin switch, the course-page "start the free unit" button, the free chip
  and the course-card badge are gone; `Unit.isFree` stays in the schema, always false.
- Home no longer markets to teachers (the teacher tile is removed). Teachers join only through a small
  "A teacher who wants to join? Contact us" line on `/signup`, which links to `/contact`.

## 2026-11-01: "Aurora" redesign and role gaps (branch `redesign-aurora`)

A second, competing design on its own branch, cut from `redesign-curriculum-metro` so the marketplace, teacher-control
and Ziina work come along. Metro stays untouched on its branch for comparison. Production is untouched until the owner
picks one.

**Design**
- Stripe/Apple style, measured DNA in `docs/brand/aurora-dna.json`, theses in `DESIGN.md` §0–1.
- `tokens.css` rewritten with the same token names, so every page restyled at once. New fonts: IBM Plex Sans Arabic + Readex Pro.
- `globals.css`: pill buttons (`.btn-glow`, `.btn-ghost`), `.card`, `.hover-lift`. `brand.css`: `.stage`, aurora,
  scroll reveal, intro rules.
- Home hero: three.js constellation (`src/components/three/Constellation.tsx`): swirl → "A+" → globe with capital pins.
  The intro guard (`src/components/brand/Intro.tsx`) plays it once per tab, any input skips, reduced motion gets a still.
- Home page rewritten: hero, countries, roles bento (student / parent / teacher), latest courses, how it works, final CTA.
  Only real counts from the database.
- Header is glass and sticky; footer, CountryTile, CourseCard, nav shells and the country stations restyled.

**Roles**
- **Parent pays for a child.** `Order.beneficiaryId` (additive migration `20261103120000_order_beneficiary`, **already
  applied to Neon**, which is shared by local, preview and live). A parent's checkout must pick a linked child
  (`ParentLink`); grants go to `learnerOf(order)` in `src/lib/access.ts`. The parent receives the receipt.
- Parent area: `ParentNav`; the child page now shows exam results and live attendance. Weekly parent email already ran
  from the Sunday cron, no change.
- Signup honours `?type=PARENT` (the "I'm a parent" buttons).
- Teacher: `/teacher/earnings` by month and course from the ledger, CSV export at `/teacher/earnings/export`, and a
  setup checklist on `/teacher` (photo and bio, course, price, publish), shown to INSTRUCTOR accounts until done.
- Admin overview: added linked tiles for transfers to review (manual orders + bank emails) and open requests.

**Checked:** `tsc`, 190 vitest tests, `next build`, and key routes in ar/en at mobile and desktop in the browser pane.
The pane cannot screenshot WebGL; the scene was checked by reading pixels.

**Open**
- The owner chooses Aurora or Metro after the preview. Then that branch goes to main and production on approval.
- Not yet walked as a real INSTRUCTOR or PARENT account in the browser (needs the owner's sign-in).
- Lighthouse on the home page with the 3D hero not measured yet.
- Preview: https://alsaadi-academy-git-redesign-aurora-elhashash-academy.vercel.app (Vercel login). Its env vars are
  scoped to Preview + branch `redesign-aurora`, copied from `.env.local` (Production values are Sensitive and
  unreadable): same Neon DB, Stripe test key, `APP_URL` = the preview URL. No `GEMINI_API_KEY` there yet.

## 2026-11-01: Curriculum Metro redesign, marketplace stage, teacher control (uncommitted)

All of the following is in the working tree, **not committed or deployed**. The owner approves push and deploy.

**Visual redesign ("Curriculum Metro")**
- Tokens are in `src/app/tokens.css` (`@theme static`, one line colour per country) and motion in `src/app/brand.css`.
- The design is described in `DESIGN.md`.
- New pieces:
  - `src/components/brand/Network.tsx`, the metro map and `LineBadge`.
  - `src/components/brand/Intro.tsx`, a 1.8 s intro on the home page only. It plays once per tab session and is
    skipped under reduced motion, so Windows "Animation effects" off means no intro.
  - `src/components/NewsBanner.tsx`, the latest 5 courses, discounts and offers, shown on public pages only via
    `src/components/MarketingOnly.tsx`.
- The brand mark comes from `src/app/brand-svg.ts`. The icons and share images were redrawn.
- **Country identity:** each country shows its landmark (`src/components/brand/Landmark.tsx`), its flag
  (`public/flags/*.svg`) and its line colour. This appears on the tiles (`src/components/CountryTile.tsx`), the
  country page header and the home country list.

**Marketplace browsing**
- The path is country, then grade, then subject (new page `src/app/[locale]/courses/c/[country]/[level]/[subject]/page.tsx`).
- The subject page lists every teacher's published course for that grade and subject.
- `src/components/CourseCard.tsx` shows the cover (the "picture headline"), the teacher, the session count, the
  price and a free-unit badge.

**Teacher control**
- Guards are in `src/lib/staff.ts`; actions are in `src/app/[locale]/admin/actions.ts`.
- A teacher (INSTRUCTOR) can:
  - create courses;
  - edit titles, headline, cover and units/lessons ("sessions");
  - set package prices, discounts and rentals;
  - publish.
  There is no admin approval step.
- **Teacher country:** a teacher's country is the country of any grade the owner granted them (`TeacherSlot`,
  through an invite or Admin → Teachers). Since this entry the teacher may open **any active grade of that country
  and any subject that grade teaches** (`assertSlot` checks `GradeSubject` and the country, then records the slot).
- The `/teacher` dashboard lists those choices grouped by grade, and the teacher menu has a "My courses" tab
  (`/teacher#courses`).
- Admin-only: reassigning a course's teacher, granting the first slot (which sets the country), site-wide
  promotions and coupons, orders, refunds and finance.

**Admin fixes**
- The grade filter in Admin → Courses & prices is grouped by country.
- The public teacher page (`src/app/[locale]/teachers/[id]/page.tsx`) shows:
  - initials when there is no photo;
  - the subjects the teacher teaches;
  - the bio in the other language when only one language is written;
  - full course cards.

**Open**
- Commit and deploy, which need the owner's approval.
- Set `ZIINA_API_KEY` and register the webhook, both owner actions in the Ziina and Vercel dashboards.
- The FAQ still describes the inactive monthly plan.
- Egypt Grade 12 test courses are priced in AED.
- Course share images render text in the default font.
- Session revocation for deleted or demoted users is deferred by the owner. Fix it when touching auth.
- Live benchmark findings (2026-11-01):
  - Typical page 0.59 s.
  - Slow pages: admin/teachers 1.7 s, dashboard 1.6 s, teacher 1.4 s.
  - The admin/catalog HTML is 468 KB.
  - 11 tap targets on the home page are under 44 px.

## 2026-11-06: Google sign-in, wallet hint, monthly progress note, receipts list

Committed; not deployed.

**Google sign-in**
- `src/auth.ts` adds the Google provider only when `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` are both set.
- An existing account is matched by email; Google's verification also settles an earlier unverified signup.
- An unknown Google email creates a STUDENT row with a random password, so credentials sign-in stays closed
  until a password is chosen.
- That account has no phone or grade, so `/dashboard` redirects it to the new `/complete-profile` page:
  phone, grade, birth date, and guardian name, email and consent under 18. The guardian gets the same
  verification mail as a normal signup.
- `/signin` shows the Google button and an "or" rule above the phone form. `AUTH_GOOGLE_ID` and
  `AUTH_GOOGLE_SECRET` are now documented in `.env.example`; creating the OAuth client is owner action 3 in
  `docs/launch-checklist.md`.

**Apple Pay and Google Pay**
- No code: Ziina owns the payment page and offers both wallets when the device and browser support them.
  Their Payment Intent API has no field to select a method, so the app cannot add or force one.
- `/checkout` says that under the method list when the gateway is Ziina.

**Lifecycle email**
- `/api/cron/progress`, monthly on the 1st: one email per linked parent covering the previous month, with a
  line per child (lessons completed, homework submitted and its average, exams and their average, reviews due).
- The in-app notification is the idempotency key, so a re-run for the same parent and month sends nothing. A
  failed email deletes the note so the next run retries.
- This is the first lifecycle mail since the reminders route was removed on 2026-11-05.

**Receipts**
- `/account` lists the last 20 paid or refunded orders the user owns or benefits from, with the invoice number,
  the Dubai date, the amount including VAT, a link to the PDF and a link to the order.

**Fixed on review**
- The `/signin` error copy said no account used that email, which contradicts the auto-create path. The key is
  now `googleFailed`, with text that matches a failed Google handshake in both locales.
- The new dashboard guard bounced any account without a grade, so instructors and admins were sent to
  `/complete-profile`. It now applies to students only, and that page sends admin home to `/admin`.
- Four tests cover the profile schema: an adult needs no guardian, a minor needs consent and guardian details,
  under 13 is refused, and a phone the rest of the app rejects is refused here too.

**Open**
- Deploy, which needs the owner's approval.
- Google sign-in was not exercised against a real OAuth client (no keys yet).
- No Ziina intent has completed with money, so neither the wallets nor the receipt mail was seen end to end.

## 2026-11-07: The intro plays on phones again

- `public/intro-guard.js` no longer skips viewports 767 px or narrower. The gate went in on 2026-11-06 with
  the phone hero change; the owner asked for the intro back.
- Still once per tab session, still off under reduced motion, still skipped by `?intro=off`.
- `e2e/public.spec.ts` gains a phone test that opts back into motion, because the whole suite runs under
  `reducedMotion: "reduce"` and could never catch this. It fails if a width gate returns.

## 2026-11-08: VdoCipher upload and auto-complete, tracks, teacher discount caps, device cap

- **Auto-complete:** `VdoFrame` listens for the player's `ended` event and calls `completeFromPlayer`; the "Mark complete"
  button is hidden on VdoCipher lessons (YouTube and PDF lessons keep it). Needs a stored play first. The watch count is the
  existing per-course `maxPlays`, set by the teacher.
- **Upload from the platform:** teachers and the owner press "Upload" in the lesson editor; `/api/vdocipher/upload` opens a slot
  on the one academy account and the browser sends the file straight to VdoCipher. The form is filled; the teacher presses Save.
  CSP now allows `player.vdocipher.com` scripts and `*.amazonaws.com` connections.
- **Tracks:** `Grade.track` (GENERAL or ADVANCED), set in admin catalog; the unique key is now country, curriculum, level, track.
  "Copy this unit to another course" shares a topic between tracks and reuses the same video.
- **Discount cap:** `User.maxDiscountPct` (default 10) limits the package discount a teacher can save; the owner sets it per
  teacher on the teacher page and is not capped. Over the cap throws an error page (no friendly message yet).
- **Device cap:** `Course.maxDevices` counts distinct `eh_device` cookies per learner in 30 days. A missing cookie skips the check.
- **Homework link:** `Assignment.linkUrl` (https only), shown as a button on the student page.
- **New-course alerts:** publishing a school course notifies students of that grade who hold another course of the same subject.
- Migration `20261112100000_tracks_discounts_devices` is additive except the Grade unique index swap.

**Open**
- Not run against a real VdoCipher account: the secret key must be in Vercel first. Upload and the `ended` event are untested live.
- The 15-minute "still watching" window is still a guess; the player now has events that could replace it.
- Not committed or deployed. Grades 10 to 12 Advanced rows still have to be created in admin.

## 2026-11-09: PDF lessons shown as page images

- A PDF lesson has `Lesson.pdfPages` (private Blob pathnames, one JPEG per page). The teacher picks a PDF in the lesson editor
  (lesson kind must be PDF and saved first); their browser renders each page with pdfjs-dist at 1400 px and uploads it
  (`purpose: "lessonpage"` in `/api/blob/upload`, no daily cap for these). The teacher presses Save.
- Students get only the images, through `/api/lesson-pages/<lessonId>/<n>`, which checks the same access as the lesson page and
  sends `no-store`. `PdfPages` has no download button, no selection or context menu, hides when printing, and overlays name · phone.
- Copying a unit copies the page list. Migration `20261113100000_lesson_pdf_pages` is additive.

**Open**
- Not tried with a real PDF in a browser or against the live store. Screenshots and developer tools can still save a page.
- Existing PDF lessons have no pages until a teacher uploads them.

## 2026-11-10: Fixes after the owner's first test

- **Lesson completion:** staff, teachers and admins now get the normal "Mark complete" button on VdoCipher lessons (the
  auto-complete text only shows to a student). The actions check the learner (a parent watching for a child under 13
  records the child's progress) and let course staff through. The player marks the lesson done at 90% watched or on the end
  event, shows a "completed / next lesson" pill in the player corner, and no longer refreshes the page (a refresh spent a play).
  "Next lesson" works for staff; a lesson locked by the plan says so instead of "last lesson".
- **PDF:** the viewer is no longer clipped inside the 16:9 box; the CSP now allows browser-direct Blob uploads
  (`vercel.com`, `*.blob.vercel-storage.com`), which had blocked every upload (PDF pages, homework, covers, avatars);
  the upload button appears as soon as the kind select says PDF; pdf.js uses the legacy build for older phones;
  a signed-out visitor gets a sign-in notice; the owner and the course's teacher can open lessons of a draft course, and
  the editor has a "view the lesson" link.
- **Answers:** files show inline (image thumbnails, PDFs in a new tab) through `?inline=1` on `/api/files`, which only
  serves images and PDFs that way. A submit that loses a file now says so. The file picker lists the allowed types.

**Open**
- Not tested in a browser as a signed-in student, parent or teacher (no usable accounts locally). Test: finish a VdoCipher
  lesson as a student, upload a multi-page PDF, upload a photo answer and open it as the teacher.
- VdoCipher's `timeupdate`, `currentTime` and `duration` names come from memory of the v2 docs; the `ended` event is the safe path.
- pdf.js standard fonts and CMaps are not served, so a PDF that does not embed its fonts may render blank text.

## 2026-11-11: Exams and the AI homework checker

- **Exam timer is now enforced on the server.** `submitExam` rejects answers more than 60 seconds after `expiresAt`: the attempt
  closes with 0 marks and the teacher can raise `maxAttempts` to allow another go. The browser timer still auto-submits at zero.
- **The answer key no longer leaks on retakes.** The result page shows the correct answer only once no attempt is left.
- **Written questions can be authored** in the bank (type "Written answer", optional model answer). They appear in exams only;
  practice already excludes them. The existing teacher mark box handles them.
- **Result notice:** when the last written answer of an attempt is marked, the student and linked parents get a notification.
- **AI homework checker:** the manual "AI grade" button now needs the course's `aiGrading` switch and the guardian's consent
  (the same gates as the automatic run) and says which one is missing. A failed model call is retried once and logged as an
  `AiRun` with status ERROR. "needs review" is shown in the suggestion. Tests added for `gradeWithAi`.

**Open**
- Not tried in a browser: sit an exam as a student, let the timer pass, mark a written answer as the teacher.
- No rubric field per assignment yet; the model marks from the title and instructions only.
- Not built: autosave while typing, random question order, CSV import, per-question statistics, a sweep of abandoned attempts.
- Privacy page still lacks the AI-written weekly parent note.

## Open points checklist (owner column)

| Item | Owner |
|---|---|
| One real Ziina payment and a refund | Owner |
| Seller legal name, address, licence number, TRN in Admin; AED price on every package; VAT decision | Owner |
| Lawyer read of privacy, terms, refund and the 13-17 payment position | Owner |
| `CRON_SECRET` in Vercel (retention job) | Owner |
| `VDOCIPHER_API_SECRET` confirmed; create Advanced grades 10-12 in admin | Owner |
| `GEMINI_API_KEY` in Vercel; tick `aiGrading` on a pilot course; run it on a photographed answer | Owner |
| Sentry and an uptime monitor; a support mailbox instead of the personal Gmail | Owner |
| Make the GitHub repo private; Neon least-privilege role and a restore drill | Owner |
| WhatsApp (Meta templates), Google and Microsoft sign-in keys | Owner |
| Fill the question bank (about 20 per lesson) | Teachers |
| Click through every signed-in flow as student, parent and teacher | Owner + QA |
| Stale page after server actions (6 of 12 visits) | Code, open |
| CI e2e job never seen green | Code, open |

## 2026-11-12: Month packages, and the exam and AI items left open

- **One-month package opened one lesson.** A MONTHLY plan opens lessons by their own `month`, and a teacher had to set it on every
  lesson. The unit form now has "Month for every lesson in this unit", which writes the month to all its lessons; a lesson added
  to a unit inherits the month of the previous one. Existing units need the month set once per unit.
- **Exams:** question and choice order is shuffled per attempt (stable across refresh); answers are kept in the browser as the
  student types and restored after a refresh; the teacher sees the share of right answers per question on the exam page.
- **Question bank:** paste-import many questions (`question | choice;choice | correct number | marks`, all or nothing, 100 lines).
- **AI checker:** optional marking guide (`Assignment.rubric`, migration `20261114100000_assignment_rubric`), sent to the model
  and never shown to students. Privacy page now says the weekly parent note is AI-written.

**Open**
- Not tried in a browser. Still not built: sweep of abandoned attempts, marks CSV export, images in questions, more question types.

## 2026-11-13: PDF upload failure

- The teacher saw the generic "could not upload the file" and the cause was hidden. The PDF uploader now shows the stage and
  the real reason under the message (for example `page 3 upload: ...`), so the next failure can be read out.
- pdf.js font and character-map data is now served from `/pdfjs` (copied from `pdfjs-dist`), so a PDF that does not embed its
  fonts still draws its text.
- Could not reproduce the failure: the local browser pane is hidden and never fires animation frames, so the page draw step
  cannot run there. Needs one try on the live site; the shown reason says whether it is the draw or the upload.

## 2026-11-15: Ask about this lesson
- **What:** a question box under the lesson. It answers only from the lesson's own material (teacher notes plus the PDF page images), says so when the question is outside the lesson, and refuses to write full solutions. Nothing is stored: `AiRun` keeps token counts only.
- **Gates:** per-course switch `Course.aiAssistant` (off by default, in the course editor), `GEMINI_API_KEY`, a source (`Lesson.notes` or PDF pages), the same lesson access as the lesson, guardian consent for minors, 3 questions a minute and 20 a day. No timer on purpose: it would punish pausing and rewatching.
- **Video lessons:** Gemini cannot see DRM video, so a video lesson needs the new "lesson notes" text in the lesson editor; without it the box is hidden.
- **Code:** `src/lib/ai-lesson.ts` (+ test), `askAssistant` in `lessons/[lessonId]/actions.ts`, `AskLesson.tsx`, migration `20261115100000_lesson_assistant`, privacy sentence.
- **Owner:** set `GEMINI_API_KEY`, tick the switch on a pilot course, have teachers write notes for video lessons. Not exercised against the real model (no key locally).

## 2026-11-10: reels O, P, Q (HyperFrames, new motion)
- Three new fast reels in `marketing/reels/{o,p,q}/` (git-ignored; renders copied to `marketing/reels/new/`), hand-written HyperFrames compositions, 14.8 to 16.5 s.
  - **O «درجة درجة»**: a CSS 3D staircase; the gold point fails one big jump, then climbs a step per phrase while the camera swings.
  - **P «قرّب»**: one endless zoom through nested worlds, then a full pull-out into the gold point on the mark. Voice: Yousuf (a second Emirati library voice, `WcswLmU3iGeMrhxfWXKN`), to compare with Sultan.
  - **Q «مبعثرة»**: 1,089 canvas points go from chaos to one shape per phrase. Voice: Sultan (also O).
- `voice.py` has scripts o, p, q; `words.py` prints word timings; `score.py` has `score_o/p/q`. `hyperframes check`: 0 errors. Audio measured at about -14 LUFS, not listened to. Owner has not reviewed them yet; nothing posted.

## 2026-11-10: PDF upload reasons, questions with pictures and several answers, quizzes
- **PDF upload:** the Blob client library turns every refusal into "Failed to retrieve the client token", so the cause was
  never visible. New `GET /api/blob/check` says why (not signed in, store token missing, not the course's teacher); `PdfUpload`,
  `UploadField` and the new question uploader show that reason, and the refusal is logged in `/api/blob/upload`. Not run against the
  live store (no token here): the owner needs one try, and the reason on screen names the cause. `updateLesson` now keeps only this
  course's page objects (or ones the lesson already had); pages of an upload that fails halfway are deleted (`discardPages`).
- **Questions:** a question can be typed, a picture, or a PDF (JPEG pages in `QuestionItem.media`, shown through
  `/api/question-media/[itemId]/[n]`). New kind `MULTI` (several correct, all or nothing). Options are lettered A to F. The bank has an
  Edit action (choices are updated in place so past answers keep their choice). Import accepts `2,4` as several answers.
- **Practice, review, exams:** ticked boxes are stored in `choiceIds`; exams and the bank page show the pictures. Written
  answers get an AI suggestion (`ExamAnswer.aiMarks`/`aiFeedback`) only for courses with the AI-grading switch, with guardian
  consent and the same daily caps; the teacher sees it beside the mark box (prefilled, "AI suggests") and confirms. Practice still
  leaves written questions out, because nobody marks them there.
- **Quizzes and homework with questions:** `AssignmentItem` (bank questions on an assignment) and `SubmissionAnswer`. The teacher
  picks questions on the assignment page and can choose Quiz when creating. Objective answers are marked on submit; a quiz with
  nothing for a teacher to read is graded on the spot and scaled to the assignment's score, otherwise the teacher grades with the
  suggested score prefilled. Migrations `20261116100000_question_media_multi` and `20261117100000_assignment_questions` are additive.
- **Checks:** tsc, 393 unit tests, production build, and a new e2e spec (`e2e/questions.spec.ts`: a several-answer question end to
  end, a quiz marked on the spot). Pictures and PDFs cannot be uploaded in e2e (no store); they need a live try.
- **Open:** parents are not notified when a quiz is graded on the spot; no per-answer marking screen for homework (the teacher sets one
  score); receipts are still English-only (Arabic font not embedded).

## 2026-11-12: questions area on the course page, Google Forms quiz links, teacher discount codes
- **Why:** the owner could not find where a teacher adds questions, answers and pictures (it lived under the lesson and felt like a
  video upload), wanted a quiz on an outside link that only subscribers can open, true/false questions, and a way to choose which
  teachers manage discount codes.
- **Questions area:** `/admin/courses/[id]/questions` (a card at the top of the course page opens it). A question now belongs to a
  course (`QuestionItem.courseId`, backfilled), and its lesson link is optional: a linked question also shows in that lesson's
  practice, a course-only one is used in quizzes, homework and exams. The workspace adds, edits and imports questions and lists
  the course's quizzes, homework and exams. The lesson editor shows video fields only for video lessons. True/false is a
  question type; it is stored as a one-answer multiple-choice question with two fixed options. Migration `20261118100000_question_course`.
- **Outside quiz link (Google Forms only):** quiz links must be `forms.gle` or `docs.google.com/forms`. The student page shows a
  button to `/api/out/[assignmentId]`, which checks the plan on every click, then redirects; the raw address is not in the page and a
  lapsed subscriber no longer sees the link (this was a leak). A `{student}` placeholder in a pre-filled link becomes a per-student
  code (HMAC), and the teacher can turn a code from the responses back into a name. A subscriber can still share the address they
  land on; for real protection the form itself needs "sign-in required" and "one response" (hint shown on the form).
- **Teacher discount codes:** `User.canManageCoupons` (admin toggle on the teacher's page), `Coupon.instructorId` and `courseId`
  (migration `20261119100000_teacher_coupons`). `/teacher/coupons` is for allowed teachers only: own courses, percent only, never above
  their discount limit, funded by the teacher; codes are switched off, never deleted. Checkout applies a course-limited code to that
  course's lines only (`applyCoupon`), and refuses it when the cart has none.
- **Message keys:** an earlier scripted edit had put the teacher keys in a nested namespace; moved and checked every added key.
- **Checks:** tsc, 400 unit tests, build, and new e2e specs (course workspace and true/false quiz, external link gate, teacher coupons).
- **Open:** a real Google Form end to end, picture and PDF questions on the live store, and a coupon at checkout on test keys still need a manual try.

## 2026-11-12: Google Forms answer check
- **Fix:** Google's pre-filled link writes `{student}` as `%7Bstudent%7D`; the placeholder is now found in both forms (`hasStudentToken`, `quizUrlFor`).
- **Check script:** the teacher's assignment page shows a Google Apps Script (outside-quiz block, only when the link has the placeholder). On each form answer it calls `POST /api/quiz-check` with the assignment id, a key and the code, and writes ok / not subscribed / invalid / duplicate to a "Dhirwa check" sheet. The key is an HMAC of the assignment id with AUTH_SECRET (`checkKey`), never stored; a wrong key or assignment gets a plain 404. Duplicates are found by the script itself.
- **Limit:** it records, it does not block: the student has already submitted when the result arrives. `APP_URL` must be the public address, it is the one written into the script.
- Tests: `external-link.test.ts`, `e2e/external-quiz.spec.ts` (4 pass on en-desktop).

## 2026-11-12: Google Form quizzes without scripts (paste the link, upload the responses)
- **Paste the normal link:** saving a Google Form link on a quiz now opens the form once (`src/lib/google-form.ts`), finds the question titled `Student code` (also the Arabic titles in `code-question.ts`), stores its field id in `Assignment.linkEntry` (migration `20261120100000_assignment_link_entry`, additive) and stores the plain form address (short links followed, the query with the owner's account id dropped). `/api/out/[id]` then adds `entry.<id>=<student code>`. The `{student}` placeholder still works; a link with it is left as written.
- **Check the answers:** the assignment page has "Check the answers": the teacher uploads the form's responses as .csv (`checkResponses`, `src/lib/quiz-report.ts`, `ResponseCheck.tsx`); each row gets the student and a verdict (subscribed, plan ended, code not recognised, used twice, no code) and the table downloads with the student added. Nothing is stored.
- **Warning:** a quiz whose link has no code question shows a warning on its page, so the teacher knows answers cannot be matched.
- **Guide:** `/teacher/guide/google-forms`, a six-step manual in Arabic and English (`quizGuide` messages), linked from the assignment page. The old Apps Script check stays, collapsed, as an advanced option; its `setup` now says plainly when it was not opened from the form.
- **Template form:** a published "Dhirwa quiz template" Google Form exists in the owner's Google account (`src/lib/quiz-template.ts`). Google Forms offers no read-only sharing, only "anyone with the link can edit", which I did not turn on: other teachers need the owner to approve access, or follow step 1 of the guide without it. **Open:** decide how teachers get the template (share it with each teacher, or leave it out).
- **Checked live:** the Apps Script path on dhirwa.ae with a real form (invalid, then duplicate); the new form lookup against the real Google pages (fields found for the trial form and the template, also with "Limit to 1 response" on). Not tried live yet: saving a link in the deployed admin and uploading a real responses file, since the code is not deployed.
- Tests: unit (`google-form`, `quiz-report`, `external-link`), e2e `external-quiz.spec.ts` (6 tests on 4 projects pass), tsc, lint, build.

## 2026-11-12: Google Form quizzes made minimal; scores saved from the responses file (local, unpushed)

- **Save scores:** next to Check on a Google quiz page, the teacher presses Save scores. Each answer whose code is a
  subscriber's and appears once gets its `Score` (`8 / 10` or `8`, English or Arabic digits) scaled to the assignment's
  max and stored as a graded `Submission`. Students and parents are notified; dashboard, parent and analytics need no
  change. Repeat uploads update the same rows. A code that appears twice is never saved. `scoreColumn` and
  `scoreFromCell` in `src/lib/quiz-report.ts`; the action is `checkResponses(save)`.
- **Teacher:** the new form asks for a type first (Homework, Quiz on Dhirwa, Quiz on Google Forms) and shows only that
  type's fields; lesson, rubric, max score and resubmit sit under More options. The quiz page for a Google quiz is
  Check/Save first, results list, edit collapsed. The code lookup box and the Apps Script block are gone from the page
  (the generator and `/api/quiz-check` remain). Guide cut to four steps. List shows Quiz or Homework.
- **Student:** a Google quiz page has one button and one sentence, no text box or upload, and shows the result when
  saved. Empty Files block hidden. A Google quiz is never marked overdue or "not submitted" on the list.
- **Fixed on the way:** the "graded" notice linked to the submission id instead of the assignment id, so it opened a
  404; a new quiz notice said "New homework".
- **Open:** confirm the exact `Score` format a real Google quiz writes (e2e covers `8 / 10` and plain numbers).

## 2026-11-14: UX audit by three AI auditors; two bugs fixed (local, unpushed)

- Three `ux-auditor` agents (Sonnet; definition in `~/.claude/agents/`, outside the repo) walked a seeded throwaway copy: student on a phone in Arabic, parent plus English student in dark mode, owner and teacher on desktop. The ranked report is kept outside the repo (the repo is public): the owner has it.
- **Fixed:** the new-courses strip made the student home 3,680 px wide on a phone (`.roller` and its grid parent had no `min-width: 0`; one or two cards now render still); English users were sent to the Arabic site by bare `redirect("/courses/...")` in server actions (exam start and finish, practice, review, teacher homework create); new `src/lib/redirect-locale.ts` (`redirectLocal`). Guards: `e2e/locale-redirect.spec.ts` and a no-sideways-scroll check in `e2e/alerts-reviews.spec.ts`.
- **Open, top of the list:** teacher deletes of homework, exams and questions have no confirmation; the public contact is a personal Gmail; the phone number is put in the sign-in error URL; the live guardian-consent wall has no "remind my parent"; the admin overview does not show what needs the owner. Full list in the report.

## 2026-11-14: support email inbound, Turnstile, Redis rate limits, restore drill, Sentry check (local, unpushed)

- **Admin email (production data, done).** Admin `0556926246` now has `chemical.mohammed@gmail.com`. The student "Mohammed MAS" (plans and orders kept) moved to
  `malsaadi2013@icloud.com`; the other student account that held that address now has no email. One transaction, targeted by id, before-values saved outside the repo.
- **Support inbound.** `/api/webhooks/resend-inbound` (Svix signature check, `RESEND_INBOUND_SECRET`) turns mail to the support address into a `SupportTicket`
  (id `inb_<resend id>`, so retries are harmless), then the AI draft and the owner notice. `src/lib/inbound-mail.ts` ignores our own address, bounces, auto replies, the
  contact-form copy (`[Support: ...]`) and dmarc reports. `replyTicket` now sets Reply-To to `CONTACT_EMAIL`. Needs the Resend inbound webhook set to that URL.
- **Turnstile.** `src/lib/turnstile.ts`, `src/components/Turnstile.tsx`, CSP allows `challenges.cloudflare.com`; checked on signup, contact and `/teach`. Off until both keys are set.
  A failed check answers with the same "too many attempts" message. Cloudflare being down leaves the forms open.
- **Rate limits** (`src/lib/rate-limit.ts`): Upstash Redis over REST when configured, the `AuthAttempt` table otherwise or on any Redis failure. Still check-then-record, so the
  overshoot note stays.
- **Restore drill** `scripts/restore-drill.mjs` + weekly `.github/workflows/restore-drill.yml`: a Neon branch of production as of 30 minutes ago, smoke counts, always deleted.
  Never run against Neon yet (needs the key).
- **Sentry:** `/admin/ai` shows whether `SENTRY_DSN` is set and can send a test error.

## 2026-11-13: AI coworkers, foundation: owner desk and morning briefing (local, unpushed)

Owner wants AI coworkers instead of staff, on whichever model is cheapest at the same quality (Gemini is fine). What already existed: `askJson` on Gemini
(`src/lib/ai.ts`), the privacy-first `AiRun` log (counts only, never prompts or replies), AI homework suggestions, AI ticket drafts (`SupportTicket.aiDraft`),
the suggestion-box digest. Each already has its own approval spot (the teacher releases a grade, the owner sends a ticket reply), so no generic queue was built yet.

- **Chief of staff.** `src/lib/briefing.ts`: `gatherBriefing` (SQL counts only: revenue and new students in 24 h, failed payments, open tickets and requests, held
  reviews, pending teacher applications, unanswered questions, homework ungraded over 48 h, live sessions today), `briefingLines` (works without AI),
  `summarise` (Gemini writes 2-3 bilingual sentences from the numbers; no names or message text leave the building), `sendBriefing` (in-app notice per admin plus an
  email to admins with an address, else `CONTACT_EMAIL`; once a day by dedupe key). Cron `/api/cron/briefing` at 02:00 UTC = 06:00 Gulf.
- **Owner desk** `/admin/ai` (new tab): AI on/off and model, today's briefing, "Send it to me now", and 30-day usage per kind from `AiRun` (calls, errors, tokens).
  `AiRun.kind` gained `briefing`.
- **Support agent (triage upgrade).** `src/lib/support.ts`: the drafting model now also reads the sender's account (`accountContext`, `loadAccountFacts`: plans with
  state and the last three orders for the account that uses the ticket's email; no name or contact detail) and raises a flag (`refund`, `payment`, `account`, `bug`,
  `complaint`) with a one-line reason. Stored on `SupportTicket.aiFlag` and `aiReason` (migration `20261123100000_support_ai_flag`, additive). The admin support page
  shows the flag chip and reason and sorts flagged tickets first; the new-ticket notice says "needs your decision"; the morning briefing counts them. Privacy topics
  still never reach the model, and nothing is sent without the owner pressing Send.
- **Researched, not adopted:** GitHub and plugin directory. Useful later: promptfoo (MIT) for Arabic marking and support evals, dbhub (MIT, read-only DB MCP) for a
  Claude Code coworker on a read-only Neon role, Anthropic directory plugins "Customer Support" and "Answering Agent". Not needed: Cossistant (AGPL), Langfuse
  (we already log runs), external support inboxes (our own `SupportTicket` covers it).
- **Open / owner needs:** see the closing message of this session (Gemini key and model price check, `CONTACT_EMAIL`/admin email, `CRON_SECRET`, Resend plan).

## 2026-11-13: live sessions in the course editor, grade notices, August promotion, course ratings, locked cards (local, unpushed)

Owner request, four parts. Owner answers: live stays on Meet/Zoom/Teams links with the recording kept as a VdoCipher lesson (VdoCipher is
recorded-video only to our knowledge; not confirmed with them), in-app notices for everyone and email only for key moments, rating allowed at 70% of
lessons (or 30% once the plan ended), unsubscribed courses grey with a colour reveal.

- **Live in the course editor.** `admin/courses/[id]` has a "Live sessions" block: schedule form (reuses `scheduleLive`, now with `back=course`), upcoming list
  linking to `/teacher/live` for edits and pricing, and per past session an "Add recording" form (`addRecording`, VdoUpload then a VIDEO lesson at the end of the
  course's last topic). Teachers still need `liveApproved`.
- **Notices.** `src/lib/live-alerts.ts`: `notifyLiveScheduled` (in-app `LIVE_SOON` to every student of the grade, batches of 500, runs in `after()`) and
  `remindLiveToday` used by the new daily cron `/api/cron/live-day` (04:30 UTC; sessions in the next 24 h; in-app and email to anyone whose plan opens live;
  dedupe keys). `notifyNewCourse` now reaches every student of the grade (was: same-subject holders, cap 500), also in `after()`.
- **August promotion.** `User.gradePromotedYear`; `src/lib/grades-next.ts` (`nextGrade`: same country, curriculum and track, level+1, none for terminal years);
  cron `/api/cron/promote` (`30 5 1 8 *`) moves each student once a year, notifies them (email for this one) and their parents (in-app). `?dry=1` reports and
  changes nothing: **run it first**. Entitlements are never touched.
- **Ratings.** `CourseReview` + `ReviewStatus` (migration `20261122100000_grade_promotion_and_reviews`, additive). `src/lib/review-eligibility.ts`
  (`canRate`, constants), `src/lib/reviews.ts` (`courseRatings`, `teacherRating`, `rateState`). Student form on the course page (`#rate`), numbered 1 to 5 pills,
  contact details refused. 1 or 2 out of 5 is HELD and notifies admins; `/admin/reviews` (new tab and overview tile) publishes it or removes it with a written
  reason; every decision keeps who and when. Shown only from 3 published reviews: chip on `CourseCard`, teacher header and a "Student reviews" list (grade only,
  no names). Erasure and `/api/health` know the new table and column.
- **Student home.** `CourseCard` takes `owned`: subscribed shows a "Subscribed" chip; not subscribed has a dashed edge, a lock chip and a grey cover that fades to colour on hover, focus or tap
  (two stacked images, opacity only, so it stays inside the motion rules). Used on `/me` for the Continue and per-subject lists.
- Also fixed: `admin.copyUnit` and `admin.copyUnitTo` were missing from the admin namespace (they lived under `office`), so the course editor logged MISSING_MESSAGE.
- **Open:** VdoCipher live not confirmed with them; the August email goes one at a time (move to a queue past a few thousand students); Resend free tier is about
  100 emails a day, so the same-day live reminder and the August mail need a paid plan once volume grows; the cron only sees sessions in the 24 h after 04:30 UTC.

## 2026-11-13: mandatory homework and exams close the next lessons (local, unpushed)

- **Rule (owner's answers, all recommended):** a teacher ticks **Required** on a homework, a quiz on Google Forms, or an
  in-site exam, and picks the lesson it follows. A student cannot open the lessons *after* that lesson until they have handed
  it in (homework: a submission, status SUBMITTED or GRADED, a RETURNED one does not count; exam: an attempt submitted).
  Finishing is enough (no minimum mark). Lessons the student's plan does not open never block. Staff are never gated.
  Existing work stays optional (`required` defaults false), so no current student is locked out.
- **Where it is enforced:** the pure rule is `src/lib/gate.ts` (tests in `gate.test.ts`), the loader `src/lib/gate-data.ts`.
  Closed lesson: the lesson page shows what to finish first (no video, no PDF), the practice page and its action, the review
  action, the PDF pages route and lesson question pictures. The course page shows a banner and a lock on the closed rows.
- **Google Forms:** the student opens the quiz through the site, comes back and presses **I finished** (`confirmFinished`;
  refused until the site recorded the open). That creates a SUBMITTED submission. Responses upload (Check) lists who pressed
  it but has no answer in the file; Save scores puts the real score on the same row.
  "Exam on Google Forms" is the same Quiz on Google Forms (name it as an exam): there is no separate Google exam type.
- **Teacher:** lesson select and a Required switch are on the assignment form; the exam page has the same two (an exam only
  counts once published); a required assignment lists subscribers who have not handed in, with a **Let through** button
  (`letThrough`). Exams have no let-through button.
- **Migration:** `20261121100000_required_lesson_gate` is additive (`Assignment.required`, `ExamPaper.lessonId`, `ExamPaper.required`).
- **Open:** a self-confirmed "I finished" is not proof; the teacher sees the missing answers only after uploading the file.
  The student dashboard's "continue" may point at a closed lesson, which then shows the notice.

## 2026-11-13: teacher manual, new edition (not in the repo)

- New Arabic and English PDF manual for teachers (14 chapters plus a one-page checklist), written from the code as of today: live in the course editor, notices to the grade, required work, Google Forms quizzes, ratings, discount codes, statements. Built with headless Chrome from `content.mjs` and `build.mjs`; both live outside the repo (public repo) in `Documents/Dhirwa teacher manual/`.
- Stale items found while writing it: `live.zoneHint` still says the admin sets the seat price (teachers can), `docs/question-import-template.md` promises line numbers on a failed import and omits the `1,3` multi-answer form, the teacher gets no notice for a new student question or a new review.

## 2026-11-13: teacher notices, publish gate, publish alert, payouts (local, unpushed)

- **Teacher notices.** A student's question rings the course teacher's bell (`QUESTION_NEW`, no email). A review reaches the teacher when it becomes visible (`REVIEW_NEW`): at once for 3 to 5 stars, after the owner publishes a held 1 or 2 star one; a removed one never does (`src/lib/review-alerts.ts`). New cron `/api/cron/teacher-digest` (03:30 UTC, 07:30 Gulf) sends one email per teacher with something waiting (unanswered questions, homework over 48 h, open parent requests, new ratings), with the unsubscribe link; nothing when the queue is empty (`src/lib/teacher-digest.ts`).
- **Publish gate.** `src/lib/publish-check.ts`: titles in both languages, a description, one lesson with a video, PDF or questions, and an active whole-course package with a price and an AED price. `updateCourse` saves the course hidden, checks, and refuses with `?publishError=`; the editor shows a "Before you publish" list. Cover and teacher photo or bio are warnings only. Applies to admin and teacher alike; already published courses are untouched.
- **Owner told.** Every publish sends the admins an in-app notice (`src/lib/course-published-alert.ts`) and the morning briefing counts courses published in 24 hours and statements ready to pay.
- **Payouts, manual bank transfer.** Teachers save holder, bank and IBAN on My account (`src/lib/iban.ts` checks the mod-97 digits); shown masked. New admin tab Payouts (`/admin/payouts`): statements ready (acknowledged, positive, bank details present), a CSV for the bank's bulk upload, and "Mark paid" with a reference, which notifies the teacher (`PAYOUT_PAID`, essential, with email) and shows "Paid on" on their Earnings page. The platform never moves money.
- **Refund hold.** The statements cron now covers each teacher's ledger from where their last statement ended up to 14 days before the issue day, so a refund inside the hold nets out before payment; `payableAt` is the 10th. Statements issued before this had no window (`coversTo` null) and are treated as whole calendar months. Migration `20261124100000_teacher_notices_payouts` (additive). The earnings page now keeps the statements list when there are no sales rows.
- **Open.** Ask the lawyer about wording of the 14-day hold and bank-detail handling in the teacher terms (not added to the terms yet). The first statement after deploy (1 December) will cover sales up to 17 November only, so teachers see a shorter first window; tell them once. The old manual text said teachers get no question or review notice; the manual (outside the repo) now matches.
- New tests: `publish-check`, `teacher-digest`, `iban`, `payouts`, `statements` windows, and `e2e/teacher-alerts-payouts.spec.ts` (question bell, review notices, empty-course gate and owner alert, bank details and mark paid, digest route auth).


## 2026-11-14: Impeccable audit of the platform, tap-target fixes (local, unpushed)

- **What was audited.** The Impeccable detector over `src/` (0 findings), 8 live public pages on desktop and 2 on a 390px phone, a code-level pass (tokens, RTL, labels, headings, focus), and a signed-in walk as student, teacher, admin and parent in the throwaway e2e database, on an Arabic phone and an English desktop. 52 pages per run. Result: no contrast, heading, sideways-scroll, label or image-alt problems, apart from one unlabelled checkbox.
- **Fixed.** A `.link-tap` class (`globals.css`) gives standalone text links a 44px tap area; applied to the flagged links on account, parent, admin course editor, admin catalog and teachers, course page, teacher bank and live pages. Pill buttons on account, catalog and the payment poll got `min-h-(--control-h)`. The leaderboard checkbox on `/teacher/bank` has an `aria-label`.
- **Guarded.** `e2e/signed-in-ui.spec.ts` walks 25 signed-in pages in four personas and fails on sideways scroll, a page without exactly one h1, a nameless link or button, an unlabelled field, an image without alt, a target under 44px, or text under WCAG AA contrast. It retries once because the dev server can abort a first visit while compiling.
- **Hydration error #418 on /ar (production).** One scan caught it on the Arabic home page. It did not repeat in 5 more production scans (3 desktop, 2 phone) or in the local dev server, which would print the differing node. Not reproduced, so no code change; likely a deploy-time mismatch between page and chunk versions. If it shows again, check the Sentry events once the DSN is set.
- **Home steps.** The pinned steps now start at 55% opacity instead of 25% (`Motion.tsx`), so the resting text keeps about 3:1 contrast for the large headings.
- **Left as is.** `PRODUCT.md` and the surface brief still describe the replaced Contour and Metro directions; course covers are plain `<img>` without a size ladder. Both are open.


## 2026-11-14: course covers through the image optimizer; PRODUCT.md, DESIGN.md and the home brief refreshed (local, unpushed)

- **Covers.** `CourseCard` and the course page now render covers with `next/image` (`fill`, a `sizes` hint, `priority` on the course page hero), so a phone gets a resized WebP or AVIF instead of the full upload (up to 5 MB). `next.config.ts` allows only `/api/covers/**` and `/flags/**` as local sources. The versioned `?v=` URL and the route's one-year immutable header keep the optimized copy cached. The cover route itself, the private blob and the editor preview are unchanged. `e2e/course-cover.spec.ts` checks the markup and that the optimizer accepts the URL; the e2e database has no storage token, so the picture itself was not loaded here. **Check on the first deploy:** open a published course that has a cover and confirm the picture shows and the network tab shows `/_next/image`. If the optimizer cannot read the cover route, revert `CourseCard` and the course page to plain `<img>` (the old markup is in git).
- **Documents.** `PRODUCT.md`: teacher added as a user; GSAP and the two themes stated; the domain is live; the Contour identity replaced by the November 2026 one; stale counts removed. `.impeccable/surfaces/src-app-locale-page-tsx.md` rewritten (version 2) from the dropped Curriculum Metro direction to the current home page. `DESIGN.md`: the 44px rule now names `.link-tap` and the signed-in spec, the cover rendering, and the 55% step start.


## 2026-11-14: Ruflo swarm review merged; verified phone numbers (F040, F061)

- **Swarm.** A 155-agent role swarm (Ruflo 3.77.1 role definitions on Claude Code subagents: 60 reviewers, 86 skeptics, 9 fixers) reviewed all ten areas. 189 distinct findings, the top 45 verified, 34 fixed in commit 9c4dcc7 (merged to main and live), 15 new test files (455 to 574 unit tests). Full report, data and decisions list: `C:\Users\sw-os\Documents\Dhirwa ruflo report\` (outside the repo on purpose). Ruflo itself is installed only in the worktree `../dhirwa-ruflo` (branch `ruflo-revision`); its generated `.claude/`, `.claude-flow/`, `CLAUDE.md`, `.mcp.json` and `.swarm/` are not in this repo.
- **Verified phone.** `User.phoneVerifiedAt` (additive migration 20261125100000; every number on file today is backfilled as verified from the account's creation date, so no live account changes). Set when a WhatsApp code creates the account or when a guardian creates a parent account through the WhatsApp link; cleared when the profile form types a new number; left empty for password signup. `src/lib/phone-proof.ts` `claimProvenPhone`: when a code or WhatsApp link proves the holder of a number whose row was never verified, the row gets a random password and a new `passwordChangedAt` (the squatter's password and sessions end) and is marked verified. Used in the phone sign-in code step (students and parents only) and in `approveGuardian`. Closes F040 and F061. New unit test and an e2e case in `e2e/otp.spec.ts` (runs with the WhatsApp stand-in).
- **Still open from the swarm.** 144 findings were not verified; F002 (negative statements not carried forward), F001 (IBAN swap after acknowledgement), F043, F063, F122, F123, F140, F112 need a product decision or a larger change. The behaviour changes in section 5 of the report are now live; watch the first week for support messages about Google sign-in, discounts and unsubscribe.


## 2026-11-14: swarm round 2 stopped by the owner, nothing changed

- Round 2 (verify the 144 unchecked findings, fix the confirmed ones, implement the 7 product decisions F002, F001, F043, F063, F122+F123, F140, F112) was started and stopped by the owner during verification, before any fixer ran. No code, migration or message change came out of it; the worktree `../dhirwa-ruflo` has no source changes beyond main (d9b2a8c).
- **Still open:** the 144 unverified findings (116 P2, 28 P3) in `C:\Users\sw-os\Documents\Dhirwa ruflo report\swarm-findings-data.json`, and the 7 product decisions (8 findings) listed above (F002 negative statement carry-forward, F001 IBAN swap after acknowledgement, F043 erased user with pending order, F063 teacher discount cap, F122 and F123 guardian consent through a self-registered parent and the link code, F140 inbound support email and the no-AI privacy rule, F112 finishing a video re-renders the lesson).

## 2026-11-18: referral v2 (sender 5%, one course, no stacking) and the course invite email as a copy of the course page

- **Referral rules.** Only the sender is rewarded. When an invited friend's first order is paid, the sender gets one reward: `referralRewardPercentOff` (5) off ONE course, once, with no expiry. The friend's welcome discount is retired (`referralWelcomePercentOff` stays in the table, always 0, and its admin field is gone). Migration `20261130100000_referral_reward_five_percent` (additive) sets the reward to 5 and the welcome to 0 on the live settings row, so the program turns on when this deploys; an admin can set it to 0 to pause.
- **How the reward appears.** It is never typed. `src/lib/referral-reward.ts` finds the buyer's unused reward and, at checkout (page and API both call it, so the amount agrees), applies it to the course with the most to pay, only when nothing else discounts the order: no bundle, no coupon, no temporary package price. If another discount is on the order the reward is kept and the page says so. It is platform-funded like the old reward (`applyPlatformDiscount`, now with an optional one-course scope), so teacher pay is unchanged. The order stores the reward coupon id, so a paid order uses it up.
- **How a friend is credited.** Link `/{locale}/r/{code}` sets a 30-day cookie `dh_ref` and opens the catalogue; typing the code at checkout also works and now takes nothing off. The checkout API credits the sender only if the friend is not the sender's family, has no earlier paid order and no earlier referral.
- **Account page.** Shows the invitation link and code, a "reward ready" line when one is waiting, and the number of friends who enrolled (hidden at 0).
- **Course invite email.** `src/lib/course-email.ts` renders the course page as email HTML for a visitor who holds nothing: cover, grade, title, headline, description, Subscribe and free-lesson buttons, from-price, units and lessons (free lessons link in, others have a Rent button), teacher, live seats, plans with prices, per-lecture price, saving and Subscribe links to checkout. No site header or footer banner; the unsubscribe link stays at the bottom because optional mail must carry it. The admin's body text is a short note above it; the title is the subject. A long course lists the first 60 lessons and links to the rest. The in-app notice and the WhatsApp message are unchanged.
- **Checks.** `tsc`, `npm test` (663 passing, new tests for the reward rule, the one-course discount, the referral link rules and the email), eslint on the changed files. The checkout flow was not run against a database, and no real email was sent.
- **Open.** Owner approval to push and deploy (the migration turns the program on). A real test email to check the look in Gmail and Apple Mail.

## 2026-11-22: Ziina status on the admin order, and teacher invitations by email (local, unpushed)
- Admin order page shows Ziina's live status and last error for an unpaid Ziina order (`fetchIntent`); pushed as 902f9f3.
- **Invite teachers by email** (admin, `/admin/teachers`, panel "Invite teachers by email"): up to 20 addresses per send, one email per address ever (`TeacherOutreach`, additive migration `20261201100000_teacher_outreach`), sent from the Dhirwa domain through Resend with Reply-To set to the admin's own address (there is no shared mailbox). Email copy in `src/lib/teacher-invite-email.ts` (ar and en, teacher share read from the finance settings, example price labelled illustrative); a test copy goes to the admin only. "Mark as asked to stop" keeps the address on file; nothing is mailed twice. Tests: `teacher-outreach.test.ts`.
- Open: the Arabic copy needs the owner's read; replies to the invitation are handled by hand (no automatic unsubscribe link for non-users); the migration applies with the production build.
