"use client";

import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { reportContent } from "@/lib/report-actions";

/** A quiet "Report" link under a review or a question thread; it opens a ticket for an admin. */
export function ReportButton({ kind, id }: { kind: "review" | "question"; id: string }) {
  const t = useTranslations("report");
  const [state, action, pending] = useActionState(reportContent, null);
  if (state === "ok") {
    return (
      <p role="status" className="text-label text-ink-muted">
        {t("done")}
      </p>
    );
  }
  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="id" value={id} />
      <button disabled={pending} className="link-tap text-label text-ink-muted underline underline-offset-4">
        {t("report")}
      </button>
      {state && (
        <span role="alert" className="text-label text-down">
          {t(state)}
        </span>
      )}
    </form>
  );
}
