import { createSign } from "node:crypto";
import { after } from "next/server";
import { db } from "./db";
import { logError } from "./log-error";

/** The fields of a stored notice that a phone shows. */
export type PushNotice = {
  userId: string;
  titleAr: string;
  titleEn: string;
  bodyAr?: string | null;
  bodyEn?: string | null;
  href?: string | null;
};

type ServiceAccount = { project_id: string; client_email: string; private_key: string };

/** `FIREBASE_SERVICE_ACCOUNT` holds the service-account JSON from the Firebase console; unset means push is off. */
function serviceAccount(): ServiceAccount | null {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const a = JSON.parse(raw) as Partial<ServiceAccount>;
    return a.project_id && a.client_email && a.private_key ? (a as ServiceAccount) : null;
  } catch {
    return null;
  }
}

let cached: { token: string; until: number } | null = null;

/** A one-hour Google OAuth token for FCM, from a JWT signed with the service-account key (RFC 7523). */
async function accessToken(a: ServiceAccount): Promise<string> {
  if (cached && cached.until > Date.now() + 60_000) return cached.token;
  const now = Math.floor(Date.now() / 1000);
  const part = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const unsigned = `${part({ alg: "RS256", typ: "JWT" })}.${part({
    iss: a.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = createSign("RSA-SHA256").update(unsigned).sign(a.private_key, "base64url");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
  });
  if (!res.ok) throw new Error(`google token ${res.status}`);
  const j = (await res.json()) as { access_token: string; expires_in: number };
  cached = { token: j.access_token, until: Date.now() + j.expires_in * 1000 };
  return cached.token;
}

/**
 * Sends each notice to every app install of its user, in the user's language. Tokens FCM no longer knows are deleted.
 * Does nothing without `FIREBASE_SERVICE_ACCOUNT` or when nobody has the app.
 */
export async function sendPush(notices: PushNotice[]): Promise<void> {
  const account = serviceAccount();
  if (!account || notices.length === 0) return;
  const devices = await db.pushDevice.findMany({
    where: { userId: { in: [...new Set(notices.map((n) => n.userId))] } },
    select: { token: true, userId: true, user: { select: { locale: true } } },
  });
  if (devices.length === 0) return;

  const bearer = await accessToken(account);
  const url = `https://fcm.googleapis.com/v1/projects/${account.project_id}/messages:send`;
  const sends = notices.flatMap((n) =>
    devices
      .filter((d) => d.userId === n.userId)
      .map((d) => {
        const ar = d.user.locale === "ar";
        const body = (ar ? n.bodyAr : n.bodyEn) ?? undefined;
        const message = {
          token: d.token,
          notification: { title: ar ? n.titleAr : n.titleEn, ...(body ? { body } : {}) },
          ...(n.href ? { data: { href: n.href } } : {}),
          apns: { payload: { aps: { sound: "default" } } },
        };
        return { token: d.token, init: { method: "POST", headers: { authorization: `Bearer ${bearer}`, "content-type": "application/json" }, body: JSON.stringify({ message }) } };
      }),
  );

  const gone: string[] = [];
  // ponytail: one HTTP call per device in batches of 50; switch to FCM topics if a single notice fans out to tens of thousands.
  for (let i = 0; i < sends.length; i += 50) {
    await Promise.all(
      sends.slice(i, i + 50).map(async (s) => {
        const res = await fetch(url, s.init);
        if (res.status === 404) gone.push(s.token); // UNREGISTERED: the app was removed or the token was replaced.
      }),
    );
  }
  if (gone.length) await db.pushDevice.deleteMany({ where: { token: { in: gone } } });
}

/** Sends after the response, so a slow or failing push never holds up or breaks the action that made the notice. */
export function pushLater(notices: PushNotice[]): void {
  if (!process.env.FIREBASE_SERVICE_ACCOUNT || notices.length === 0) return;
  const run = () => sendPush(notices).catch((e) => logError("push.send", e, { level: "WARN", sample: 300_000 }));
  try {
    after(run);
  } catch {
    void run(); // Outside a request (a script): no `after`, send now.
  }
}
