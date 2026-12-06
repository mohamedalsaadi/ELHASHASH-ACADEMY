# App polish plan: the store apps as good as, or better than, the desktop site

Written 2026-12-07 for the owner. The apps are the website inside a Capacitor shell (see `mobile/`). Goal: iPhone, iPad,
Android phone, fold and tablet users cannot tell it is web, and the screens work better there than on a desktop.

## Rules we design by

Installed skills (text only, read them before a design pass): `platform-design-ios` and `platform-design-android`
(ehmo/platform-design-skills), `mobile-ios-design` and `mobile-android-design` (wshobson/agents), `ios-hig-design-guide`
(davepoon/buildwithclaude), plus `ui-moments` (motion) and `apple-design`. The rules that matter most for a web view:

- Touch targets 44 pt (iOS) and 48 dp (Android); safe areas respected; primary actions in the thumb zone.
- A tab bar for top-level destinations, never a hamburger; large titles on top-level screens; never fight the back swipe.
- Semantic colour, one accent, dark mode as a first-class theme; text never below 11 pt; Dynamic Type friendly sizes.
- Motion is short and physical (springs), and off under reduce-motion. Sheets rise from the bottom, not pop in the middle.
- Right-to-left is a design mode, not a flip: logical properties only (already the project rule).

## Where we are (done by 2026-12-07)

App shell (bar, tabs, rail, More sheet, welcome), rail with names, tablet rail from 40rem for folds, prefetch and 30/60 s
page memory, Frankfurt functions, spring tab icons, haptics, swipe-back (`DhirwaViewController`), forced-update screen,
errors tagged by platform, iPhone video in Safari's viewer, signed iOS builds in TestFlight, Android builds in CI.

## Phase 1: Audit on real devices (1 to 2 days)

Capture every screen, per role (student, parent, teacher, admin), on: iPhone 13 Pro (TestFlight), Honor Magic V5 folded and
unfolded (adb screenshots, both displays), and an iPad if one is available. Score each screen against the rules above and list
defects in one table (screen, device, defect, severity). Output: `docs/plans/app-audit.md`. Nothing is fixed before this exists,
so we fix what users meet most (dashboard, lesson, courses, notifications, account, checkout of the apps) first.

## Phase 2: Native feel (about 1 week)

1. Pull to refresh on list screens (touch handler at scroll top, `router.refresh()`, a spring-back indicator).
2. Bottom sheets for confirmations and pickers (ui-moments Drawer), centred dialogs only for destructive confirms.
3. Large collapsing titles on top-level screens; the bar title fades in as the large one scrolls away.
4. Remove web tells: hover-only states, text selection on chrome (done), 300 ms tap delay (`touch-action: manipulation`),
   focus rings after taps, link previews, zoom on input focus (inputs at 16 px).
5. Keyboard: inputs scroll into view, the bar above the keyboard on forms (exam answers, questions).
6. Android hardware back: close sheet, then history back, then exit with a double press (Capacitor `App` plugin).
7. Haptics on selections, toggles and success (the helper exists in `src/components/app/native.ts`).
8. Status bar and system bars follow the theme on both platforms.

## Phase 3: Loading and perceived speed (3 to 4 days)

- Keep `loading.tsx` skeletons on every tab route (ui-moments: Skeleton, Article Skeleton); add the missing ones (audit).
- A brand loader for waits over one second only (ui-moments: Tide Ring or Beat Bounce, monochrome, reduce-motion safe);
  never a spinner for under a second.
- Top progress line while a navigation is in flight (the existing `as-loader`), plus instant pressed states.
- Optimistic UI for toggles (AI consent, notifications read, favourite), image placeholders, font preload.
- Splash handoff: the page hides the splash when it has painted (already so), and an offline screen with a retry button.
- Measure again on the Honor and the iPhone after each step; the target is under 400 ms per tab on 4G.

## Phase 4: Tablets and folds (about 1 week)

- Two-pane layouts from 900 px: course outline on one side, lesson on the other; list and detail for orders and questions.
- A maximum content width and larger type steps on iPad; split-view and slide-over must not break the layout.
- Folds: re-layout without a reload on fold and unfold (works today); keep the hinge clear (`viewport-segment` rules exist).
- Landscape on phones: video full height, tabs hidden while a lesson plays.

## Phase 5: Video, documents, files

- iPhone video plays in Safari's viewer (done). Next: confirm it on a device; if the hand-off feels clumsy, wrap VdoCipher's
  native iOS SDK in a small Capacitor plugin (a few days, needs a Mac build step we already have in CI).
- PDF lessons and the answer pad: test scroll and pinch on iPad; upload and camera flows from the audit.

## Phase 6: Measure, then decide on a native rebuild (month 3)

Events already carry web, ios or android. Add navigation timing and crash counts by version. At about three months decide with
numbers whether to build a native student app (Expo spike below). Until then new data logic goes in `src/lib` so a native app
can call it later (rule in `AGENTS.md`).

## The Expo spike (result of the check, 2026-12-07)

A throwaway Expo app lives at `C:\Users\sw-os\Documents\dhirwa-native-spike\my-ios-app` (outside the repo). It type-checks,
passes `expo-doctor` (20 of 20) and bundles for iOS (1.5 MB Hermes bytecode). It is a bare template: nothing of Dhirwa is in it.
It is for judging how native an Expo screen feels on the owner's iPhone with Expo Go, nothing more.

## Order of work

1. Audit (Phase 1), 2. Native feel items 1, 6, 4 (pull to refresh, Android back, web tells), 3. Loading (Phase 3),
4. Tablets (Phase 4), 5. Video check, 6. Measurements. Each step ships as a web deploy; only Android back, status bar and
native plugins need a new store build.
