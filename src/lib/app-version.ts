// Client-safe (no next/headers): AppNative uses it inside the store apps.

/**
 * True when an installed app version ("1.2.3") is older than the minimum ("1.3.0"), compared part by part.
 * A missing or unreadable version on either side never blocks: the forced update must not lock people out by mistake.
 */
export function isOlderVersion(version: string | null | undefined, min: string | null | undefined): boolean {
  const parse = (v: string) => (/^\d+(\.\d+)*$/.test(v) ? v.split(".").map(Number) : null);
  const a = version ? parse(version.trim()) : null;
  const b = min ? parse(min.trim()) : null;
  if (!a || !b) return false;
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const d = (a[i] ?? 0) - (b[i] ?? 0);
    if (d) return d < 0;
  }
  return false;
}
