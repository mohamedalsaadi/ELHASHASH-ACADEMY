"use client";

import { ChevronRight, LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { useCallback, useEffect, useRef } from "react";
import { ICONS, isCurrent, type RailItem } from "@/components/AppRail";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Link, usePathname } from "@/i18n/navigation";
import { haptic } from "./native";
import { RAIL_QUERY, useMedia } from "./useMedia";
import { useSheetDrag } from "./useSheetDrag";

export type SheetGroup = { label: string; items: RailItem[] };

type Props = {
  tabs: RailItem[];
  groups: SheetGroup[];
  signOut: () => Promise<void>;
  labels: { nav: string; more: string; close: string; signOut: string; signingOut: string };
};

const tab =
  "relative grid min-h-[3.75rem] w-full content-center justify-items-center gap-0.5 px-1 text-center text-[.6875rem] leading-tight font-medium text-ink-muted transition-colors duration-(--dur-fast) ease-(--ease-out) aria-[current=page]:font-bold aria-[current=page]:text-ink";
// One row of the sheet's grouped lists: an icon chip, the label, a badge, and a chevron that points inward in either direction.
const row =
  "flex min-h-12 w-full items-center gap-3 px-3 text-start text-body text-ink transition-colors duration-(--dur-fast) ease-(--ease-out) active:bg-raised";
const chip = "grid size-8 shrink-0 place-items-center rounded-sm bg-raised text-ink";
const group = "overflow-hidden rounded-md bg-surface shadow-paper divide-y divide-hairline";

/** The store apps' bottom tabs: four destinations for the role and "More", a sheet with everything else. Phones only; tablets get the rail. */
export function AppTabs({ tabs, groups, signOut, labels }: Props) {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const inSheet = groups.some((g) => g.items.some((i) => isCurrent(pathname, i.href))) && !tabs.some((t) => isCurrent(pathname, t.href));
  const close = useCallback(() => sheet.current?.close(), []);
  useSheetDrag(panel, close);
  // A modal dialog that CSS hides (the rail layout hides the sheet) would keep the whole page inert: close it first.
  const railLayout = useMedia(RAIL_QUERY);
  useEffect(() => {
    if (railLayout) sheet.current?.close();
  }, [railLayout]);

  return (
    <>
      <nav aria-label={labels.nav} className="tab-bar app-tabs glass fixed inset-x-0 bottom-0 z-30 border-t border-hairline pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        <ul className="grid auto-cols-fr grid-flow-col">
          {tabs.map((item) => {
            const Icon = ICONS[item.href] ?? LayoutDashboard;
            return (
              <li key={item.href}>
                <Link href={item.href} prefetch onClick={() => haptic()} aria-current={isCurrent(pathname, item.href) ? "page" : undefined} className={tab}>
                  <Icon aria-hidden="true" className="size-[22px]" strokeWidth={1.75} />
                  <span className="line-clamp-2 text-balance">{item.label}</span>
                  {item.badge ? (
                    <span className="absolute top-1.5 ms-6 rounded-full bg-down px-1.5 text-[.6875rem] leading-4 font-semibold text-on-primary">
                      <span className="num">{item.badge}</span>
                    </span>
                  ) : null}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              aria-haspopup="dialog"
              aria-current={inSheet ? "page" : undefined}
              onClick={() => {
                haptic();
                sheet.current?.showModal();
              }}
              className={tab}
            >
              <Menu aria-hidden="true" className="size-[22px]" strokeWidth={1.75} />
              <span className="line-clamp-2 text-balance">{labels.more}</span>
            </button>
          </li>
        </ul>
      </nav>

      <dialog
        ref={sheet}
        aria-label={labels.more}
        onClick={(e) => {
          if (e.target === e.currentTarget) close();
        }}
        className="app-sheet fixed inset-x-0 bottom-0 m-0 mt-auto max-h-[92dvh] w-full max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-black/40 md:hidden"
      >
        <div ref={panel} className="max-h-[92dvh] overflow-y-auto overscroll-contain rounded-t-lg bg-ground pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* The grabber says "drag me down"; the header stays while the groups scroll under it. */}
          <div className="sticky top-0 z-10 grid justify-items-center bg-ground pt-2">
            <span aria-hidden="true" className="h-1.5 w-10 rounded-full bg-rule" />
            <div className="flex w-full items-center justify-between px-4 pt-1 pb-2">
              <h2 className="font-display text-h3 font-semibold">{labels.more}</h2>
              <form method="dialog">
                <button aria-label={labels.close} className="grid size-11 place-items-center rounded-full bg-raised text-ink active:opacity-80">
                  <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
                </button>
              </form>
            </div>
          </div>
          <div className="grid gap-5 px-4 pt-1">
            {groups.map((g) => (
              <section key={g.label} className="grid gap-1.5">
                <h3 className="px-1 text-label font-medium text-ink-muted">{g.label}</h3>
                <ul className={group}>
                  {g.items.map((item) => {
                    const Icon = ICONS[item.href] ?? LayoutDashboard;
                    return (
                      <li key={item.href}>
                        <Link href={item.href} onClick={close} aria-current={isCurrent(pathname, item.href) ? "page" : undefined} className={`${row} aria-[current=page]:font-bold`}>
                          <span className={chip}>
                            <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
                          </span>
                          <span className="flex-1">{item.label}</span>
                          {item.badge ? (
                            <span className="rounded-full bg-down px-1.5 text-label leading-5 font-semibold text-on-primary">
                              <span className="num">{item.badge}</span>
                            </span>
                          ) : null}
                          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-muted rtl:-scale-x-100" strokeWidth={1.75} />
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            <div className={`${group} flex items-center justify-between gap-3 px-3 py-1.5`}>
              <ThemeToggle withLabel />
              <LocaleSwitch />
            </div>
            <form action={signOut} className={group}>
              <SubmitButton pendingLabel={labels.signingOut} className={`${row} text-down`}>
                <span className={chip}>
                  <LogOut aria-hidden="true" className="size-[18px] rtl:-scale-x-100" strokeWidth={1.75} />
                </span>
                {labels.signOut}
              </SubmitButton>
            </form>
          </div>
        </div>
      </dialog>
    </>
  );
}
