import { cronRoute } from "@/lib/cron-log";
import { NextResponse } from "next/server";
import { purgeOldAnalytics } from "@/lib/analytics";
import { db } from "@/lib/db";
import { KEEP_DAYS } from "@/lib/site-log";
import { issueMissingCreditNotes } from "@/lib/documents";
import { reconcilePayments } from "@/lib/reconcile";
import { purgeClosedTickets } from "@/lib/support";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * The retention job the privacy policy promises: behavioural events after 180 days, support
 * tickets 90 days after they close, and the site log after 30 days (the log trims itself on write, which an idle site never does).
 * It also finishes what a lost message or a failure left open: paid orders that were never settled, and missing credit notes.
 * Vercel runs it daily; it is idempotent, so a retry is safe.
 */
async function run() {
  const [analytics, tickets, siteLog] = await Promise.all([
    purgeOldAnalytics(),
    purgeClosedTickets(),
    db.siteLog.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - KEEP_DAYS * 86_400_000) } } }).then((r) => r.count),
  ]);
  const payments = await reconcilePayments();
  const creditNotes = await issueMissingCreditNotes();
  return NextResponse.json({ ok: true, analytics, tickets, siteLog, payments, creditNotes });
}

export const GET = cronRoute("retention", run);
