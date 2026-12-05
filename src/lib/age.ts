/** Whole years on a UTC date, so a birthday today counts as the new age. */
export function ageOn(dateOfBirth: Date, now = new Date()): number {
  let age = now.getUTCFullYear() - dateOfBirth.getUTCFullYear();
  const month = now.getUTCMonth() - dateOfBirth.getUTCMonth();
  if (month < 0 || (month === 0 && now.getUTCDate() < dateOfBirth.getUTCDate())) age -= 1;
  return age;
}

/**
 * Under 13 there is no student account at all: a child studies on a parent's account, and Dhirwa keeps no data about the
 * child, so the UAE rule on under-13 data (Decree-Law 26/2025: verifiable parental consent) never applies.
 * Owner decision 2026-12-05.
 */
export const CHILD_AGE = 13;

/**
 * A student aged 13 or more but under their country's age needs a guardian's verified approval before buying, live
 * classes and AI. The country is the one of the student's grade. Sources (secondary, to be confirmed by a lawyer):
 * AE: Decree-Law 26/2025 asks for consent only under 13. EG: Law 151/2020 executive regulations, written guardian
 * consent under 15. SA: PDPL, a minor (under 18) needs a guardian's consent. OM, KW, QA, BH: not checked, so under 18.
 * A country not in the list also uses 18, the strictest rule.
 */
export const GUARDIAN_AGE: Readonly<Record<string, number>> = { AE: 13, EG: 15, SA: 18, OM: 18, KW: 18, QA: 18, BH: 18 };

export function guardianAge(countryCode: string | null | undefined): number {
  return GUARDIAN_AGE[countryCode ?? ""] ?? 18;
}

/** Under 13: may not have a student account. Null (a legacy account with no birth date) is not a child. */
export function isChild(dateOfBirth: Date | null | undefined, now = new Date()): boolean {
  return Boolean(dateOfBirth && ageOn(dateOfBirth, now) < CHILD_AGE);
}

/** 13 or over but under the country's guardian age. Null is treated as an adult here; the birth date is asked at checkout. */
export function needsGuardian(dateOfBirth: Date | null | undefined, countryCode: string | null | undefined, now = new Date()): boolean {
  if (!dateOfBirth) return false;
  const age = ageOn(dateOfBirth, now);
  return age >= CHILD_AGE && age < guardianAge(countryCode);
}

/** What a new (or completing) student must hear about their age: refused under 13, or a guardian the country asks for. */
export function studentAgeError(
  dateOfBirth: Date | null | undefined,
  countryCode: string | null | undefined,
  g: { guardianConsent?: boolean; guardianName?: string | null; guardianPhone?: string | null },
  now = new Date(),
): "child_age" | "guardian_required" | null {
  if (isChild(dateOfBirth, now)) return "child_age";
  if (needsGuardian(dateOfBirth, countryCode, now) && (!g.guardianConsent || !g.guardianName || !g.guardianPhone)) return "guardian_required";
  return null;
}

/** "YYYY-MM-DD" from a date input. Rejects impossible dates and a future birthday. */
export function parseBirthDate(value: string | null | undefined, now = new Date()): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date > now) return null;
  // Reject 2026-02-31, which Date would roll into March.
  if (date.toISOString().slice(0, 10) !== value) return null;
  return date;
}
