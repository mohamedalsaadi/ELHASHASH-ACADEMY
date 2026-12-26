import { getTranslations } from "next-intl/server";
import { needsGuardian } from "@/lib/age";
import { db } from "@/lib/db";
import { GuardianLinkForm } from "./GuardianLinkForm";

/** Enough to notice a typing mistake, without showing the whole address on a shared screen. */
function masked(phone: string | null, email: string | null, viaWhatsApp: boolean) {
  if (viaWhatsApp && phone) return `${phone.slice(0, 4)}...${phone.slice(-3)}`;
  const [name, host] = (email ?? "").split("@");
  return host ? `${name.slice(0, 2)}...@${host}` : "";
}

/** Shown to a student who may not buy yet because the guardian has not opened the consent link. Nothing for everyone else. */
export async function GuardianLinkCard({ userId }: { userId: string }) {
  const u = await db.user.findUnique({
    where: { id: userId },
    select: { role: true, dateOfBirth: true, grade: { select: { country: { select: { code: true } } } }, guardianConsent: { select: { verifiedAt: true, guardianPhone: true, guardianEmail: true, viaWhatsApp: true } } },
  });
  const c = u?.guardianConsent;
  if (!u || u.role !== "STUDENT" || !c || c.verifiedAt || !needsGuardian(u.dateOfBirth, u.grade?.country.code)) return null;
  const t = await getTranslations("guardianLink");
  return (
    <section className="grid gap-3 card p-4" aria-labelledby="guardian-link">
      <h2 id="guardian-link" className="font-semibold">{t("title")}</h2>
      <p className="text-small">{t.rich("body", { to: masked(c.guardianPhone, c.guardianEmail, c.viaWhatsApp), b: (x) => <bdi dir="ltr">{x}</bdi> })}</p>
      <GuardianLinkForm labels={{ send: t("send"), sent: t("sent"), failed: t("failed"), limited: t("limited"), done: t("done") }} />
    </section>
  );
}
