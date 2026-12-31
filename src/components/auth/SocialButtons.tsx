import { getTranslations } from "next-intl/server";
import { signIn } from "@/auth";
import { Link } from "@/i18n/navigation";
import { appPlatform } from "@/lib/app-platform";
import { completeProfileUrl } from "@/lib/profile";
import { safeNext } from "@/lib/safe-redirect";

/** A provider shows only when its keys are set, so a button never leads to an error page. */
const PROVIDERS = [
  { id: "google", label: "google", on: () => Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) },
  { id: "microsoft-entra-id", label: "microsoft", on: () => Boolean(process.env.AUTH_MICROSOFT_ENTRA_ID_ID && process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET) },
] as const;

/**
 * "Continue with Google / Microsoft" above a form, with the "or" rule. Renders nothing while no provider is configured,
 * and nothing in the store apps: Google refuses OAuth inside a WebView, and App Store 4.8 would then ask for Sign in with Apple.
 */
export async function SocialButtons({ locale, next, parent, terms = true }: { locale: string; next?: string; parent?: boolean; terms?: boolean }) {
  if (await appPlatform()) return null;
  const shown = PROVIDERS.filter((p) => p.on());
  if (shown.length === 0) return null;
  const t = await getTranslations("signin");

  async function go(form: FormData) {
    "use server";
    const provider = PROVIDERS.find((p) => p.id === form.get("provider"));
    if (!provider?.on() || (await appPlatform())) return;
    // A new account gives its details before anything else (src/middleware.ts). An older one without a grade is asked for it:
    // by the dashboard, or by the profile page when there is a page to return to.
    const next = safeNext(String(form.get("next") ?? ""), "");
    await signIn(provider.id, { redirectTo: next || parent ? completeProfileUrl(locale, next, false, parent) : `/${locale}/dashboard` });
  }

  return (
    <div className="grid gap-3">
      {shown.map((p) => (
        <form key={p.id} action={go}>
          <input type="hidden" name="provider" value={p.id} />
          <input type="hidden" name="next" value={next ?? ""} />
          <button className="btn btn-outline w-full">{t(p.label)}</button>
        </form>
      ))}
      {terms && <p className="text-center text-label text-ink-muted">
        {t.rich("socialTerms", {
          terms: (chunks) => (
            <Link href="/terms" className="text-ink underline underline-offset-4">
              {chunks}
            </Link>
          ),
          privacy: (chunks) => (
            <Link href="/privacy" className="text-ink underline underline-offset-4">
              {chunks}
            </Link>
          ),
        })}
      </p>}
      <p className="text-center text-small text-ink-muted">{t("or")}</p>
    </div>
  );
}
