import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  auth: vi.fn(),
  db: { courseReview: { findFirst: vi.fn() }, question: { findUnique: vi.fn() } },
  limited: vi.fn(),
  record: vi.fn(),
  ticket: vi.fn(),
}));
vi.mock("@/auth", () => ({ auth: h.auth }));
vi.mock("@/lib/db", () => ({ db: h.db }));
vi.mock("@/lib/rate-limit", () => ({ isLimited: h.limited, recordAttempt: h.record }));
vi.mock("@/lib/report", async (orig) => ({ ...(await orig<typeof import("./report")>()), openSiteTicket: h.ticket }));

import { reportContent } from "./report-actions";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const thread = {
  id: "q1",
  userId: "asker",
  body: "question",
  answer: "rude answer",
  lesson: { titleEn: "L1", unit: { course: { titleEn: "Math", instructorId: "teacher" } } },
};

beforeEach(() => {
  vi.clearAllMocks();
  h.limited.mockResolvedValue(false);
  h.auth.mockResolvedValue({ user: { id: "asker", role: "STUDENT" } });
  h.db.question.findUnique.mockResolvedValue(thread);
});

describe("reportContent", () => {
  it("opens a report ticket for a published review", async () => {
    h.db.courseReview.findFirst.mockResolvedValue({ id: "r1", stars: 1, text: "spam", course: { titleEn: "Math" } });
    expect(await reportContent(null, form({ kind: "review", id: "r1" }))).toBe("ok");
    expect(h.ticket).toHaveBeenCalledWith("asker", "report", expect.stringContaining("spam"));
  });

  it("lets the asker and the course teacher report a thread, nobody else", async () => {
    expect(await reportContent(null, form({ kind: "question", id: "q1" }))).toBe("ok");
    expect(h.ticket).toHaveBeenLastCalledWith("asker", "report", expect.stringContaining("rude answer"));
    h.auth.mockResolvedValue({ user: { id: "teacher", role: "INSTRUCTOR" } });
    expect(await reportContent(null, form({ kind: "question", id: "q1" }))).toBe("ok");
    h.auth.mockResolvedValue({ user: { id: "stranger", role: "STUDENT" } });
    expect(await reportContent(null, form({ kind: "question", id: "q1" }))).toBe("invalid");
    expect(h.ticket).toHaveBeenCalledTimes(2);
  });

  it("needs an account and stops at the daily limit", async () => {
    h.auth.mockResolvedValue(null);
    expect(await reportContent(null, form({ kind: "question", id: "q1" }))).toBe("invalid");
    h.auth.mockResolvedValue({ user: { id: "asker", role: "STUDENT" } });
    h.limited.mockResolvedValue(true);
    expect(await reportContent(null, form({ kind: "question", id: "q1" }))).toBe("limited");
    expect(h.ticket).not.toHaveBeenCalled();
  });
});
