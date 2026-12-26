"use client";

import { useActionState } from "react";
import { resendGuardianLink } from "@/app/[locale]/account/actions";
import { SubmitButton } from "@/components/ui/SubmitButton";

type Labels = Record<"send" | "sent" | "failed" | "limited" | "done", string>;

export function GuardianLinkForm({ labels }: { labels: Labels }) {
  const [state, action] = useActionState(resendGuardianLink, null);
  const good = state === "sent" || state === "done";
  return (
    <form action={action} className="grid gap-2">
      {state && <p role={good ? "status" : "alert"} className={`text-small ${good ? "text-up" : "text-down"}`}>{labels[state]}</p>}
      <SubmitButton showSaved={false} className="btn btn-outline w-fit px-4 py-2 text-small">{labels.send}</SubmitButton>
    </form>
  );
}
