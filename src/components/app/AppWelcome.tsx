import { getTranslations } from "next-intl/server";
import { Mark } from "@/components/brand/Mark";
import { Link } from "@/i18n/navigation";

/** The store apps' first screen for someone not signed in: what Dhirwa is, then sign up, sign in or look around. */
export async function AppWelcome({ locale }: { locale: string }) {
  const t = await getTranslations({ locale, namespace: "app" });
  return (
    <main className="mx-auto grid min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] max-w-md content-between gap-10 px-6 pt-16 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div className="grid justify-items-center gap-6 text-center">
        <Mark size={96} className="text-ink" />
        <h1 className="font-display text-h1 font-semibold text-balance">{t("welcomeTitle")}</h1>
        <p className="text-ink-muted text-pretty">{t("welcomeLede")}</p>
      </div>
      <div className="grid gap-3">
        <Link href="/signup" className="btn btn-primary w-full">
          {t("welcomeSignUp")}
        </Link>
        <Link href="/signin" className="btn btn-outline w-full">
          {t("welcomeSignIn")}
        </Link>
        <Link href="/courses" className="link-tap mx-auto min-h-11 px-4 py-2 text-small font-medium text-ink-muted">
          {t("welcomeBrowse")}
        </Link>
      </div>
    </main>
  );
}
