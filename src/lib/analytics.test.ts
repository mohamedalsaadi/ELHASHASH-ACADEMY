import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ create: vi.fn(), ua: "" }));
vi.mock("@/lib/db", () => ({ db: { analyticsEvent: { create: h.create } } }));
vi.mock("@/lib/log-error", () => ({ logError: vi.fn() }));
vi.mock("@/generated/prisma/client", () => ({ Prisma: { PrismaClientKnownRequestError: class extends Error {} } }));
vi.mock("next/server", () => ({ after: (fn: () => unknown) => void fn() }));
vi.mock("next/headers", () => ({
  cookies: async () => ({ get: () => undefined }),
  headers: async () => ({ get: () => h.ua }),
}));

import { logEventLater } from "./analytics";

beforeEach(() => h.create.mockReset().mockResolvedValue({}));

describe("logEventLater", () => {
  it("tags where the event came from: web, or the store app named in the user agent", async () => {
    h.ua = "Mozilla/5.0 Chrome";
    await logEventLater({ name: "lesson_opened", userId: "u1", props: { x: 1 } });
    expect(h.create.mock.calls[0][0].data.props).toEqual({ platform: "web", x: 1 });

    h.ua = "Mozilla/5.0 Chrome DhirwaApp/android";
    await logEventLater({ name: "lesson_opened", userId: "u1" });
    expect(h.create.mock.calls[1][0].data.props).toEqual({ platform: "android" });
  });
});
