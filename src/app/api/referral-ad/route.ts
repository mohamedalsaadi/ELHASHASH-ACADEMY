import { auth } from "@/auth";
import { appUrl } from "@/lib/mail";
import { adRoles, getReferralAd } from "@/lib/referral-ad";
import { getOrCreateReferralCode } from "@/lib/referral";

const headers = { "Cache-Control": "no-store" };

/**
 * What the invite-a-friend popup needs: a signed-in student's or parent's own link. `{ enabled: false }` when the admin
 * switch is off, the reward is zero, or the reader is a visitor, a teacher or an admin.
 */
export async function GET(request: Request) {
  const { enabled, percent } = await getReferralAd();
  if (!enabled) return Response.json({ enabled: false }, { headers });
  const session = await auth();
  const role = session?.user?.role;
  if (!session?.user || !adRoles(role)) return Response.json({ enabled: false }, { headers });

  const locale = new URL(request.url).searchParams.get("locale") === "en" ? "en" : "ar";
  const { code } = await getOrCreateReferralCode(session.user.id);
  return Response.json({ enabled: true, percent, link: `${appUrl()}/${locale}/r/${code}` }, { headers });
}
