# Putting Dhirwa on the App Store and Google Play

This is the owner's guide. It says what is already built, what only you can do (accounts, payments, signatures),
and what to paste into each store form. Do the steps in order; each one needs the one before.

## What is built

- `mobile/`: the app. It opens https://dhirwa.ae/ar inside a phone app, shows a small "you are offline" page when there
  is no internet, and receives **push notifications** (the same notices the site shows under the bell: a teacher's
  answer, a new homework, a live class today, a payment receipt).
- **In-app purchases** (owner decision 2026-12-05): inside the app a course is paid through Apple or Google, using
  RevenueCat (`@revenuecat/purchases-capacitor` 15.1 in `mobile/`). The site knows it is inside the app from the
  `DhirwaApp/ios` or `DhirwaApp/android` tag the app adds to every request, and there it shows the store price instead
  of Ziina. The purchase screens (`AppBuy`), `/api/app-purchase` and the RevenueCat webhook that grants the course
  and writes the ledger rows are built. The website keeps Ziina.
- `.github/workflows/mobile.yml`: GitHub builds both apps on its own machines, the iPhone app on a Mac (you have no
  Mac; Mac minutes are free because the repository is public). It starts when a tag `app-v<version>` is pushed, or
  from the Actions tab. Without the secrets in step 5 it only proves both apps compile; with them it signs and uploads
  to TestFlight and Play internal testing.
- **Fixing problems from the PC.** The apps open the live site, so almost every fix ships with a normal site deploy and
  reaches every phone at once, with no store update. Every error from inside an app is logged with `ios` or
  `android` and the app version (`docs/log-sources.md`); Claude reads them with
  `node --env-file=.env.local scripts/logs.mjs platform=ios level=ERROR`. A native change needs a new build: raise
  `version` in `mobile/package.json` and push a tag `app-v<that version>`. To retire a broken build, set
  `NEXT_PUBLIC_APP_MIN_VERSION` in Vercel: older apps then show "Update Dhirwa" with the store link.
- App id on both stores: **`ae.dhirwa.app`**. It can never change after the first upload, so confirm it before step 3.
- Push is off until the Firebase key is in Vercel (step 4). Without it the site works exactly as today.

## Your steps

### 1. Apple Developer Program, as an organisation (about 2 weeks, USD 99 a year)

1. Get a free **D-U-N-S number** for the company that holds the Dhirwa trade name: https://developer.apple.com/enroll/duns-lookup/ .
   Dun & Bradstreet can take up to 2 weeks. The legal name must match the trade licence exactly.
2. Enrol at https://developer.apple.com/programs/enroll/ as an **Organisation**, not an individual. An individual account
   shows your personal name as the seller on the store page.
3. Apple checks by phone that you may sign for the company. Then pay the USD 99.

### 2. Google Play Console (USD 25 once)

- Open https://play.google.com/console/signup . Choose an **organisation** account and use the same D-U-N-S number.
- Why not a personal account: a personal account made after November 2023 must first run a **closed test with at least
  12 testers who stay opted in for 14 days in a row** before Google allows a public release. An organisation account
  skips that.
- Google verifies the organisation and a contact phone; this can take a few days.

### 3. Firebase (free)

1. https://console.firebase.google.com : create project "Dhirwa". Turn **off** Google Analytics when asked (the app
   does not use it, and it would change the privacy answers below).
2. Project settings > General > **Add app > Android**, package name `ae.dhirwa.app`. Download `google-services.json`.
3. **Add app > Apple**, bundle id `ae.dhirwa.app`. Download `GoogleService-Info.plist`.
4. In the Apple developer site: Certificates, IDs & Profiles > **Keys** > "+" > tick **Apple Push Notifications service
   (APNs)** > download the `.p8` file (only once!). Note the Key ID and your Team ID.
   Then in Firebase: Project settings > **Cloud Messaging** > Apple app configuration > upload the `.p8` with the Key ID
   and Team ID.
5. In the Apple developer site: **Identifiers** > `ae.dhirwa.app` (create it if it does not exist yet) > tick
   **Push Notifications** > Save.
