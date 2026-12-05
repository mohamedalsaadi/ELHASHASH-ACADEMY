import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { logError } from "@/lib/log-error";
import { handleRevenueCatEvent, type RcEvent } from "@/lib/revenuecat";

/** RevenueCat sends the Authorization header value set in its dashboard; REVENUECAT_WEBHOOK_AUTH holds the same value. */
function authorized(header: string | null): boolean {
  const secret = process.env.REVENUECAT_WEBHOOK_AUTH;
  if (!secret || !header) return false;
  const a = Buffer.from(header);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * In-app purchases and refunds from the store apps, through RevenueCat. A 2xx tells RevenueCat the event is handled;
 * anything else makes it retry, which every handler below tolerates.
 */
export async function POST(req: Request) {
  if (!process.env.REVENUECAT_WEBHOOK_AUTH) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  if (!authorized(req.headers.get("authorization"))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => null)) as { event?: RcEvent } | null;
  const event = body?.event;
  if (!event?.id || !event.type || !event.app_user_id) return NextResponse.json({ error: "invalid_event" }, { status: 400 });
  try {
    const result = await handleRevenueCatEvent(event);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    await logError("payment.revenuecat", e, { message: "RevenueCat event failed", userId: event.app_user_id, meta: { eventId: event.id, type: event.type } });
    return NextResponse.json({ error: "failed" }, { status: 500 });
  }
}
