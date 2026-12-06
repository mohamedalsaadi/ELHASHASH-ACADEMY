import { getTranslations } from "next-intl/server";
import { setAiConsent } from "@/app/[locale]/account/actions";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { db } from "@/lib/db";

/** True for a student who has not yet agreed that AI features send their text to Google Gemini. */
export async function needsAiConsent(userId: string | undefined): Promise<boolean> {
  if (!userId) return false;
  const u = await db.user.findUnique({ where: { id: userId }, select: { role: true, aiConsentAt: true } });
  return u?.role === "STUDENT" && !u.aiConsentAt;
}

/** The one place a student agrees to AI, naming the service and what is sent (App Store rule 5.1.2(i)). */
export async function AiConsentCard({ purpose }: { purpose: "assistant" | "grading" }) {
  const t = await getTranslations("aiConsent");
  return (
    <section className="grid gap-3 card p-4" aria-labelledby={`ai-consent-${purpose}`}>
      <h2 id={`ai-consent-${purpose}`} className="font-semibold">{t("title")}</h2>
      <p className="text-small">{t(purpose)}</p>
      <p className="text-label text-ink-muted">{t("terms")}</p>
      <form action={setAiConsent}>
        <input type="hidden" name="on" value="1" />
        <SubmitButton showSaved={false} className="btn btn-outline px-4 py-2 text-small">{t("agree")}</SubmitButton>
      </form>
    </section>
  );
}
