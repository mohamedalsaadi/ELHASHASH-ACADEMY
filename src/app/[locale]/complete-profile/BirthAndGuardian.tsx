"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { field } from "@/components/ui/form";
import { PhoneField } from "@/components/ui/PhoneField";
import { Req } from "@/components/ui/Req";
import { CountryGrade, type GradeGroup } from "@/components/CountryGrade";
import { isChild, needsGuardian, parseBirthDate } from "@/lib/age";

/**
 * The birth date, and the guardian's details only under the country's guardian age (same rule as the sign-up form).
 * The country is the student's grade's: `countryCode` when it is already known, otherwise the picker passed in `groups`.
 */
export function BirthAndGuardian({ groups, countryCode, gradeInvalid }: { groups?: GradeGroup[]; countryCode?: string | null; gradeInvalid?: boolean }) {
  const t = useTranslations("signup");
  const [dob, setDob] = useState("");
  const [country, setCountry] = useState(countryCode ?? "");
  const born = parseBirthDate(dob);
  const child = isChild(born);
  const minor = needsGuardian(born, country);
  return (
    <>
      {groups && <CountryGrade groups={groups} invalid={gradeInvalid} onCountry={setCountry} />}
      <label className="grid gap-2 text-label text-ink-muted">
        <Req>{t("dateOfBirth")}</Req>
        <input type="date" name="dateOfBirth" required max={new Date().toISOString().slice(0, 10)} value={dob} onChange={(e) => setDob(e.target.value)} dir="ltr" className={field} />
        <span className="text-label">{t("dateOfBirthHint")}</span>
      </label>
      {child && (
        <p role="status" className="rounded-md border border-hairline bg-raised p-3 text-small">
          {t("childNote")}
        </p>
      )}
      {minor && (
        <>
          <label className="grid gap-2 text-label text-ink-muted">
            {t("guardianName")}
            <input name="guardianName" autoComplete="name" minLength={2} maxLength={80} dir="auto" className={field} />
            <span className="text-label">{t("guardianHint")}</span>
          </label>
          <div className="grid gap-2 text-label text-ink-muted">
            {t("guardianPhone")}
            <PhoneField name="guardianPhone" required={false} />
            <span className="text-label">{t("guardianPhoneHint")}</span>
          </div>
          <label className="grid gap-2 text-label text-ink-muted">
            {t("guardianEmail")}
            <input type="email" name="guardianEmail" autoComplete="email" dir="ltr" className={field} />
            <span className="text-label">{t("guardianEmailHint")}</span>
          </label>
          <label className="flex min-h-11 items-center gap-3 text-small">
            <input type="checkbox" name="guardianConsent" className="size-5 shrink-0" />
            <span>{t("guardianConsent")}</span>
          </label>
        </>
      )}
    </>
  );
}
