import { auth } from "@/auth";
import { db } from "@/lib/db";
import { z } from "zod";

const input = z.object({ token: z.string().min(20).max(4096), platform: z.enum(["ios", "android"]) });

/**
 * The store app sends its FCM token here once a signed-in person allows notifications (`NativePush`). A token moves to
 * whoever signed in on the phone last, so a shared family phone never gets the previous account's notices.
 */
export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "unauthorized" }, { status: 401 });
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid" }, { status: 400 });

  const { token } = parsed.data;
  const platform = parsed.data.platform === "ios" ? "IOS" : "ANDROID";
  await db.pushDevice.upsert({
    where: { token },
    create: { token, platform, userId: session.user.id },
    update: { platform, userId: session.user.id },
  });
  return Response.json({ ok: true });
}