6. Project settings > Privacy (or "Data Processing and Security Terms") > accept the terms, and file a copy
   (see `docs/compliance/processors.md`).
7. Project settings > **Service accounts** > Generate new private key. Keep this JSON file secret: it can send
   notifications to every phone.

Never commit these three files: the repository is public. They go into GitHub secrets and Vercel only.

### 4. Vercel

Add `FIREBASE_SERVICE_ACCOUNT` (Production) with the whole service-account JSON from step 3.7 as its value. The next
deploy (only with your approval) also creates the new `PushDevice` table; the migration only adds a table.

### 5. GitHub secrets (free)

GitHub > the repository > Settings > Secrets and variables > Actions > **New repository secret**, one per line below.
Secrets are never shown in the public repository or its build logs. To turn a file into one line of base64, in
PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("google-services.json"))`.

1. **Firebase files** (from step 3): `GOOGLE_SERVICES_JSON` and `GOOGLE_SERVICE_INFO_PLIST`, each as base64.
2. **Android upload key.** Make one once and keep two copies somewhere safe, outside the repository (losing it means
   asking Google support before you can update the app):
   `keytool -genkey -v -keystore dhirwa-upload.jks -keyalg RSA -keysize 2048 -validity 10000 -alias upload`
   Then add `ANDROID_KEYSTORE_B64` (the .jks as base64), `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` (`upload`)
   and `ANDROID_KEY_PASSWORD`. Google keeps the real app-signing key (Play App Signing); this file is only the upload key.
3. **Play upload access.** Google Cloud > a service account > a JSON key; in Play Console > Users and permissions,
   invite the service account's email with release rights. Add the whole JSON as `PLAY_SERVICE_ACCOUNT_JSON`.
4. **App Store Connect API key.** App Store Connect > Users and Access > Integrations > App Store Connect API >
   generate a key with the **App Manager** role. Add `ASC_KEY_ID`, `ASC_ISSUER_ID`, `ASC_KEY_P8` (the text of the
   .p8 file) and `APPLE_TEAM_ID` (Membership details on developer.apple.com). Xcode on GitHub's Mac then creates the
   signing certificate and profile by itself.
5. Create the app record in App Store Connect (My Apps > "+", bundle id `ae.dhirwa.app`, name below) and note its
   **Apple ID** (General > App Information); the forced update needs it in Vercel as `NEXT_PUBLIC_APP_STORE_ID`.
6. Create the app in Play Console. Google requires the **first** Android bundle to be uploaded by hand: run the
   workflow once, download the `.aab` from the run's artifacts, and upload it in Play Console > Testing > Internal
   testing. After that every run uploads a draft by itself.
7. A run with the Apple secrets lands in TestFlight; install TestFlight on an iPhone and test there (see "Needs a real
   phone" below).

### 6. In-app purchases: Apple, Google and RevenueCat

**Lower fee (15% instead of 30%) on both stores:**
1. **Apple:** App Store Connect > Business > accept the **Paid Apps agreement**, then add a bank account and the tax
   forms. No paid product can go live without it. Then apply to the **App Store Small Business Program**
   (https://developer.apple.com/app-store/small-business-program/): 15% while proceeds stay under USD 1 million a
   year. The lower rate only counts from Apple's approval, so apply before the first sale.
2. **Google:** Play Console > Settings > **Payments profile**: complete it with the bank account. Then enrol in the
   **15% service-fee tier**: Play Console > Settings > Developer account > **Account group** (create one with just
   this account) and accept the 15% tier for the group. It covers the first USD 1 million of earnings each year.

**RevenueCat** (free until USD 2,500 a month of tracked revenue, then a small share; check their pricing page):
1. Sign up at https://app.revenuecat.com and create the project "Dhirwa".
2. Add an **App Store** app: bundle id `ae.dhirwa.app`, plus an **In-App Purchase key** from App Store Connect
   (Users and Access > Integrations > In-App Purchase) so RevenueCat can check receipts.
3. Add a **Play Store** app: package `ae.dhirwa.app`, plus a Google Cloud service-account JSON with access to Play
   Console's financial data (RevenueCat's setup screen walks through the roles).
4. Copy the two **public SDK keys** (`appl_...` and `goog_...`) into Vercel as `NEXT_PUBLIC_REVENUECAT_APPLE_KEY` and
   `NEXT_PUBLIC_REVENUECAT_GOOGLE_KEY`. They are public by RevenueCat's design (every app ships them), and the page
   inside the app is what calls RevenueCat, so they live with the site, not in GitHub secrets.
5. Accept RevenueCat's DPA and file it (`docs/compliance/processors.md`).

**Products, one per price point, in both stores:**
- Type **consumable**, so the same product can buy many different courses; the server will record which course each
  purchase was for.
- Product id `dhirwa_tier_<step>`, priced at **<step>.99 AED**, for example `dhirwa_tier_129` at AED 129.99. Use the
  same id in App Store Connect (In-App Purchases) and Play Console (Monetize > Products, one-time products), and add each one to
  RevenueCat. Create **all 54** (the list lives in `src/lib/app-price.ts`, `APP_TIERS_AED`):
  - every 10 AED from 19 to 199: 19, 29, 39 … 189, 199
  - every 20 from 219 to 499: 219, 239 … 479, 499
  - every 50 from 549 to 999: 549, 599 … 949, 999
  - every 100 from 1099 to 1999: 1099, 1199 … 1999
  If Apple has no AED price point at exactly <step>.99, pick the nearest one above and tell the developer, so the list
  in the code matches. A course whose app price would pass AED 1999.99 is not sold in the apps.
- **App price = web AED price x 1.24, rounded up to the next product** (owner decision 2026-12-05). Example: a 100 AED
  course targets 124, so it sells at AED 129.99 (`dhirwa_tier_129`). Set the UAE (AED) price as the base; the stores
  convert it for the other countries.
- **What actually arrives:** Apple and Google collect and pay the UAE's 5% VAT on app sales and take their 15% from
  the price without VAT. For AED 129.99: VAT about 6.19, fee about 18.57, so Dhirwa gets about **105.2 AED**, at
  or above the 100 AED web price.
- **Teacher split (built):** the store's VAT and fee come off first; the ledger records only what the store pays out,
  and the 30/70 split is worked out on that. Apple and Google issue the buyer's receipt, so Dhirwa issues no invoice
  for app purchases. Sandbox (test) purchases open the course but write no money rows.

**Connect RevenueCat to the site (webhook):**
1. Make a long random secret (any password generator, 40+ characters). In Vercel, add it as `REVENUECAT_WEBHOOK_AUTH`.
2. RevenueCat > Project settings > Integrations > **Webhooks** > Add: URL `https://dhirwa.ae/api/webhooks/revenuecat`,
   **Authorization header value** = the same secret. Send events for both stores and for production and sandbox.
