import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  db: { pushDevice: { findMany: vi.fn(), deleteMany: vi.fn() } },
}));
vi.mock("./db", () => ({ db: h.db }));
vi.mock("./log-error", () => ({ logError: vi.fn() }));

import { sendPush } from "./push";

const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const account = JSON.stringify({
  project_id: "dhirwa-test",
  client_email: "push@dhirwa-test.iam.gserviceaccount.com",
  private_key: privateKey.export({ type: "pkcs8", format: "pem" }),
});

const notice = { userId: "u1", titleAr: "تم استلام دفعتك", titleEn: "Payment received", bodyAr: "عربي", bodyEn: "English", href: "/orders/o1" };

describe("sendPush", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("does nothing without Firebase credentials", async () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", "");
    await sendPush([notice]);
    expect(h.db.pushDevice.findMany).not.toHaveBeenCalled();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends in each phone's language and deletes tokens FCM no longer knows", async () => {
    vi.stubEnv("FIREBASE_SERVICE_ACCOUNT", account);
    h.db.pushDevice.findMany.mockResolvedValue([
      { token: "tok-ar", userId: "u1", user: { locale: "ar" } },
      { token: "tok-en", userId: "u1", user: { locale: "en" } },
      { token: "tok-other", userId: "u2", user: { locale: "ar" } },
    ]);
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url.startsWith("https://oauth2.googleapis.com")) return Response.json({ access_token: "at", expires_in: 3600 });
      const { message } = JSON.parse(init.body as string);
      return new Response("{}", { status: message.token === "tok-en" ? 404 : 200 });
    });

    await sendPush([notice]);

    const sent = fetchMock.mock.calls
      .filter(([url]) => String(url).includes("fcm.googleapis.com/v1/projects/dhirwa-test/messages:send"))
      .map(([, init]) => JSON.parse(init.body).message);
    expect(sent).toHaveLength(2); // u2 got nothing: the notice was for u1
    expect(sent.find((m) => m.token === "tok-ar")).toMatchObject({ notification: { title: "تم استلام دفعتك", body: "عربي" }, data: { href: "/orders/o1" } });
    expect(sent.find((m) => m.token === "tok-en")?.notification.title).toBe("Payment received");
    expect(h.db.pushDevice.deleteMany).toHaveBeenCalledWith({ where: { token: { in: ["tok-en"] } } });
  });
});
