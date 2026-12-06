"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { errorText, reportClient } from "@/lib/client-log";

// The store app's Capacitor bridge, present only inside the app (`mobile/`); the website never loads a plugin.
type Messaging = {
  checkPermissions(): Promise<{ receive: string }>;
  requestPermissions(): Promise<{ receive: string }>;
  getToken(): Promise<{ token: string }>;
  deleteToken(): Promise<void>;
  addListener(event: "notificationActionPerformed", cb: (e: { notification: { data?: { href?: string } } }) => void): Promise<unknown>;
};
type Bridge = { isNativePlatform(): boolean; getPlatform(): string; Plugins: { FirebaseMessaging?: Messaging } };

const KEY = "dh_push"; // `${userId}:${token}` last sent to the server
let listening = false;

const locale = () => (location.pathname.split("/")[1] === "en" ? "en" : "ar");

/** Signed in: ask once for notifications and register the phone. Signed out: drop the phone's token. */
async function sync(fm: Messaging, platform: string) {
  const session = await fetch("/api/auth/session").then((r) => r.json()).catch(() => null);
  const userId: string | undefined = session?.user?.id;
  const saved = localStorage.getItem(KEY);
  if (!userId) {
    if (saved) {
      localStorage.removeItem(KEY);
      await fm.deleteToken();
    }
    return;
  }
  let { receive } = await fm.checkPermissions();
  if (receive.startsWith("prompt")) ({ receive } = await fm.requestPermissions());
  if (receive !== "granted") return;
  const { token } = await fm.getToken();
  if (saved === `${userId}:${token}`) return;
  const res = await fetch("/api/push/register", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token, platform }),
  });
  if (res.ok) localStorage.setItem(KEY, `${userId}:${token}`);
}

export function NativePush() {
  const path = usePathname();
  useEffect(() => {
    const cap = (window as { Capacitor?: Bridge }).Capacitor;
    const fm = cap?.isNativePlatform() ? cap.Plugins.FirebaseMessaging : undefined;
    if (!cap || !fm) return;
    if (!listening) {
      listening = true;
      void fm.addListener("notificationActionPerformed", (e) => {
        const href = e.notification.data?.href;
        if (href?.startsWith("/")) location.assign(`/${locale()}${href}`);
      });
    }
    sync(fm, cap.getPlatform()).catch((e) => reportClient("client.app", `push: ${errorText(e)}`));
  }, [path]);
  return null;
}
