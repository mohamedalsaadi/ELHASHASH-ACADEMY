"use client";

import { useEffect, useRef } from "react";
import { resumeSession } from "./actions";

const KEY = "dh-resume";

/**
 * The details were given on another device, but this browser's session still says they are missing. The form renews the
 * session and goes on by itself. Once in ten seconds at most: if renewing ever failed, the page waits for the button
 * instead of sending itself round in a circle.
 */
export function Resume({ locale, next, label }: { locale: string; next: string; label: string }) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    try {
      if (Date.now() - Number(sessionStorage.getItem(KEY) ?? 0) < 10_000) return;
      sessionStorage.setItem(KEY, String(Date.now()));
    } catch {
      return; // no storage: the button is there
    }
    form.current?.requestSubmit();
  }, []);
  return (
    <form ref={form} action={resumeSession} className="grid gap-4">
      <input type="hidden" name="locale" value={locale} />
      <input type="hidden" name="next" value={next} />
      <button className="btn btn-primary">{label}</button>
    </form>
  );
}