3. Send a test event from that screen; the site answers 200.

**Refund protection ("buy, watch, refund"):**
- Refunds cannot be switched off in either store. When one goes through, the webhook ends the course access and
  writes the refund rows, so the teacher's balance is corrected too.
- **Apple:** RevenueCat > Project settings > Apps > the App Store app > **Handle refund requests**: choose "Let Apple
  decide" (send usage data). Apple then sees how much was used before deciding. The terms (section "Purchases in the
  Dhirwa apps") carry the buyer's consent to share it.
- **Google:** a buyer can refund by themselves only within 48 hours. After that a refund request comes to you
  (support email); the terms say refunds are decided by the store, so answer "no" unless something really failed.
- After **2** store refunds an account can no longer buy inside the apps (`REFUND_LIMIT`).
- Parents cannot yet buy for a child inside the apps (they see a short note); they buy on the website as before.
- Each product needs a short name and description in Arabic and English, and Apple asks for one review screenshot
  per product (a phone screenshot of the course page in the app is enough).

### 7. Store forms

Use the text and answers below. Screenshots: take them in the app on a phone, signed in as the demo student.

## Listing text

**Name** (both stores, 30 characters at most): `ذروة Dhirwa`

**Subtitle** (App Store, 30 max): ar `دروس الثانوية مع درجاتك الفعلية` · en `Secondary lessons, real scores`

