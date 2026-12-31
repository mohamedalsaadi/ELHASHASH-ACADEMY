"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { field, label } from "@/components/ui/form";
import { PasswordField } from "@/components/ui/PasswordField";
import { PhoneField } from "@/components/ui/PhoneField";
import { Segmented } from "@/components/ui/Segmented";
import { Turnstile } from "@/components/Turnstile";
import { Link } from "@/i18n/navigation";
import { signUp } from "./actions";

function Submit() {
  const t = useTranslations("signup");
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="btn btn-primary">
      {pending ? t("submitting") : t("submit")}
    </button>
  );
}

/** Step one: a phone or an email, and a password. The account exists after this; /complete-profile asks for the rest. */
export function SignUpForm({ locale, next, parent }: { locale: string; next: string; parent?: boolean }) {
  const t = useTranslations("signup");
  const [state, action] = useActionState(signUp, null);
  const v = state?.values;
  const [by, setBy] = useState<"phone" | "email">(v?.by ?? "phone");
  const describedBy = state?.error ? "signup-error" : undefined;
  return (
    // React resets the form after each submit; the key remounts it with what the student typed.
    <form key={JSON.stringify(state)} action={action} className="grid gap-4">
      <Turnstile />
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      {parent && <input type="hidden" name="type" value="PARENT" />}
      <Segmented
        name="by"
        legend={t("by")}
        hideLegend
        value={by}
        onChange={setBy}
        options={[
          { value: "phone", label: t("byPhone") },
          { value: "email", label: t("byEmail") },
        ]}
      />
      {by === "phone" ? (
        <div className={label}>
          {t("phone")}
          <PhoneField defaultValue={v?.phone} invalid={state?.error === "invalid_phone"} describedBy={describedBy} />
        </div>
      ) : (
        <label className={label}>
          {t("email")}
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            dir="ltr"
            defaultValue={v?.email}
            aria-invalid={state?.error === "invalid_email"}
            aria-describedby={describedBy}
            className={field}
          />
        </label>
      )}
      <label className={label}>
        {t("password")}
        <PasswordField
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          aria-invalid={state?.error === "password_too_short"}
          aria-describedby={describedBy}
          className={field}
        />
        <span className="text-label">{t("passwordHint")}</span>
      </label>
      {state?.error && (
        <p id="signup-error" role="alert" className="text-small text-down">
          {t(`errors.${state.error}`)}
        </p>
      )}
      <Submit />
      <p className="text-center text-label text-ink-muted">
        {t.rich("termsLine", {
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
      </p>
    </form>
  );
}
