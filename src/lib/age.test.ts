import { describe, expect, it } from "vitest";
import { ageOn, guardianAge, isChild, latestBirthDate, needsGuardian, parseBirthDate, studentAgeError } from "./age";

const now = new Date("2026-11-06T12:00:00Z");

describe("ageOn", () => {
  it("counts a birthday today as the new age", () => {
    expect(ageOn(new Date("2008-11-06T00:00:00Z"), now)).toBe(18);
    expect(ageOn(new Date("2008-11-07T00:00:00Z"), now)).toBe(17);
  });
});

const born = (iso: string) => new Date(`${iso}T00:00:00Z`);

describe("isChild", () => {
  it("is under 13, on the birthday boundary", () => {
    expect(isChild(born("2014-01-01"), now)).toBe(true); // 12
    expect(isChild(born("2013-11-07"), now)).toBe(true); // 13 tomorrow
    expect(isChild(born("2013-11-06"), now)).toBe(false); // 13 today
  });

  it("treats an unknown birth date as not a child", () => {
    expect(isChild(null, now)).toBe(false);
    expect(isChild(undefined, now)).toBe(false);
  });
});

describe("needsGuardian", () => {
  const fourteen = born("2012-06-01");
  const sixteen = born("2010-06-01");

  it("asks nothing of a UAE teen", () => {
    expect(needsGuardian(fourteen, "AE", now)).toBe(false);
    expect(needsGuardian(sixteen, "AE", now)).toBe(false);
  });

  it("asks for a guardian in Egypt under 15 and in Saudi Arabia under 18", () => {
    expect(needsGuardian(fourteen, "EG", now)).toBe(true);
    expect(needsGuardian(sixteen, "EG", now)).toBe(false);
    expect(needsGuardian(sixteen, "SA", now)).toBe(true);
    expect(needsGuardian(born("2008-11-06"), "SA", now)).toBe(false); // 18 today
  });

  it("never applies to a child (no account) or an unknown birth date", () => {
    expect(needsGuardian(born("2015-01-01"), "SA", now)).toBe(false);
    expect(needsGuardian(null, "SA", now)).toBe(false);
  });

  it("uses the strictest age for a country it does not know", () => {
    expect(guardianAge("ZZ")).toBe(18);
    expect(guardianAge(null)).toBe(18);
    expect(guardianAge("AE")).toBe(13);
  });
});

describe("studentAgeError", () => {
  const guardian = { guardianConsent: true, guardianName: "Mona", guardianPhone: "+971501234567" };
  it("refuses a child under 13 whatever the guardian fields say", () => {
    expect(studentAgeError(born("2015-01-01"), "AE", guardian, now)).toBe("child_age");
  });
  it("asks for a guardian only where the country's law does", () => {
    expect(studentAgeError(born("2012-06-01"), "EG", {}, now)).toBe("guardian_required");
    expect(studentAgeError(born("2012-06-01"), "EG", guardian, now)).toBeNull();
    expect(studentAgeError(born("2012-06-01"), "AE", {}, now)).toBeNull();
  });
});

describe("parseBirthDate", () => {
  it("accepts a real date and rejects an impossible one", () => {
    expect(parseBirthDate("2009-03-14", now)?.toISOString().slice(0, 10)).toBe("2009-03-14");
    expect(parseBirthDate("2010-02-31", now)).toBeNull();
    expect(parseBirthDate("not-a-date", now)).toBeNull();
  });

  it("rejects a future birthday", () => {
    expect(parseBirthDate("2027-01-01", now)).toBeNull();
  });

  // Three Grade 12 students were stored as born in 2026: the picker was left on today.
  it("rejects a date picker left on today, and anything under 5 years ago", () => {
    expect(parseBirthDate("2026-11-06", now)).toBeNull();
    expect(parseBirthDate("2021-11-07", now)).toBeNull();
    expect(parseBirthDate("2021-11-06", now)).not.toBeNull();
    expect(latestBirthDate(now)).toBe("2021-11-06");
  });
});
