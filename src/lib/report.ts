// Reports of user content (App Store 1.2) and teacher deletion requests: both become a support ticket an admin reads in /admin/support.
import { db } from "./db";
import { notifyAdmins } from "./notify";

/** Ticket topics opened by the site itself, never by the contact form. Labels in `office.support.topic`. */
export type SiteTopic = "report" | "deletion";

const MESSAGE_MAX = 2000;

/** The ticket body: one fact per line, the reported text last and cut to fit the column. */
export function ticketMessage(lines: string[], quoted?: string | null): string {
  const head = lines.join("\n");
  if (!quoted) return head.slice(0, MESSAGE_MAX);
  const room = MESSAGE_MAX - head.length - 2;
  return room > 0 ? `${head}\n\n${quoted.slice(0, room)}` : head.slice(0, MESSAGE_MAX);
}

/** Opens the ticket in the reporter's name and tells the admins on the bell. */
export async function openSiteTicket(userId: string, topic: SiteTopic, message: string) {
  const u = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true, phone: true } });
  const ticket = await db.supportTicket.create({
    // `email` is required on a ticket but optional on an account; an empty one means "answer by phone or not at all".
    data: { name: u.name.slice(0, 80), email: u.email ?? "", phone: u.phone?.slice(0, 30) ?? null, topic, message },
  });
  await notifyAdmins({
    kind: "SYSTEM",
    titleAr: topic === "report" ? `بلاغ عن محتوى: ${u.name}` : `طلب حذف حساب: ${u.name}`,
    titleEn: topic === "report" ? `Content reported: ${u.name}` : `Account deletion request: ${u.name}`,
    href: "/admin/support",
    dedupeKey: `ticket:${ticket.id}`,
    email: false,
  });
  return ticket;
}
