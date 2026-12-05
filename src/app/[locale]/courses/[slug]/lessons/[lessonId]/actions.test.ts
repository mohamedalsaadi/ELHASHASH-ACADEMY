import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({
  auth: vi.fn(),
  db: { lesson: { findUnique: vi.fn() }, questionBlock: { findUnique: vi.fn() }, question: { create: vi.fn() } },
  limited: vi.fn(),
  notify: vi.fn(),
}));
vi.mock("@/auth", () => ({ auth: h.auth }));
vi.mock("@/lib/db", () => ({ db: h.db }));
vi.mock("@/lib/catalog", () => ({ canAsk: async () => true, lessonScope: () => ({}), hasLessonAccess: vi.fn(), isCourseStaff: vi.fn(), learnerFor: vi.fn() }));
vi.mock("@/lib/contact-guard", () => ({ maskContacts: (s: string) => ({ text: s, masked: false }) }));
vi.mock("@/lib/ai", () => ({ aiEnabled: () => false }));
vi.mock("@/lib/ai-log", () => ({ logAiRun: vi.fn() }));
vi.mock("@/lib/ai-lesson", () => ({ askLesson: vi.fn(), hasLessonSource: vi.fn(), MAX_QUESTION: 500 }));
vi.mock("@/lib/live", () => ({ hasGuardianConsent: vi.fn() }));
vi.mock("@/lib/notify", () => ({ createNotification: h.notify }));
vi.mock("@/lib/rate-limit", () => ({ isLimited: h.limited, recordAttempt: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import { askQuestion } from "./actions";

const form = new FormData();
form.set("lessonId", "l1");
form.set("body", "What is a derivative?");

beforeEach(() => {
  vi.clearAllMocks();
  h.auth.mockResolvedValue({ user: { id: "s1", role: "STUDENT" } });
  h.limited.mockResolvedValue(false);
  h.db.lesson.findUnique.mockResolvedValue({ id: "l1", titleAr: "", titleEn: "", unit: { courseId: "c1", course: { instructorId: "t1", titleAr: "", titleEn: "" } } });
  h.db.question.create.mockResolvedValue({ id: "q1" });
});

describe("askQuestion", () => {
  it("refuses a student the teacher blocked", async () => {
    h.db.questionBlock.findUnique.mockResolvedValue({ id: "b1" });
    expect(await askQuestion(null, form)).toBe("blocked");
    expect(h.db.questionBlock.findUnique).toHaveBeenCalledWith({ where: { teacherId_studentId: { teacherId: "t1", studentId: "s1" } } });
    expect(h.db.question.create).not.toHaveBeenCalled();
  });

  it("sends the question when there is no block", async () => {
    h.db.questionBlock.findUnique.mockResolvedValue(null);
    expect(await askQuestion(null, form)).toBe("ok");
    expect(h.db.question.create).toHaveBeenCalled();
  });
});
