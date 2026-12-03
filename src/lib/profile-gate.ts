import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { TERMS_VERSION } from "@/lib/legal";

type GateUser = { role: string; phone: string | null; gradeId: string | null; termsAcceptedAt: Date | null };

/**
 * The terms in force from this date allow promotional WhatsApp messages. A student or parent who accepted before it
 * (or never ticked, on legacy accounts) accepts again. TERMS_VERSION is a date, so no extra column is needed.
 */
export const TERMS_EFFECTIVE = new Date(`${TERMS_VERSION}T00:00:00+04:00`);

/** What a signed-in person still has to give before using the platform. Empty means they are done. */
export function missingProfile(u: GateUser): ("phone" | "grade" | "terms")[] {
  const missing: ("phone" | "grade" | "terms")[] = [];
  if (!u.phone) missing.push("phone");
  if (u.role === "STUDENT" && !u.gradeId) missing.push("grade");
  // Staff accept the terms through the teacher agreement, not here.
  if ((u.role === "STUDENT" || u.role === "PARENT") && (!u.termsAcceptedAt || u.termsAcceptedAt < TERMS_EFFECTIVE)) missing.push("terms");
  return missing;
}

/** Sends a signed-in person to the finish page until their phone, grade and terms are on file. */
export async function requireProfile(userId: string, locale: string) {
  const u = await db.user.findUnique({ where: { id: userId }, select: { role: true, phone: true, gradeId: true, termsAcceptedAt: true } });
  if (u && missingProfile(u).length > 0) redirect(`/${locale}/complete-profile`);
}
