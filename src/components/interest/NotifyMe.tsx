import { BellRing, Check } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { auth } from "@/auth";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";
import { wantSubject } from "./actions";

/**
 * Shown where there is nothing to buy yet. A student leaves their wish; a visitor makes an account first and comes back
 * here (`path`, with its language). Parents and staff see nothing: the notice goes to students.
 */
export async function NotifyMe({ gradeId, subjectId, path }: { gradeId: string; subjectId: string; path: string }) {
  const t = await getTranslations("catalog");
  const user = (await auth())?.user;
  if (user && user.role !== "STUDENT") return null;
  if (!user) {
    return (
      <Link href={{ pathname: "/signup", query: { next: path } }} className="btn btn-primary w-fit">
        <BellRing aria-hidden="true" className="size-5" strokeWidth={1.75} />
        {t("notifyMe")}
      </Link>
    );
  }
  const waiting = await db.subjectInterest.findUnique({ where: { userId_gradeId_subjectId: { userId: user.id, gradeId, subjectId } }, select: { createdAt: true } });
  if (waiting) {
    return (
      <p role="status" className="flex items-center gap-2 font-semibold text-up">
        <Check aria-hidden="true" className="size-5 shrink-0" strokeWidth={2} />
        {t("notifyDone")}
      </p>
    );
  }
  return (
    <form action={wantSubject}>
      <input type="hidden" name="gradeId" value={gradeId} />
      <input type="hidden" name="subjectId" value={subjectId} />
      <SubmitButton showSaved={false} className="btn btn-primary">
        <BellRing aria-hidden="true" className="size-5" strokeWidth={1.75} />
        {t("notifyMe")}
      </SubmitButton>
    </form>
  );
}
