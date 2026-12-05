import { describe, expect, it } from "vitest";
import { platformOf } from "./app-platform";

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
