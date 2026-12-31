"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { CountryGrade, type GradeGroup } from "@/components/CountryGrade";
import { field, label } from "@/components/ui/form";
import { PhoneField } from "@/components/ui/PhoneField";
import { Req } from "@/components/ui/Req";
import { Segmented } from "@/components/ui/Segmented";
import { Link } from "@/i18n/navigation";
import { isChild, latestBirthDate, needsGuardian, parseBirthDate } from "@/lib/age";
import { completeProfile } from "./actions";

/** What this person is asked. `type` (student or parent), `name`, `email` and `terms` are for a new account only. */
export type ProfileAsk = { type: boolean; name: boolean; phone: boolean; email: boolean; grade: boolean; dob: boolean; terms: boolean };

function Submit() {
  const t = useTranslations("signup");
  const tc = useTranslations("common");
  const { pending } = useFormStatus();
  return (
    <button disabled={pending} className="btn btn-primary">
      {pending ? tc("saving") : t("completeSubmit")}
    </button>
  );
}

/** `whatsapp`: the guardian's approval link goes to their WhatsApp. While that is not set up it can only go by email, so the email is mandatory. */
export function ProfileForm({ groups, locale, next, ask, askPhone, countryCode, parent, whatsapp }: { groups: GradeGroup[]; locale: string; next: string; ask: ProfileAsk; askPhone: boolean; countryCode: string | null; parent?: boolean; whatsapp: boolean }) {
  const t = useTranslations("signup");
  const tc = useTranslations("common");
  const [state, action] = useActionState(completeProfile, null);
  const v = state?.values;
  const error = state?.error;
  const describedBy = error ? "profile-error" : undefined;

  const [type, setType] = useState<"STUDENT" | "PARENT">(ask.type && parent ? "PARENT" : "STUDENT");
  const [dob, setDob] = useState("");
  const [country, setCountry] = useState(countryCode ?? "");
  const student = type === "STUDENT";
  // Under 13 there is no student account; a guardian is asked for only under the chosen country's guardian age.
  const born = parseBirthDate(dob);
  const child = student && isChild(born);
  const minor = student && ask.dob && needsGuardian(born, country);

  return (
    // React resets the form after each submit; the key remounts it with what was typed.
    <form key={JSON.stringify(state)} action={action} className="grid gap-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      {askPhone && <input type="hidden" name="askPhone" value="1" />}
      {ask.type && (
        <Segmented
          name="type"
          legend={t("iAm")}
          value={type}
          onChange={setType}
          options={[
            { value: "STUDENT", label: t("typeStudent") },
            { value: "PARENT", label: t("typeParent") },
          ]}
        />
      )}
      {!student && <p className="text-small text-ink-muted">{t("parentHint")}</p>}
      <p className="text-label text-ink-muted">{tc("requiredNote")}</p>
      {ask.name && (
        <label className={label}>
          <Req>{t("name")}</Req>
          <input name="name" autoComplete="name" required minLength={2} maxLength={80} defaultValue={v?.name} dir="auto" aria-invalid={error === "invalid_name"} aria-describedby={describedBy} className={field} />
        </label>
      )}
      {ask.phone && (
        <div className={label}>
          <Req>{t("phone")}</Req>
          <PhoneField defaultValue={v?.phone} invalid={error === "invalid_phone" || error === "phone_taken"} describedBy={describedBy} />
          <span className="text-label">{t("phoneHint")}</span>
        </div>
      )}
      {student && ask.grade && <CountryGrade groups={groups} defaultGradeId={v?.gradeId} invalid={error === "invalid_grade"} describedBy={describedBy} onCountry={setCountry} />}
      {student && ask.dob && (
        <label className={label}>
          <Req>{t("dateOfBirth")}</Req>
          <input type="date" name="dateOfBirth" required max={latestBirthDate()} value={dob} onChange={(e) => setDob(e.target.value)} dir="ltr" aria-invalid={error === "invalid_birthdate" || error === "child_age"} aria-describedby={describedBy} className={field} />
        </label>
      )}
      {child && (
        <div role="status" className="grid gap-2 rounded-md border border-hairline bg-raised p-3 text-small">
          <p>{t("childNote")}</p>
          {ask.type && (
            <button type="button" onClick={() => setType("PARENT")} className="btn btn-outline w-fit text-small">
              {t("childSwitch")}
            </button>
          )}
        </div>
      )}
      {minor && (
        <>
          <label className={label}>
            <Req>{t("guardianName")}</Req>
            <input name="guardianName" autoComplete="name" required minLength={2} maxLength={80} defaultValue={v?.guardianName} dir="auto" className={field} />
            <span className="text-label">{t("guardianHint")}</span>
          </label>
          <div className={label}>
            <Req>{t(whatsapp ? "guardianPhone" : "guardianPhoneOnly")}</Req>
            <PhoneField name="guardianPhone" defaultValue={v?.guardianPhone} />
            {whatsapp && <span className="text-label">{t("guardianPhoneHint")}</span>}
          </div>
          <label className={label}>
            {whatsapp ? t("guardianEmail") : <Req>{t("guardianEmail")}</Req>}
            <input type="email" name="guardianEmail" autoComplete="off" required={!whatsapp} defaultValue={v?.guardianEmail} dir="ltr" className={field} />
            <span className="text-label">{t(whatsapp ? "guardianEmailHint" : "guardianEmailOnlyHint")}</span>
          </label>
          <label className="flex min-h-11 items-center gap-3 text-small">
            <input type="checkbox" name="guardianConsent" required defaultChecked={v?.guardianConsent ?? false} className="size-5 shrink-0" />
            <Req>{t("guardianConsent")}</Req>
          </label>
        </>
      )}
      {ask.email && (
        <label className={label}>
          {t("emailOptional")}
          <input name="email" type="email" autoComplete="email" defaultValue={v?.email} dir="ltr" aria-invalid={error === "invalid_email"} aria-describedby={describedBy} className={field} />
          <span className="text-label">{t("emailWhy")}</span>
        </label>
      )}
      {ask.terms && (
        <label className="flex min-h-11 items-start gap-3 text-small">
          <input type="checkbox" name="acceptTerms" required defaultChecked={v?.acceptTerms ?? false} aria-invalid={error === "terms_required"} aria-describedby={describedBy} className="mt-0.5 size-5 shrink-0" />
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
      )}
      {error && (
        <p id="profile-error" role="alert" className="text-small text-down">
          {t(`errors.${error}`)}
        </p>
      )}
      <Submit />
    </form>
  );
}
