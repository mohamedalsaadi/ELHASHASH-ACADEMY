import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ logEvent: vi.fn() }));
vi.mock("@/auth", () => ({ auth: vi.fn(async () => null) }));
vi.mock("@/lib/db", () => ({ db: {} }));
vi.mock("@/lib/rate-limit", () => ({ isLimited: vi.fn(async () => false), recordAttempt: vi.fn() }));
vi.mock("@/lib/site-log", () => ({ logEvent: h.logEvent }));
vi.mock("next/headers", () => ({ headers: vi.fn() }));

import { POST } from "./route";

const post = (body: unknown, ua: string) =>
  POST(new Request("https://dhirwa.ae/api/log", { method: "POST", headers: { "user-agent": ua, origin: "https://dhirwa.ae" }, body: JSON.stringify(body) }));

describe("/api/log", () => {
  beforeEach(() => vi.clearAllMocks());

  // Claude and Sentinel tell an app's errors from the website's by these two fields (scripts/logs.mjs platform=...).
  it("tags a report from the iOS app with the platform and the app's version", async () => {
    await post({ source: "client.app", message: "purchase x: Error: product_missing", path: "/ar/courses/a", meta: { appVersion: "1.0.2 (14)" } }, "Mozilla/5.0 (iPhone) DhirwaApp/ios");
    expect(h.logEvent).toHaveBeenCalledWith(expect.objectContaining({ source: "client.app", meta: expect.objectContaining({ platform: "ios", appVersion: "1.0.2 (14)" }) }));
  });

  it("tags a website report as web", async () => {
    await post({ source: "client.error", message: "TypeError: x", path: "/ar" }, "Mozilla/5.0 (Windows NT 10.0)");
    expect(h.logEvent).toHaveBeenCalledWith(expect.objectContaining({ meta: expect.objectContaining({ platform: "web", appVersion: "" }) }));
  });

  it("refuses an unknown source", async () => {
    const res = await post({ source: "client.anything", message: "x" }, "DhirwaApp/android");
    expect(res.status).toBe(400);
    expect(h.logEvent).not.toHaveBeenCalled();
  });
});
