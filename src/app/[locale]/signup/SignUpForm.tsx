"use client";

import { useTranslations } from "next-intl";
import { field, label } from "@/components/ui/form";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { CountryGrade, type GradeGroup } from "@/components/CountryGrade";
import { PasswordField } from "@/components/ui/PasswordField";
import { PhoneField } from "@/components/ui/PhoneField";
import { Req } from "@/components/ui/Req";
import { Turnstile } from "@/components/Turnstile";
import { Link } from "@/i18n/navigation";
import { isChild, needsGuardian, parseBirthDate } from "@/lib/age";
import { signUp } from "./actions";


function Submit({ disabled }: { disabled?: boolean }) {
  const t = useTranslations("signup");
  const { pending } = useFormStatus();
  return (
    <button
      disabled={pending || disabled}
      className="btn btn-primary"
    >
      {pending ? t("submitting") : t("submit")}
    </button>
  );
}

export function SignUpForm({ groups, locale, next, parent }: { groups: GradeGroup[]; locale: string; next: string; parent?: boolean }) {
  const t = useTranslations("signup");
  const tc = useTranslations("common");
  const [state, action] = useActionState(signUp, null);
  const v = state?.values;
  const [type, setType] = useState<"STUDENT" | "PARENT">((v ? v.type === "PARENT" : parent) ? "PARENT" : "STUDENT");
  // Under 13 there is no student account; a guardian is asked for only under the chosen country's guardian age.
  const [dob, setDob] = useState(v?.dateOfBirth ?? "");
  const [country, setCountry] = useState(groups.find((g) => g.grades.some((x) => x.id === v?.gradeId))?.code ?? "");
  const born = parseBirthDate(dob);
  const child = isChild(born);
  const minor = needsGuardian(born, country);
  const hasGrades = groups.some((group) => group.grades.length > 0);
  return (
    // React resets the form after each submit; the key remounts it with what the student typed.
    <form key={JSON.stringify(state)} action={action} className="grid gap-4">
      <Turnstile />
      <p className="text-label text-ink-muted">{tc("requiredNote")}</p>
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      <label className={label}>
        {t("type")}
        <select name="type" value={type} onChange={(e) => setType(e.target.value as "STUDENT" | "PARENT")} className={field}>
          <option value="STUDENT">{t("typeStudent")}</option>
          <option value="PARENT">{t("typeParent")}</option>
        </select>
      </label>
      <label className={label}>
        <Req>{t("name")}</Req>
        <input
          name="name"
          autoComplete="name"
          required
          minLength={2}
          maxLength={80}
          defaultValue={v?.name}
          dir="auto"
          aria-invalid={state?.error === "invalid_name"}
          aria-describedby="signup-error"
          className={field}
        />
      </label>
      <div className={label}>
        <Req>{t("phone")}</Req>
        <PhoneField defaultValue={v?.phone} invalid={state?.error === "invalid_phone"} describedBy="signup-error" />
        <span className="text-label">{t("phoneHint")}</span>
      </div>
      <label className={label}>
        {t("email")}
        <input
          name="email"
          type="email"
          autoComplete="email"
          dir="ltr"
          defaultValue={v?.email}
          aria-invalid={state?.error === "invalid_email"}
          aria-describedby="signup-error"
          className={field}
        />
        <span className="text-label">{t("emailHint")}</span>
      </label>
      {type === "STUDENT" ? (
        <>
          <CountryGrade groups={groups} defaultGradeId={v?.gradeId} invalid={state?.error === "invalid_grade"} describedBy="signup-error" onCountry={setCountry} />
          {!hasGrades && <span className="text-label text-down">{t("noGrades")}</span>}
        </>
      ) : (
        <p className="text-small text-ink-muted">{t("parentHint")}</p>
      )}
      {type === "STUDENT" && (
        <>
          <label className={label}>
            <Req>{t("dateOfBirth")}</Req>
            <input
              type="date"
              name="dateOfBirth"
              required
              max={new Date().toISOString().slice(0, 10)}
              value={dob}
              onChange={(e) => setDob(e.target.value)}
              dir="ltr"
              aria-invalid={state?.error === "invalid_birthdate" || state?.error === "child_age"}
              aria-describedby="signup-error"
              className={field}
            />
            <span className="text-label">{t("dateOfBirthHint")}</span>
          </label>
          {child && (
            <div role="status" className="grid gap-2 rounded-md border border-hairline bg-raised p-3 text-small">
              <p>{t("childNote")}</p>
              <button type="button" onClick={() => setType("PARENT")} className="btn btn-outline w-fit text-small">
                {t("childSwitch")}
              </button>
            </div>
          )}
          {minor && (
            <>
          <label className={label}>
            {t("guardianName")}
            <input
              name="guardianName"
              autoComplete="name"
              minLength={2}
              maxLength={80}
              defaultValue={v?.guardianName}
              dir="auto"
              aria-invalid={state?.error === "guardian_required"}
              aria-describedby="signup-error"
              className={field}
            />
            <span className="text-label">{t("guardianHint")}</span>
          </label>
          <div className={label}>
            {t("guardianPhone")}
            <PhoneField name="guardianPhone" defaultValue={v?.guardianPhone} />
            <span className="text-label">{t("guardianPhoneHint")}</span>
          </div>
          <label className={label}>
            {t("guardianEmail")}
            <input
              type="email"
              name="guardianEmail"
              autoComplete="email"
              defaultValue={v?.guardianEmail}
              dir="ltr"
              aria-invalid={state?.error === "guardian_required"}
              aria-describedby="signup-error"
              className={field}
            />
            <span className="text-label">{t("guardianEmailHint")}</span>
          </label>
          <label className="flex min-h-11 items-center gap-3 text-small">
            <input
              type="checkbox"
              name="guardianConsent"
              defaultChecked={v?.guardianConsent ?? false}
              className="size-5 shrink-0"
              aria-invalid={state?.error === "guardian_required"}
              aria-describedby="signup-error"
            />
            <span>{t("guardianConsent")}</span>
          </label>
            </>
          )}
        </>
      )}
      <label className={label}>
        <Req>{t("password")}</Req>
        <PasswordField
          name="password"
          autoComplete="new-password"
          required
          minLength={8}
          aria-invalid={state?.error === "password_too_short"}
          aria-describedby="signup-error"
          className={field}
        />
        <span className="text-label">{t("passwordHint")}</span>
      </label>
      {state?.error && (
        <p id="signup-error" role="alert" className="text-small text-down">
          {t(`errors.${state.error}`)}
        </p>
      )}
      <label className="flex min-h-11 items-center gap-3 text-small">
        <input
          type="checkbox"
          name="acceptTerms"
          required
          defaultChecked={v?.acceptTerms ?? false}
          className="size-5 shrink-0"
          aria-invalid={state?.error === "terms_required"}
          aria-describedby="signup-error"
        />
        <span>
          <span aria-hidden="true" className="text-down">* </span>
          {t.rich("acceptTerms", {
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
        </span>
      </label>
      <Submit disabled={type === "STUDENT" && !hasGrades} />
    </form>
  );
}
