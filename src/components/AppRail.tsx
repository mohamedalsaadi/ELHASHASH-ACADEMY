"use client";

import {
  Baby, Banknote, Bell, BookOpen, BookText, ChartColumn, ChartLine, CircleUser, Clapperboard, ClipboardList, Database,
  FileCheck, Funnel, Gauge, Mail, ShieldCheck, Trash2, GraduationCap, House, Inbox, LayoutDashboard, Library, LifeBuoy, Lightbulb, LogOut, Megaphone,
  MessageCircleQuestionMark, MessagesSquare, PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen, Radio,
  Receipt, RotateCcw, ScrollText, Settings, Shapes, Sparkles, Star, TicketPercent, UserPen, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { useLocale } from "next-intl";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Wordmark } from "@/components/brand/Mark";
import { Link, usePathname } from "@/i18n/navigation";

export type RailItem = { href: string; label: string; badge?: number };

export const ICONS: Record<string, LucideIcon> = {
  "/": House, "/dashboard": LayoutDashboard, "/review": RotateCcw, "/courses": BookOpen,
  "/notifications": Bell, "/suggest": Lightbulb, "/account": CircleUser,
  "/admin": Gauge, "/admin/subscribers": Users, "/admin/teachers": GraduationCap, "/admin/courses": BookOpen,
  "/admin/catalog": Library, "/admin/orders": Receipt, "/admin/payouts": Wallet, "/admin/books": BookText,
  "/admin/live": Radio, "/admin/premieres": Clapperboard, "/admin/questions": MessageCircleQuestionMark,
  "/admin/reviews": Star, "/admin/requests": Inbox, "/admin/support": LifeBuoy, "/admin/suggestions": Lightbulb,
  "/admin/ai": Sparkles, "/admin/logs": ScrollText, "/admin/marketing": Megaphone, "/admin/analytics": ChartColumn,
  "/admin/funnel": Funnel, "/admin/insights": ChartLine, "/admin/finance/tax": Banknote, "/admin/settings": Settings,
  "/teacher": Gauge, "/teacher#courses": BookOpen, "/teacher/subjects": Shapes, "/teacher/assignments": ClipboardList,
  "/teacher/bank": Database, "/teacher/exams": FileCheck, "/teacher/earnings": Wallet, "/teacher/analytics": ChartColumn,
  "/teacher/live": Radio, "/teacher/premieres": Clapperboard, "/teacher/questions": MessageCircleQuestionMark,
  "/teacher/requests": Inbox, "/teacher/coupons": TicketPercent, "/teacher/profile": UserPen,
  "/parent": Baby, "/parent/requests": MessagesSquare,
  "/faq": MessageCircleQuestionMark, "/contact": Mail, "/terms": ScrollText, "/privacy": ShieldCheck, "/delete-account": Trash2,
};

// Section roots match exactly, so "/admin" is not current on every admin page.
const EXACT = new Set(["/", "/admin", "/teacher", "/parent"]);

export function isCurrent(pathname: string, href: string) {
  return pathname === href || (!EXACT.has(href) && pathname.startsWith(`${href}/`));
}

export type RailGroup = { label: string; items: RailItem[] };

type Props = {
  main: RailItem[];
  section?: { name: string; label: string; items: RailItem[] };
  /** The store apps: the same labelled groups the phone's More sheet shows, so the rail and the sheet never drift apart. */
  groups?: RailGroup[];
  /** With `groups`, the section name still marks the rail (the section's own sub-menu hides while the rail shows). */
  sectionName?: string;
  tools?: RailItem[];
  signOut: () => Promise<void>;
  labels: { nav: string; signOut: string; signingOut: string; collapse: string; expand: string };
  /** Prefetch the main and tool pages in full so a tap is instant. Apps only: each prefetch is a server render. */
  warm?: boolean;
};

