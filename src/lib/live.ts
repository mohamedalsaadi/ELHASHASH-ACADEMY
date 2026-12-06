import { isChild, needsGuardian } from "@/lib/age";
import { countryOfGrade } from "@/lib/guardian";
import { db } from "@/lib/db";

/**
 * Live streaming is off unless an admin approved that teacher. Everything that offers live —
 * course pages, checkout, the join page, teacher tools — routes its decision through here, so
 * turning one teacher on does not leave a surface behind that still advertises live.
 */
export async function liveApprovedFor(instructorId: string): Promise<boolean> {
  const teacher = await db.user.findUnique({ where: { id: instructorId }, select: { liveApproved: true } });
  return teacher?.liveApproved ?? false;
}

/**
 * The same decision for a course, read through the relation so a page can include it in one query
 * instead of asking per course.
 */
export function liveApprovedOn(course: { instructor?: { liveApproved: boolean } | null } | null | undefined): boolean {
  return course?.instructor?.liveApproved ?? false;
}

/** The instructor half of every "may this teacher run live" filter, so a caller can merge it into
 *  its own `course` condition instead of overwriting it. */
export const liveInstructor = { instructor: { liveApproved: true } } as const;

/**
 * One Prisma filter for every listing surface that offers live, so a fifth surface cannot invent
 * its own spelling of "this teacher may run live".
 */
export const liveOffered = { cancelledAt: null, course: liveInstructor } as const;

/** Admins always may publish; a teacher only once an admin turned live on for them. */
export async function canPublishLive(me: { id: string; role: string }): Promise<boolean> {
  return me.role === "ADMIN" || (await liveApprovedFor(me.id));
}

/**
 * Whether this account may join a live class or use AI (the assistant, AI grading). AI needs the account's own opt-in. A student under their country's
 * guardian age needs a verified guardian; an adult needs nothing. A parent's account may be used by a young child, so
 * it joins the live classes it bought but never uses AI. A legacy under-13 account (no longer allowed) gets neither.
 */
export async function hasGuardianConsent(userId: string, purpose: "live" | "ai"): Promise<boolean> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: { role: true, dateOfBirth: true, gradeId: true, aiConsentAt: true, guardianConsent: { select: { verifiedAt: true } } },
  });
  if (!user) return false;
  if (user.role === "PARENT") return purpose === "live";
  if (isChild(user.dateOfBirth)) return false;
  // AI also needs the student's own opt-in that names Google Gemini (App Store rule 5.1.2(i)); a guardian is on top of it.
  if (purpose === "ai" && !user.aiConsentAt) return false;
  // No birth date is a legacy account. The old rule treated every student as a minor, so keep that
  // for live and AI; the migration marks the consent rows that already existed as verified.
  const minor = user.dateOfBirth === null ? true : needsGuardian(user.dateOfBirth, await countryOfGrade(user.gradeId));
  if (!minor) return true;
  return Boolean(user.guardianConsent?.verifiedAt);
}