**Short description** (Play, 80 max):
- ar: `دروس الصف العاشر إلى الثاني عشر، حصص مباشرة، واجبات ودرجاتك الفعلية أمامك.`
- en: `Grade 10-12 lessons, live classes, homework and your real scores in one place.`

**Full description** (both stores):

ar:
> ذروة منصة تعليمية لطلاب المرحلة الثانوية في الخليج ومصر، من الصف العاشر إلى الثاني عشر.
>
> في التطبيق:
> • شاهد دروس كورساتك المسجّلة بجودة عالية.
> • احضر الحصص المباشرة مع معلمك.
> • حلّ الواجبات والاختبارات وشاهد درجتك الفعلية وتقدّمك في كل درس.
> • اسأل معلمك عن أي درس وتصلك إجابته.
> • تنبيهات فورية: واجب جديد، حصة اليوم، إجابة معلمك.
>
> سجّل الدخول بحساب ذروة نفسه الذي تستخدمه على الموقع.

en:
> Dhirwa is a learning platform for secondary-school students in the GCC and Egypt, grades 10 to 12.
>
> In the app:
> • Watch the recorded lessons of your courses.
> • Join live classes with your teacher.
> • Do homework and quizzes, and see your real score and progress in every lesson.
> • Ask your teacher about any lesson and get the answer here.
> • Instant notices: new homework, a class today, your teacher's answer.
>
> Sign in with the same Dhirwa account you use on the website.

