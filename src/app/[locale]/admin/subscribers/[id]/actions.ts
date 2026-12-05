"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isChild } from "@/lib/age";
import { db } from "@/lib/db";
import { eraseAccount } from "@/lib/erasure";
import { redirectLocal } from "@/lib/redirect-locale";
import { logEvent as siteLog } from "@/lib/site-log";
import { requireAdmin } from "@/lib/staff";
import { findUserByPhone } from "@/lib/user-phone";

export type MoveResult = { error?: "not_child" | "no_parent" };

/**
 * An account opened by a child under 13 before the rule changed (2026-12-05: no child accounts). After the admin has
 * spoken with the family, the child's courses move to the parent's account and the child's account is erased, so
 * Dhirwa keeps no data about the child. The parent must already have a parent account.
 */
export async function moveChildToParent(_: MoveResult | null, form: FormData): Promise<MoveResult> {
  const me = await requireAdmin();
  const d = z.object({ userId: z.string(), parentPhone: z.string().trim().min(5) }).parse(Object.fromEntries(form));
  const child = await db.user.findUnique({ where: { id: d.userId }, select: { role: true, dateOfBirth: true, deletedAt: true } });
  if (!child || child.deletedAt || child.role !== "STUDENT" || !isChild(child.dateOfBirth)) return { error: "not_child" };
  const parent = await findUserByPhone(d.parentPhone);
  if (!parent || parent.deletedAt || parent.role !== "PARENT") return { error: "no_parent" };

  // Courses first, so erasing the child (which deletes its access rows) cannot take them with it.
  const { count } = await db.entitlement.updateMany({ where: { userId: d.userId }, data: { userId: parent.id } });
  await eraseAccount(d.userId);
  await siteLog({ source: "admin.child_moved", message: "Under-13 account moved to a parent account and erased", userId: me.id, meta: { parent: parent.id, courses: count } });
  revalidatePath("/[locale]/admin/subscribers", "page");
  return redirectLocal(`/admin/subscribers/${parent.id}`);
}
