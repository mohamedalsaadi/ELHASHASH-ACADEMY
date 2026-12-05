import { headers } from "next/headers";
import { isMinor } from "@/lib/age";

export type AppPlatform = "ios" | "android";

/** The store apps load the site with "DhirwaApp/ios" or "DhirwaApp/android" appended to the WebView's User-Agent. */
export function platformOf(userAgent: string | null | undefined): AppPlatform | null {
  const m = /\bDhirwaApp\/(ios|android)\b/i.exec(userAgent ?? "");
  return m ? (m[1].toLowerCase() as AppPlatform) : null;
}

/**
 * Which store app is asking, or null on the website. The apps are learn-only (App Store 3.1.1, Play payments policy):
 * no price, no buy button, no checkout and no hint to buy elsewhere. Reading headers makes the page dynamic.
 */
export async function appPlatform(): Promise<AppPlatform | null> {
  return platformOf((await headers()).get("user-agent"));
}

/**
 * The store apps are for students aged 13 and over (the audience declared to Google Play, outside its Families policy).
 * A younger student keeps the website, where a guardian approves the account.
 */
export function appRefusesMinor(userAgent: string | null | undefined, user: { role: string; dateOfBirth: Date | null }, now = new Date()): boolean {
  return platformOf(userAgent) !== null && user.role === "STUDENT" && isMinor(user.dateOfBirth, now);
}
