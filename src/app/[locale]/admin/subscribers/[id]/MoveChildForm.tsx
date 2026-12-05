"use client";

import { useActionState } from "react";
import { field, label } from "@/components/ui/form";
import { moveChildToParent, type MoveResult } from "./actions";

type Labels = { title: string; hint: string; phone: string; submit: string; notChild: string; noParent: string };

/** Moves an old under-13 account's courses to the parent's account, then erases the child's account (actions.ts). */
export function MoveChildForm({ userId, l }: { userId: string; l: Labels }) {
  const [state, action, pending] = useActionState<MoveResult | null, FormData>(moveChildToParent, null);
  return (
    <form action={action} className="grid gap-3">
      <h2 className="font-display text-h3 font-semibold">{l.title}</h2>
      <p className="text-small text-ink-muted">{l.hint}</p>
      <input type="hidden" name="userId" value={userId} />
      <label className={label}>
        {l.phone}
        <input name="parentPhone" type="tel" inputMode="tel" dir="ltr" required className={field} />
      </label>
      {state?.error && (
        <p role="alert" className="text-small text-down">
          {state.error === "no_parent" ? l.noParent : l.notChild}
        </p>
      )}
      <button disabled={pending} className="btn btn-outline w-fit">
        {l.submit}
      </button>
    </form>
  );
}
