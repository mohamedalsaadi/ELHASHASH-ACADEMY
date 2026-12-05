import { needsGuardian } from "@/lib/age";
import { countryOfGrade } from "@/lib/guardian";
import { resolveBeneficiary } from "@/lib/checkout-beneficiary";
import { db } from "@/lib/db";
import { CONSENT_VERSION } from "@/lib/live-rules";
import { profileIncomplete } from "@/lib/profile";
import { findUserByPhone } from "@/lib/user-phone";

export type BuyerInput = { forStudentId?: string | null; forStudentPhone?: string | null; guardianAttestation?: boolean | null };

export type BuyerCheck =
  | { ok: true; beneficiaryId: string | null; beneficiaryDeclaredAt: Date | null }
  | { ok: false; error: string; status: number };

/**
 * Who a purchase is for, and whether this buyer may pay for it now. Shared by the website checkout and in-app purchase.
 * A parent learns nothing themselves: they buy for one student, a linked child (the usual path) or a registered student
 * found by phone (the gift path, where paying grants access but never visibility). A minor pays only after a guardian
 * verifies; a parent buying for a linked child is that guardian acting, so it is recorded as the verification.
 */
export async function checkBuyer(user: { id: string; role: string }, input: BuyerInput): Promise<BuyerCheck> {
  const { forStudentId, forStudentPhone, guardianAttestation } = input;
  let linkedStudentIds: string[] = [];
  let studentIdByPhone: string | null = null;
  if (user.role === "PARENT") {
    if (forStudentId) {
      const link = await db.parentLink.findUnique({
        where: { parentId_studentId: { parentId: user.id, studentId: forStudentId } },
        select: { studentId: true },
      });
      linkedStudentIds = link ? [link.studentId] : [];
    } else if (forStudentPhone) {
      const student = await findUserByPhone(forStudentPhone);
      studentIdByPhone = student?.role === "STUDENT" ? student.id : null;
    }
  }
  const beneficiary = resolveBeneficiary({
    role: user.role,
    buyerId: user.id,
    forStudentId: forStudentId ?? undefined,
    forStudentPhone: forStudentPhone ?? undefined,
    guardianAttestation: guardianAttestation ?? undefined,
    linkedStudentIds,
    studentIdByPhone,
  });
  if (!beneficiary.ok) return { ok: false, error: beneficiary.error, status: 400 };
  const { beneficiaryId, declaredAt: beneficiaryDeclaredAt } = beneficiary;

  if (user.role === "STUDENT") {
    const student = await db.user.findUnique({
      where: { id: user.id },
      select: { role: true, phone: true, gradeId: true, dateOfBirth: true, guardianConsent: { select: { verifiedAt: true } } },
    });
    // No birth date yet reads as an adult, so an unfinished profile must not reach the guardian check below.
    if (student && profileIncomplete(student)) return { ok: false, error: "profile_incomplete", status: 403 };
    if (needsGuardian(student?.dateOfBirth, await countryOfGrade(student?.gradeId)) && !student?.guardianConsent?.verifiedAt) {
      return { ok: false, error: "guardian_required", status: 400 };
    }
  }
  // Only a ParentLink (declaredAt null) proves the guardian; a phone gift is just a typed number.
  if (user.role === "PARENT" && beneficiaryId && beneficiaryDeclaredAt === null) {
    const parent = await db.user.findUnique({ where: { id: user.id }, select: { name: true } });
    await db.guardianConsent.upsert({
      where: { studentId: beneficiaryId },
      create: {
        studentId: beneficiaryId,
        parentId: user.id,
        guardianName: parent?.name ?? "Guardian",
        source: "PARENT",
        rulesVersion: CONSENT_VERSION,
        verifiedAt: new Date(),
      },
      update: {},
    });
    await db.guardianConsent.updateMany({ where: { studentId: beneficiaryId, verifiedAt: null }, data: { verifiedAt: new Date() } });
  }
  return { ok: true, beneficiaryId, beneficiaryDeclaredAt };
}
