import { headers } from "next/headers";

export type AppPlatform = "ios" | "android";

/** The store apps load the site with "DhirwaApp/ios" or "DhirwaApp/android" appended to the WebView's User-Agent. */
export function platformOf(userAgent: string | null | undefined): AppPlatform | null {
  const m = /\bDhirwaApp\/(ios|android)\b/i.exec(userAgent ?? "");
  return m ? (m[1].toLowerCase() as AppPlatform) : null;
}

/**
 * Which store app is asking, or null on the website. Inside the apps, courses are bought with Apple or Google
 * in-app purchase only (App Store 3.1.1, Play payments policy): no Ziina checkout and no hint to buy on the website.
 * Reading headers makes the page dynamic.
 */
export async function appPlatform(): Promise<AppPlatform | null> {
  return platformOf((await headers()).get("user-agent"));
}