/** Desktop app shell: one persistent rail, so moving between sections swaps only the main panel. Phones keep the TabBar. */
export function AppRail({ main, section, groups = [], sectionName, tools = [], signOut, labels, warm = false }: Props) {
  const pathname = usePathname();
  const locale = useLocale();

  // The open/closed state lives on <html data-rail> (set before paint by theme-guard.js); CSS shows the matching
  // half of the toggle, so there is no React state to fall out of step when the screen rotates.
  function toggle() {
    const next = document.documentElement.dataset.rail === "closed" ? "open" : "closed";
    document.documentElement.dataset.rail = next;
    try {
      localStorage.setItem("rail", next);
    } catch {}
  }

  // The panel icon points the way the rail will move: toward the start edge to close.
  const rtl = locale === "ar";
  const CloseIcon = rtl ? PanelRightClose : PanelLeftClose;
  const OpenIcon = rtl ? PanelRightOpen : PanelLeftOpen;

  const warmHrefs = new Set(warm ? [...main, ...tools].map((i) => i.href) : []);
  const link = (item: RailItem) => {
    const Icon = ICONS[item.href] ?? LayoutDashboard;
    const current = isCurrent(pathname, item.href);
    return (
      <li key={item.href}>
        <Link
          href={item.href}
          prefetch={warmHrefs.has(item.href) ? true : undefined}
          title={item.label}
          aria-current={current ? "page" : undefined}
          className="rail-link relative flex min-h-11 items-center gap-3 rounded-md px-3 text-small font-medium text-ink-muted transition-colors duration-(--dur-fast) ease-(--ease-out) hover:bg-raised hover:text-ink aria-[current=page]:bg-raised aria-[current=page]:font-bold aria-[current=page]:text-ink"
        >
          <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
          <span className="rail-label truncate">{item.label}</span>
          {item.badge ? (
            <span className="rail-badge ms-auto rounded-full bg-down px-1.5 text-label leading-5 font-semibold text-on-primary">
              <span className="num">{item.badge}</span>
            </span>
          ) : null}
        </Link>
      </li>
    );
  };

  return (
    <aside id="app-rail" className="app-rail print:hidden" data-section={section?.name ?? sectionName}>
      <div className="rail-wide flex min-h-14 items-center px-3">
        <Link href="/" className="flex min-h-11 items-center rounded-sm text-ink">
          <Wordmark locale={locale} headerMark className="text-[1.35rem]" />
        </Link>
      </div>

      <nav aria-label={labels.nav} className="rail-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-2 pb-3">
        <ul className="grid gap-0.5">{main.map(link)}</ul>
        {section && (
          <div className="grid gap-1">
            <p className="rail-label px-3 text-label font-medium text-ink-muted">{section.label}</p>
            <ul className="grid gap-0.5">{section.items.map(link)}</ul>
          </div>
        )}
        {groups
          .filter((g) => g.items.length)
          .map((g) => (
            <div key={g.label} className="grid gap-1">
              <p className="rail-label px-3 text-label font-medium text-ink-muted">{g.label}</p>
              <ul className="grid gap-0.5">{g.items.map(link)}</ul>
            </div>
          ))}
      </nav>

      <div className="grid gap-0.5 border-t border-hairline px-2 py-3">
        {tools.length > 0 && <ul className="grid gap-0.5">{tools.map(link)}</ul>}
        <div className="rail-wide flex items-center justify-between gap-2 px-1 pt-2">
          <ThemeToggle />
          <LocaleSwitch />
        </div>
        <form action={signOut}>
          <SubmitButton
            pendingLabel={labels.signingOut}
            className="flex min-h-11 w-full items-center gap-3 rounded-md px-3 text-small font-medium text-ink-muted transition-colors duration-(--dur-fast) ease-(--ease-out) hover:bg-raised hover:text-ink"
          >
            <LogOut aria-hidden="true" className="size-5 shrink-0 rtl:-scale-x-100" strokeWidth={1.75} />
            <span className="rail-label">{labels.signOut}</span>
          </SubmitButton>
        </form>
        <button
          type="button"
          onClick={toggle}
          className="rail-toggle flex min-h-11 items-center rounded-md px-3 text-small font-medium text-ink-muted transition-colors duration-(--dur-fast) ease-(--ease-out) hover:bg-raised hover:text-ink"
        >
          <span className="rail-when-open">
            <CloseIcon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
            <span className="rail-label">{labels.collapse}</span>
          </span>
          <span className="rail-when-closed">
            <OpenIcon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.75} />
            <span className="rail-label">{labels.expand}</span>
          </span>
        </button>
      </div>
    </aside>
  );
}