Courses are bought inside the app through Apple or Google, so the description may say so, but it must never mention
the website's prices or buying on the website: both stores reject an app that steers to an outside payment
(Apple 3.1.1 and 3.1.3, Google's payments policy).

**Keywords** (App Store, 100 characters, comma separated):
ar `ثانوية,دروس,رياضيات,فيزياء,كيمياء,أحياء,واجبات,حصص مباشرة,الصف الثاني عشر,مراجعة`
en `secondary,grade 12,math,physics,chemistry,biology,homework,live class,revision,GCC`

**Category:** Education (both). **Support URL:** https://dhirwa.ae/ar/contact . **Privacy policy:** https://dhirwa.ae/ar/privacy .
**Account deletion** (Apple 5.1.1(v), Play's deletion URL): in the app under Account, and the public page
https://dhirwa.ae/ar/delete-account (give this one to Play).

## Privacy answers

From `docs/compliance/ropa.md` and `docs/compliance/processors.md`. Suppliers that process data for Dhirwa (Vercel,
Neon, Resend, VdoCipher, Daily, Gemini, Firebase, RevenueCat) count as service providers, so nothing is "shared" or used for
"tracking". No ads, no ad id, no Firebase Analytics.

### Apple: App Privacy

Tracking: **No.** Every type below is **linked to the user**, used for **App Functionality** only unless noted.

| Apple data type | What it is in Dhirwa |
|---|---|
| Contact Info > Name | Account name |
| Contact Info > Email Address | Optional email; guardian email for consent |
| Contact Info > Phone Number | Mobile number |
| User Content > Other User Content | Homework uploads, answers, questions to teachers |
| User Content > Customer Support | Contact and suggestion messages |
| Purchases > Purchase History | Orders and receipts in the account, and in-app purchases (product, price, date) via RevenueCat |
| Identifiers > User ID | Dhirwa account id |
| Identifiers > Device ID | The push-notification token (only after the person allows notices) |
| Usage Data > Product Interaction | Lesson views, progress, quiz attempts; also **Analytics** (the 90-day pseudonymous events) |
| Diagnostics > Other Diagnostic Data | Error log lines (`SiteLog`) |
| Other Data | Date of birth and grade (age check and course matching) |

Not collected: location, health, financial info (in the app Apple or Google takes the payment; on the website card data stays with Ziina), contacts,
browsing history, photos library access beyond a file the student picks, audio.

### Google Play: Data safety

- Collected, not shared. Encrypted in transit: **Yes**. Users can ask for deletion: **Yes**. Deletion URL:
  https://dhirwa.ae/ar/delete-account (public, no sign-in; it explains deleting in the app or on the website).
- Personal info: Name (required), Email address (optional), Phone number (required), User IDs (required),
  Other info: date of birth and grade (required). Purpose: App functionality, Account management.
- Financial info: Purchase history (required). Purpose: App functionality.
- Messages: Other in-app messages (questions to teachers, requests). Purpose: App functionality.
- Photos and videos / Files and docs: homework the student chooses to upload (optional). Purpose: App functionality.
- App activity: App interactions (required). Purpose: App functionality, Analytics.
- App info and performance: Crash logs and Diagnostics (required). Purpose: App functionality.
- Device or other IDs: the push token (optional). Purpose: App functionality.
- Target audience (Play "Target audience and content"): 13-15, 16-17 and 18+. Not under 13, so the Families
  programme does not apply. Dhirwa has no under-13 student accounts anywhere (app or website): signup refuses a
  student under 13 and sign-in refuses any such account (`isChild` in `src/lib/age.ts`, `ChildAgeError` in
  `src/auth.ts`). A younger child studies on a parent's own account, so no data about the child is collected.
  Guardian approval for older teens follows each country (`GUARDIAN_AGE`: UAE 13, Egypt 15, Saudi and the rest of
  the Gulf 18).

**Privacy policy:** done. /privacy (version 2026-12-06) names push notifications, in-app purchases through Apple and
Google, Firebase Cloud Messaging and RevenueCat, says the apps are for students 13 and over and for parents, and that children under 13 study only on a parent's account. Everyone accepts it once again.

## Age rating

- Apple questionnaire: no violence, sexual content, gambling, drugs or horror: answer **None** to each. "Unrestricted
  web access": **No** (the app only shows dhirwa.ae; outside links open the phone's browser). "User-generated
  content / messaging": **Yes, moderated** (students write privately to their teacher; course reviews are public,
  low ratings wait for an admin, and an admin can remove any review; every review and question thread has a Report link, and a teacher can block a
  student from asking). Expect
  **4+** or **9+**; the content is suitable for the whole 13-18 audience either way.
- Play (IARC questionnaire): category Education, the same answers; "users can interact": Yes (with teachers). Expect
  Everyone / PEGI 3.

## Review notes (paste into App Store Connect and Play's "App access")

> Dhirwa is a learning app for secondary-school students aged 13 and over, and their parents: watch course videos, join live classes, do homework and
> quizzes, ask the teacher questions, and receive push notifications about homework, classes and answers.
> Children under 13 have no account of their own: a parent buys on the parent's account and the child studies from it,
> so no data about the child is collected.
> Courses are bought in the app with In-App Purchase (consumable products named by price, `dhirwa_tier_<aed>`; one
> purchase opens one course, and the access is kept on the student's Dhirwa account, so it returns on any device
> after signing in). Free lessons are open to any signed-in student.
>
> Native features: push notifications (Firebase Cloud Messaging / APNs), an offline screen, DRM video playback.
>
> Demo account (a student enrolled in one course with videos and homework):
> phone: ____________ password: ____________
> Sign in with "phone and password" on the first screen.

**Demo account:** make a separate student account for the reviewers (not your admin account), enrol it in one
real course with videos and a homework, and keep it active. Apple and Google both require working credentials.

**Risks to know about:**
- Apple prefers **non-consumable** products for content a person keeps. A consumable that unlocks a course is
  accepted for many course apps because access lives on the account (and Dhirwa's access has an end date), but a
  reviewer may ask. If so, the answer is the line in the review notes; the fallback is one non-consumable per course.
- Apple and Google refuse an app whose purchase screen points to the website or shows the lower web price. The app
  must show only the store price.
- Purchases need the server step (RevenueCat webhook, granting the course) before release, or a buyer pays and gets
  nothing. Do not submit for review until that step is done and tested in TestFlight and Play internal testing with
  sandbox buyers.

**Sign in with Apple:** Apple requires it (guideline 4.8) only if the app shows Google or Microsoft sign-in. The app
hides those buttons, so it is not needed. If they ever come back inside the app, Sign in with Apple must come too.

## Screenshots and images

- **App Store**, iPhone and iPad (the app is universal since 2026-12-10, so iPad users get the tablet layout, not a
  scaled iPhone). Screenshots: 3 to 10 for the **6.9-inch** iPhone display, portrait **1320 x 2868** or **1290 x 2796**
  pixels (Apple scales them down for smaller iPhones), and 3 to 10 for the **13-inch** iPad display, **2064 x 2752**
  pixels. The iOS simulator run (`.github/workflows/ios-sim-shots.yml`, iPad Pro 13-inch) produces exact iPad sizes.
- **Google Play**: 2 to 8 phone screenshots, PNG or JPEG, portrait 9:16 (for example **1080 x 1920**), each side
  between 320 and 3840 pixels. A **feature graphic 1024 x 500**. An **icon 512 x 512** PNG:
  `mobile/assets/play-icon-512.png`.
- Show real screens from the demo account (a lesson, a quiz score, the notification list, a live class). DESIGN.md
  applies: real numbers only, no invented ratings or student counts. Never use the "First light" look in store images.

## Needs a real phone (cannot be checked on a PC or emulator)

- **iPhone video**: VdoCipher plays through Apple FairPlay in the iPhone web view. Check a paid lesson plays in the
  TestFlight build. If it shows an error, VdoCipher's iOS support settings for the account are the first place to look.
- **iPhone push**: needs the APNs key (step 3.4), a TestFlight build and a real iPhone. Simulators do not get push.
- **Android video on a real phone**: Widevine on an emulator is limited; confirm on a phone too.

## Kept in sync

Change these together, or a store review will find the mismatch:
- `/privacy` (and its `PRIVACY_VERSION` in `src/lib/legal.ts`), `docs/compliance/processors.md`, and the Data safety and
  App Privacy answers above.
- `/delete-account` and the deletion URL in Play Console.
- `CHILD_AGE` and `GUARDIAN_AGE` in `src/lib/age.ts`, the age passages in /privacy and /terms, and the Play target audience.
- `appendUserAgent` in `mobile/capacitor.config.json` and `platformOf` in `src/lib/app-platform.ts`: the site hides
  Ziina, prices and Google sign-in only when it sees `DhirwaApp/ios` or `DhirwaApp/android`.
- `eraseAccount` in `src/lib/erasure.ts` and every table that holds a person's data (push tokens included).

## For developers

- `mobile/` has its own `package.json` (Capacitor 8.6, `@capacitor-firebase/messaging` 8.7). Capacitor 9 came out on
  2026-11-30, but the Firebase plugin's iOS package still requires Capacitor 8; move to 9 when the plugin does.
- `cd mobile && npm ci && npx cap sync`. On Windows the iOS step cannot create its Swift Package symlink (Windows needs
  Developer Mode for symlinks); GitHub's Mac does it in `.github/workflows/mobile.yml`. `npm run icons` redraws icons and splash from the brand mark.
- Local Android build: Android Studio (JDK 21 and SDK 36), then `cd mobile/android && ./gradlew assembleDebug`. Put a
  `google-services.json` in `mobile/android/app/` to test push.
- In-app purchases: `@revenuecat/purchases-capacitor` 15.1 (registers as `Capacitor.Plugins.Purchases`). Its iOS
  package also requires Capacitor 8. It is configured only from JavaScript, so the page calls
  `Purchases.configure({ apiKey, appUserID: <Dhirwa user id> })` with `NEXT_PUBLIC_REVENUECAT_APPLE_KEY` or
  `NEXT_PUBLIC_REVENUECAT_GOOGLE_KEY`; using the Dhirwa id from the first call keeps webhook events tied to the
  account. Android declares `com.android.vending.BILLING`; iOS needs no entitlement for In-App Purchase.
- Server side: `src/lib/push.ts` (FCM HTTP v1, signs its own Google token, no SDK), `POST /api/push/register`,
  `src/components/NativePush.tsx` (runs only inside the app). Every in-app notice made by `createNotification` or
  `notifyMany` also goes out as a push, after the response, and a failed push never fails the action.
