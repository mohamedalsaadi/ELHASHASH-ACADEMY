import { describe, expect, it } from "vitest";
import { platformOf } from "./app-platform";
import { isOlderVersion } from "./app-version";

describe("isOlderVersion", () => {
  it("compares part by part, not as text", () => {
    expect(isOlderVersion("1.2.0", "1.10.0")).toBe(true);
    expect(isOlderVersion("1.10.0", "1.2.0")).toBe(false);
    expect(isOlderVersion("1.2", "1.2.0")).toBe(false);
    expect(isOlderVersion("2.0.0", "2.0.1")).toBe(true);
  });

  it("never blocks on a missing or odd version", () => {
    expect(isOlderVersion(null, "1.0.0")).toBe(false);
    expect(isOlderVersion("1.0.0", "")).toBe(false);
    expect(isOlderVersion("1.0.0-beta", "2.0.0")).toBe(false);
  });
});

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
