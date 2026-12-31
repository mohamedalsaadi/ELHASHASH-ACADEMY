import { gradeCoursesUrl } from "@/lib/catalog";

type ProfileUser = { role: string; phone: string | null; gradeId: string | null; dateOfBirth: Date | null };

/**
 * A first Google (or Microsoft) sign-in creates a STUDENT row with no grade, birth date or phone. What is still missing
 * decides what the profile page asks: grade and birth date right after sign-in, the phone only when the student is
 * about to pay. Other roles have nothing to finish.
 */
export function missingProfile(user: ProfileUser): { grade: boolean; dob: boolean; phone: boolean } {
  const student = user.role === "STUDENT";
  return { grade: student && !user.gradeId, dob: student && !user.dateOfBirth, phone: student && !user.phone };
}

/** The sign-in screen is still open: without a grade the student cannot be shown their courses. */
export function needsGrade(user: ProfileUser): boolean {
  return missingProfile(user).grade;
}

/**
 * Not ready to buy. A missing birth date reads as an adult and would skip the guardian check that every minor needs
 * before paying, and the phone is the student's sign-in and the receipt contact.
 */
export function profileIncomplete(user: ProfileUser): boolean {
  return Object.values(missingProfile(user)).some(Boolean);
}

type AskUser = ProfileUser & { name: string; email: string | null; profilePending: boolean };

/**
 * What the profile page asks this person, or null when there is nothing left. A new account (`profilePending`) gives
 * everything it lacks, and is offered an email if it has none. An older one is asked only for its grade and birth date, and
 * for its phone when it comes from checkout (`askPhone`).
 */
export function profileAsk(user: AskUser, askPhone: boolean) {
  const missing = missingProfile(user);
  const fresh = user.profilePending;
  const ask = {
    type: fresh,
    name: fresh && user.name.trim().length < 2,
    phone: missing.phone && (askPhone || fresh),
    email: fresh && !user.email,
    grade: missing.grade,
    dob: missing.dob,
    terms: fresh,
  };
  return Object.values(ask).some(Boolean) ? ask : null;
}

/** Where someone goes once the form is done: the page they were heading to, else a parent's page or a student's own grade. */
export async function homeAfterProfile(locale: string, user: { role: string; gradeId: string | null }, next: string): Promise<string> {
  if (user.role === "STUDENT") return next || gradeCoursesUrl(locale, user.gradeId);
  if (user.role === "PARENT") return next || `/${locale}/parent`;
  return `/${locale}/${user.role === "ADMIN" ? "admin" : "teacher"}`;
}

/** Where an unfinished student is sent, with the page they were heading to kept for afterwards. `phone` also asks for the number (checkout); `parent` opens the form on "parent". */
export function completeProfileUrl(locale: string, next?: string, phone = false, parent = false): string {
  const query = [next ? `next=${encodeURIComponent(next)}` : "", phone ? "phone=1" : "", parent ? "type=PARENT" : ""].filter(Boolean).join("&");
  return `/${locale}/complete-profile${query ? `?${query}` : ""}`;
}
