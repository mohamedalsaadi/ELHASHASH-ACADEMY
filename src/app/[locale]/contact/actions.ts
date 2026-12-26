"use server";

import { logError } from "@/lib/log-error";
import { after } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/client-ip";
import { emailLayout, sendMail } from "@/lib/mail";
import { notifyAdmins } from "@/lib/notify";
import { isLimited, recordAttempt } from "@/lib/rate-limit";
import { CONTACT_EMAIL } from "@/lib/site";
import { draftTicket, mayDraft } from "@/lib/support";
import { verifyTurnstile } from "@/lib/turnstile";

export async function sendSupportMessage(_: unknown, form: FormData): Promise<"ok" | "invalid" | "limited" | "unavailable"> {
  // A bot fills the hidden field; answer as if it worked so it does not retry.
  if (String(form.get("website") ?? "")) return "ok";

  const d = z
    .object({
      name: z.string().trim().min(2).max(80),
      email: z.email().trim().toLowerCase(),
      phone: z.string().trim().max(30).default(""),
      topic: z.enum(["general", "billing", "technical", "privacy"]),
      message: z.string().trim().min(20).max(2000),
    })
    .safeParse(Object.fromEntries(form));
  if (!d.success) return "invalid";

  const ip = clientIp(await headers());
  if (!(await verifyTurnstile(String(form.get("cf-turnstile-response") ?? ""), ip))) return "limited";
  const key = `support:${ip}`;
  if (await isLimited(key, 5, 3_600_000)) return "limited";
  await recordAttempt(key);

  // Kept so the owner answers from the back office with an AI draft; the email below is the fallback copy.
  const ticket = await db.supportTicket
    .create({ data: { name: d.data.name, email: d.data.email, phone: d.data.phone || null, topic: d.data.topic, message: d.data.message } })
    .catch(async (e) => {
      await logError("support.ticket", e, { message: "a support message could not be saved" });
      return null;
    });
  if (ticket) {
    after(async () => {
      // Privacy requests go to a human unread: a model must never see "delete my child's data".
      const flag = mayDraft(d.data.topic, d.data.message) ? await draftTicket(ticket.id) : null;
      const needsYou = !!flag && flag !== "none";
      await notifyAdmins({
        kind: "SYSTEM",
        titleAr: `${needsYou ? "رسالة دعم تحتاج قرارك" : "رسالة دعم جديدة"}: ${d.data.name}`,
        titleEn: `${needsYou ? "Support message that needs your decision" : "New support message"}: ${d.data.name}`,
        href: "/admin/support",
        dedupeKey: `ticket:${ticket.id}`,
        email: false,
      });
    });
  }

  const subject = `[Support: ${d.data.topic}] ${d.data.name}`;
  const lines = [
    `Name: ${d.data.name}`,
    `Email: ${d.data.email}`,
    ...(d.data.phone ? [`Phone: ${d.data.phone}`] : []),
    "",
    d.data.message,
  ];
  const sent = await sendMail({ to: CONTACT_EMAIL, subject, html: emailLayout(subject, lines, undefined, "en"), replyTo: d.data.email });
  return sent || ticket ? "ok" : "unavailable";
}
