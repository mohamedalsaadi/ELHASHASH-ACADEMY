import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ findUnique: vi.fn(), country: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: h.findUnique } } }));
vi.mock("@/lib/guardian", () => ({ countryOfGrade: h.country }));

import { hasGuardianConsent } from "./live";

const ADULT = new Date("1990-01-01T00:00:00Z");
// About 16: a guardian is needed in Saudi Arabia (under 18), not in the UAE (only under 13).
const TEEN = new Date(Date.UTC(new Date().getUTCFullYear() - 16, 0, 1));
const CHILD = new Date(Date.UTC(new Date().getUTCFullYear() - 10, 0, 1));

const user = (dateOfBirth: Date | null, opts: { role?: string; verifiedAt?: Date | null; country?: string; aiConsent?: boolean } = {}) => {
  h.findUnique.mockResolvedValueOnce({
    role: opts.role ?? "STUDENT",
    dateOfBirth,
    gradeId: "g1",
    aiConsentAt: opts.aiConsent === false ? null : new Date(),
    guardianConsent: opts.verifiedAt === undefined ? null : { verifiedAt: opts.verifiedAt },
  });
  h.country.mockResolvedValueOnce(opts.country ?? "AE");
};

beforeEach(() => {
  h.findUnique.mockReset();
  h.country.mockReset();
});

describe("hasGuardianConsent", () => {
  it("is false when the user does not exist", async () => {
    h.findUnique.mockResolvedValueOnce(null);
    expect(await hasGuardianConsent("nobody", "live")).toBe(false);
  });

  it("treats a legacy account with no birth date as a minor: no verified row, no consent", async () => {
    user(null);
    expect(await hasGuardianConsent("legacy", "ai")).toBe(false);
  });

  it("needs no row for an adult, nor for a UAE teen", async () => {
    user(ADULT);
    expect(await hasGuardianConsent("adult", "ai")).toBe(true);
    user(TEEN, { country: "AE" });
    expect(await hasGuardianConsent("teen", "live")).toBe(true);
  });

  it("asks a Saudi teen for a verified guardian", async () => {
    user(TEEN, { country: "SA", verifiedAt: null });
    expect(await hasGuardianConsent("teen", "live")).toBe(false);
    user(TEEN, { country: "SA", verifiedAt: new Date() });
    expect(await hasGuardianConsent("teen", "live")).toBe(true);
  });

  it("lets a parent's account join live it bought, never use AI", async () => {
    user(null, { role: "PARENT" });
    expect(await hasGuardianConsent("parent", "live")).toBe(true);
    user(null, { role: "PARENT" });
    expect(await hasGuardianConsent("parent", "ai")).toBe(false);
  });

  it("needs the student's own AI opt-in on top, but not for live", async () => {
    user(ADULT, { aiConsent: false });
    expect(await hasGuardianConsent("adult", "ai")).toBe(false);
    user(ADULT, { aiConsent: false });
    expect(await hasGuardianConsent("adult", "live")).toBe(true);
  });

  it("still asks a Saudi teen for the guardian when the opt-in is there", async () => {
    user(TEEN, { country: "SA", verifiedAt: null });
    expect(await hasGuardianConsent("teen", "ai")).toBe(false);
  });

  it("gives a legacy under-13 account nothing, even with a verified guardian", async () => {
    user(CHILD, { verifiedAt: new Date() });
    expect(await hasGuardianConsent("child", "live")).toBe(false);
  });
});
