import { describe, expect, it } from "vitest";
import { appRefusesMinor, platformOf } from "./app-platform";

describe("platformOf", () => {
  it("reads the app suffix", () => {
    expect(platformOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 DhirwaApp/ios")).toBe("ios");
    expect(platformOf("Mozilla/5.0 (Linux; Android 15; wv) Chrome/131 Mobile Safari/537.36 DhirwaApp/android")).toBe("android");
    expect(platformOf("Mozilla/5.0 DhirwaApp/iOS")).toBe("ios");
  });

  it("is null on the website", () => {
    expect(platformOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Safari/604.1")).toBeNull();
    expect(platformOf("")).toBeNull();
    expect(platformOf(null)).toBeNull();
    expect(platformOf("DhirwaApp/windows")).toBeNull();
    expect(platformOf("NotDhirwaApp/ios")).toBeNull();
  });
});

describe("appRefusesMinor", () => {
  const APP = "Mozilla/5.0 (Linux; Android 15; wv) DhirwaApp/android";
  const now = new Date("2026-12-05T00:00:00Z");
  const child = { role: "STUDENT", dateOfBirth: new Date("2016-01-01") };

  it("refuses an under-13 student in the app only", () => {
    expect(appRefusesMinor(APP, child, now)).toBe(true);
    expect(appRefusesMinor("Mozilla/5.0 Safari/604.1", child, now)).toBe(false);
  });

  it("lets 13 and over, other roles and a missing birth date through", () => {
    expect(appRefusesMinor(APP, { role: "STUDENT", dateOfBirth: new Date("2013-12-05") }, now)).toBe(false);
    expect(appRefusesMinor(APP, { role: "PARENT", dateOfBirth: new Date("2016-01-01") }, now)).toBe(false);
    expect(appRefusesMinor(APP, { role: "STUDENT", dateOfBirth: null }, now)).toBe(false);
  });
});
