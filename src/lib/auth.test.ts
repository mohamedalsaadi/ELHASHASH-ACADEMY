import { describe, expect, it } from "vitest";
import { phoneSchema, signUpSchema } from "./schemas/auth";

describe("phoneSchema", () => {
  it.each([
    "01012345678",
    "01112345678",
    "0501234567",
    "51234567",
    "31234567",
    "66123456",
    "71234567",
    "+201012345678",
    "+966501234567",
    "+971501234567",
  ])("accepts the mobile %s", (phone) => {
    expect(phoneSchema.safeParse(phone).success).toBe(true);
  });

  it.each(["1234567", "0612345678", "0101234567", "phone", "+12", "+abc123456"])("rejects %s", (phone) => {
    expect(phoneSchema.safeParse(phone).success).toBe(false);
  });
});

describe("password policy", () => {
  const base = { by: "phone" as const, phone: "01012345678" };
  it("rejects under 8 characters", () => {
    expect(signUpSchema.safeParse({ ...base, password: "short12" }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, password: "short123" }).success).toBe(true);
  });
  it("rejects past 72 characters, which bcrypt would silently truncate", () => {
    expect(signUpSchema.safeParse({ ...base, password: "a".repeat(73) }).success).toBe(false);
    expect(signUpSchema.safeParse({ ...base, password: "a".repeat(72) }).success).toBe(true);
  });
});

