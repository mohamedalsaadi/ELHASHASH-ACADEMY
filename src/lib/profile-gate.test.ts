import { describe, expect, it, vi } from "vitest";

vi.mock("./db", () => ({ db: {} }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { missingProfile, TERMS_EFFECTIVE } from "./profile-gate";

const after = new Date(TERMS_EFFECTIVE.getTime() + 1000);
const before = new Date(TERMS_EFFECTIVE.getTime() - 1000);
const student = { role: "STUDENT", phone: "+971501234567", gradeId: "g1", termsAcceptedAt: after };

describe("missingProfile", () => {
  it("is empty for a student with a phone, a grade and current terms", () => {
    expect(missingProfile(student)).toEqual([]);
  });
  it("asks a Google student for all three", () => {
    expect(missingProfile({ role: "STUDENT", phone: null, gradeId: null, termsAcceptedAt: null })).toEqual(["phone", "grade", "terms"]);
  });
  it("asks a student who accepted the old terms, or none, to accept again", () => {
    expect(missingProfile({ ...student, termsAcceptedAt: before })).toEqual(["terms"]);
    expect(missingProfile({ ...student, termsAcceptedAt: null })).toEqual(["terms"]);
  });
  it("asks a parent for the phone and terms, but not a grade", () => {
    expect(missingProfile({ role: "PARENT", phone: null, gradeId: null, termsAcceptedAt: before })).toEqual(["phone", "terms"]);
  });
  it("asks staff only for the phone", () => {
    expect(missingProfile({ role: "INSTRUCTOR", phone: null, gradeId: null, termsAcceptedAt: null })).toEqual(["phone"]);
    expect(missingProfile({ role: "ADMIN", phone: "0556926246", gradeId: null, termsAcceptedAt: null })).toEqual([]);
  });
});
