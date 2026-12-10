import { getTranslations } from "next-intl/server";
import { Mark } from "@/components/brand/Mark";
import { LessonPanel, ProgressPanel } from "@/components/marketing/ProductPanels";
import { getHomeCounts, visibleCounts } from "@/lib/home-stats";
import { Onboarding } from "./Onboarding";

/**
 * The store apps' first screen for someone not signed in: "the climb". Three pages over the living ridge map: what
 * Dhirwa is (with today's real counts), how you learn, and where it takes you. Create account and Sign in on every page.
 */
export async function AppWelcome({ locale }: { locale: string }) {
  const [t, th, counts] = await Promise.all([getTranslations({ locale, namespace: "app" }), getTranslations({ locale, namespace: "home" }), getHomeCounts()]);
  const stats = visibleCounts(counts);
  const total = 3;

  const pages = [
    {
      key: "arrive",
      title: t("welcomeTitle"),
      body: t("welcomeLede"),
      // The brand intro lands on this mark on the first launch.
      visual: (
        <span data-intro-target="" className="inline-block">
          <Mark size={88} className="text-ink" />
        </span>
      ),
      extra:
        stats.length > 0 ? (
          <ul aria-label={t("onboardStats")} className="onboard-stats">
            {stats.map((s) => (
              <li key={s.key} className="grid justify-items-center">
                <span className="num font-display text-h2 leading-tight font-semibold">{s.value}</span>
                <span className="text-small text-ink-muted">{th(`legend.units.${s.key}`)}</span>
              </li>
            ))}
          </ul>
        ) : undefined,
    },
    {
      key: "learn",
      title: t("onboardLearnTitle"),
      body: t("onboardLearnBody"),
      visual: (
        <div className="card p-5 text-start">
          <LessonPanel t={th} />
        </div>
      ),
    },
    {
      key: "peak",
      title: t("onboardPeakTitle"),
      body: t("onboardPeakBody"),
      visual: (
        <div className="card p-5 text-start">
          <ProgressPanel t={th} />
        </div>
      ),
    },
  ];

  return (
    <Onboarding
      pages={pages}
      rtl={locale === "ar"}
      labels={{
        region: t("onboardRegion"),
        next: t("onboardNext"),
        pages: pages.map((_, i) => t("onboardPage", { n: i + 1, total })),
        signUp: t("welcomeSignUp"),
        signIn: t("welcomeSignIn"),
        browse: t("welcomeBrowse"),
      }}
    />
  );
}
