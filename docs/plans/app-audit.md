# App UI audit, 2026-12-10

Method: `e2e/app-shots.spec.ts` (screenshot matrix in Chrome device emulation with the app user agent, 8 device profiles x 12
screens x 4 roles), the owner's Honor Magic V5 (both displays) and iPhone 13 Pro (TestFlight), scored against the installed
skills (`platform-design-ios`, `platform-design-android`, `mobile-ios-design`, `mobile-android-design`) and `DESIGN.md`.

Note: Playwright's WebKit on this Windows PC lays pages out at the system display scale (125%), so a 768px iPad rendered 614px
wide. The first "before" run used it for the iOS profiles and was stopped; every profile now runs in Chrome emulation.

| # | Screen | Devices | Defect | Severity | Fix |
|---|---|---|---|---|---|
| 1 | Welcome (signed out) | iPhone SE and other short phones | Sign up / Sign in fell below the fold | High | Smaller mark and spacing under 44rem height |
| 2 | Welcome | all | No brand moment on first launch; the site's intro never ran in the app | Medium | Intro plays once per install, lands in the bar's mark |
| 3 | Every inner page | all | Back twice: the app bar's back button and the page's own back link | Medium | In-page back links hidden in the app |
| 4 | Every page | phones | About 90px of hero padding above the title under the bar | Medium | Pages start 1.25rem under the bar |
| 5 | Course, student home | phones | Titles at marketing display size (two to three lines for a course name) | Medium | Display and hero titles become a large title (h1 size) |
| 6 | Tab bar, app bar | phones | Thin glass: page text showed through and read as overlapping labels | High | Near-solid bars in the app |
| 7 | Tab bar | 360px phones, admin | Labels cut ("نظرة...") | Low | Labels may wrap to two short lines |
| 8 | More sheet | phones | Plain list, a big outlined close button over the grabber, no drag to close | High | Inset-grouped sheet: title, icon chips, chevrons, settings and sign-out cards, drag to close |
| 9 | App bar | phones | Always on screen while reading | Medium | Hides on scroll down, back on scroll up; fixed next to the rail and while a sheet is open |
| 10 | Popups (account, notifications, suggest) | phones | Full-screen page that pops in the middle | Medium | Page sheet from the bottom with a grabber and drag to close; centred from md |
| 11 | Confirm dialogs | phones | Small centred box | Low | Bottom action sheet, full-width buttons |
| 12 | Loading | all | Static skeleton read as frozen; the loading line ran under the status bar | Low | Slow sheen (off under reduced motion); line under the app bar |
| 13 | Open fold (724px) | Honor inner screen | About 60px empty band at the bottom (room kept for hidden tabs) | Medium | Padding removed in the fold band |
| 14 | Forms | iPhone | Fields under 16px make iOS zoom in on focus | Medium | Fields at 16px or more in the app |
| 15 | Links | iPhone | Long-press link previews (web-like) | Low | `allowsLinkPreview: false` (next store build) |

Still open after this pass (next passes):
- Two-pane layouts on tablets in landscape (course outline next to lesson; admin lists next to detail).
- A calm brand loader for waits over one second.
- More sheet snap heights (medium and large); it opens at content height, up to 92% of the screen.
- Device checks on the Android emulators (small phone, large phone, tablet, fold) once the system image is installed.
