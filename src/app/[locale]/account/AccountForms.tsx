"use client";

import { useTranslations } from "next-intl";
import { field, label } from "@/components/ui/form";
import { useActionState, useState, useTransition } from "react";
import { CopyButton } from "@/components/ui/CopyButton";
import { PasswordField } from "@/components/ui/PasswordField";
import { changeOwnPassword, deleteAccount, generateParentCode, requestAccountDeletion, sendAccountCode, sendPasswordLink, updateProfile } from "./actions";

const button =
  "btn btn-primary w-fit text-small";

/**
 * An optional WhatsApp code that stands in for the password. Accounts made by phone or Google never chose
 * a password, so without this they could neither change it nor erase themselves.
 */
function CodeField({ canCode }: { canCode: boolean }) {
  const t = useTranslations("otp");
  const [sent, setSent] = useState<Awaited<ReturnType<typeof sendAccountCode>> | null>(null);
  const [pending, start] = useTransition();
  if (!canCode) return null;
  return (
    <div className="grid gap-2">
      <label className={label}>
        {t("code")}
        <input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} dir="ltr" className={field} />
      </label>
      <button type="button" disabled={pending} onClick={() => start(async () => setSent(await sendAccountCode()))} className={button}>
        {pending ? t("sending") : sent?.ok ? t("resend") : t("send")}
      </button>
      {sent && (
        <p role={sent.ok ? "status" : "alert"} className={`text-small ${sent.ok ? "text-up" : "text-down"}`}>
          {sent.ok ? t("codeHint", { phone: sent.phone }) : t(`errors.${sent.error}`)}
        </p>
      )}
    </div>
  );
}

export function ProfileForm({ name, email }: { name: string; email: string }) {
  const t = useTranslations("account");
  const [state, action, pending] = useActionState(updateProfile, null);
  return (
    <form action={action} className="grid gap-3">
      <label className={label}>
        {t("name")}
        <input
          name="name"
          required
          minLength={2}
          maxLength={80}
          defaultValue={name}
          dir="auto"
          aria-invalid={state === "invalid_name"}
          aria-describedby="account-profile-error"
          className={field}
        />
      </label>
      <label className={label}>
        {t("email")}
        <input
          name="email"
          type="email"
          dir="ltr"
          autoComplete="email"
          defaultValue={email}
          aria-invalid={state === "invalid_email" || state === "email_taken"}
          aria-describedby="account-profile-error"
          className={field}
        />
      </label>
      {state && (
        <p id="account-profile-error" role={state === "ok" ? "status" : "alert"} className={`text-small ${state === "ok" ? "text-up" : "text-down"}`}>
          {t(`profile.${state}`)}
        </p>
      )}
      <button disabled={pending} className={button}>
        {t("save")}
      </button>
    </form>
  );
}

/** For an account that signed up with Google (or a phone) and has no current password: a link by email to set one. */
function PasswordLink() {
  const t = useTranslations("account");
  const [sent, action, pending] = useActionState(async () => sendPasswordLink(), null);
  return (
    <form action={action} className="grid gap-2 border-t border-hairline pt-4">
      <p className="text-small text-ink-muted">{t("setPasswordHint")}</p>
      <button disabled={pending || sent === "ok"} className={button}>
        {t("setPasswordSend")}
      </button>
      {sent === "ok" && (
        <p role="status" className="text-small text-up">
          {t("setPasswordSent")}
        </p>
      )}
    </form>
  );
}

export function PasswordForm({ canCode = false, canEmail = false }: { canCode?: boolean; canEmail?: boolean }) {
  const t = useTranslations("account");
  const [state, action, pending] = useActionState(changeOwnPassword, null);
  return (
    <div className="grid gap-4">
    <form action={action} className="grid gap-3">
      <label className={label}>
        {t("currentPassword")}
        <PasswordField
          name="current"
          autoComplete="current-password"
          required={!canCode}
          aria-invalid={state === "wrong"}
          aria-describedby="account-password-error"
          className={field}
        />
      </label>
      <CodeField canCode={canCode} />
      <label className={label}>
        {t("newPassword")}
        <PasswordField
          name="next"
          autoComplete="new-password"
          required
          minLength={8}
          aria-invalid={state === "short"}
          aria-describedby="account-password-error"
          className={field}
        />
      </label>
      {state && (
        <p id="account-password-error" role={state === "ok" ? "status" : "alert"} className={`text-small ${state === "ok" ? "text-up" : "text-down"}`}>
          {t(`password.${state}`)}
        </p>
      )}
      <button disabled={pending} className={button}>
        {t("changePassword")}
      </button>
    </form>
    {canEmail && <PasswordLink />}
    </div>
  );
}

export function ParentCodeForm() {
  const t = useTranslations("account");
  const [code, action, pending] = useActionState(generateParentCode, null);
  return (
    <form action={action} className="grid gap-3">
      <p className="text-small text-ink-muted">{t("parentCodeHint")}</p>
      {code && (
        <div className="flex flex-wrap items-center gap-3">
          <p className="num font-display text-h1 font-semibold tracking-[0.3em]" dir="ltr">
            {code}
          </p>
          <CopyButton value={code} />
        </div>
      )}
      <button disabled={pending} className={button}>
        {code ? t("newCode") : t("generateCode")}
      </button>
    </form>
  );
}

export function DeleteAccountForm({ canCode = false }: { canCode?: boolean }) {
  const t = useTranslations("account");
  const [state, action, pending] = useActionState(deleteAccount, null);
  return (
    <form id="delete-account" action={action} className="grid gap-3">
      <p className="text-small text-ink-muted">{t("dangerHint")}</p>
      <label className={label}>
        {t("passwordTitle")}
        <PasswordField name="password" autoComplete="current-password" required={!canCode} className={field} />
      </label>
      <CodeField canCode={canCode} />
      <label className="flex min-h-11 items-center gap-3 text-small">
        <input type="checkbox" name="confirm" required className="size-5 shrink-0" />
        <span>{t("dangerConfirm")}</span>
      </label>
      {state && state !== "ok" && (
        <p role="alert" className="text-small text-down">
          {t(`danger.${state}`)}
        </p>
      )}
      <button
        disabled={pending}
        className="inline-flex min-h-(--control-h) w-fit items-center rounded-full border border-down px-4 py-2 font-display text-small font-semibold text-down"
      >
        {t("dangerDelete")}
      </button>
    </form>
  );
}

/** A teacher's way out: a request an admin carries out, since courses and payouts must be settled first. */
export function RequestDeletionForm() {
  const t = useTranslations("account");
  const [state, action, pending] = useActionState(requestAccountDeletion, null);
  return (
    <form id="delete-account" action={action} className="grid gap-3">
      <p className="text-small text-ink-muted">{t("deletionRequestHint")}</p>
      {state && (
        <p role={state === "ok" ? "status" : "alert"} className={`text-small ${state === "ok" ? "text-up" : "text-down"}`}>
          {t(`deletionRequest.${state}`)}
        </p>
      )}
      {state !== "ok" && (
        <button
          disabled={pending}
          className="inline-flex min-h-(--control-h) w-fit items-center rounded-full border border-down px-4 py-2 font-display text-small font-semibold text-down"
        >
          {t("deletionRequestButton")}
        </button>
      )}
    </form>
  );
}
