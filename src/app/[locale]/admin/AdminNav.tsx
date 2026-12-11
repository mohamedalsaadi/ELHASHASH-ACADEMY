import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

const tab = "inline-flex min-h-11 shrink-0 items-center rounded-full px-4 py-2 text-small font-medium transition-colors duration-(--dur-fast) ease-(--ease-out)";
const TABS = [
  ["overview", "/admin"],
  ["subscribers", "/admin/subscribers"],
  ["teachers", "/admin/teachers"],
  ["courses", "/admin/courses"],
  ["catalog", "/admin/catalog"],
  ["orders", "/admin/orders"],
  ["payouts", "/admin/payouts"],
  ["books", "/admin/books"],
  ["live", "/admin/live"],
  ["premieres", "/admin/premieres"],
  ["questions", "/admin/questions"],
  ["reviews", "/admin/reviews"],
  ["requests", "/admin/requests"],
  ["support", "/admin/support"],
  ["suggestions", "/admin/suggestions"],
  ["ai", "/admin/ai"],
  ["logs", "/admin/logs"],
  ["integrations", "/admin/integrations"],
  ["marketing", "/admin/marketing"],
  ["analytics", "/admin/analytics"],
  ["funnel", "/admin/funnel"],
  ["insights", "/admin/insights"],
  ["finance", "/admin/finance/tax"],
  ["settings", "/admin/settings"],
] as const;

export type AdminTab = (typeof TABS)[number][0];

/** The back office's sections, like TeacherNav; wraps on phones so the current tab stays in view. */
export async function AdminNav({ current, title }: { current: AdminTab; title?: string }) {
  const t = await getTranslations("office.nav");
  return (
    <div className="grid gap-4">
      <h1 className="font-display text-h1 font-semibold">{title ?? t(current)}</h1>
      <nav className="subnav" data-section="admin">
        {TABS.map(([key, href]) => (
          <Link
            key={key}
            href={href}
            aria-current={current === key ? "page" : undefined}
            className={`${tab} ${current === key ? "bg-surface text-ink shadow-paper" : "text-ink-muted hover:text-ink"}`}
          >
            {t(key)}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** The back office's sections for the desktop rail. */
export async function adminNavItems() {
  const t = await getTranslations("office.nav");
  return TABS.map(([key, href]) => ({ href, label: t(key) }));
}

/** Shared table look for back-office lists. */
export const table = "w-full border-collapse text-small [&_td]:border-b [&_td]:border-hairline [&_td]:py-3 [&_td]:pe-3 [&_th]:border-b [&_th]:border-hairline [&_th]:py-2 [&_th]:pe-3 [&_th]:text-start [&_th]:text-label [&_th]:font-medium [&_th]:text-ink-muted";
export const panel = "grid gap-3 rounded-lg border border-hairline bg-surface p-4 shadow-paper";
export const stat = "grid gap-0.5 rounded-lg border border-hairline bg-surface shadow-paper px-4 py-3";
