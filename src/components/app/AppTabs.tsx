"use client";

import { LayoutDashboard, LogOut, Menu, X } from "lucide-react";
import { useRef } from "react";
import { ICONS, isCurrent, type RailItem } from "@/components/AppRail";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Link, usePathname } from "@/i18n/navigation";
import { haptic } from "./native";

export type SheetGroup = { label: string; items: RailItem[] };

type Props = {
  tabs: RailItem[];
  groups: SheetGroup[];
  signOut: () => Promise<void>;
  labels: { nav: string; more: string; close: string; signOut: string; signingOut: string };
};

const tab =
  "relative grid min-h-[3.75rem] w-full content-center justify-items-center gap-0.5 px-1 text-center text-[.6875rem] leading-tight font-medium text-ink-muted transition-colors duration-(--dur-fast) ease-(--ease-out) aria-[current=page]:font-bold aria-[current=page]:text-ink";
const row =
  "flex min-h-12 items-center gap-3 rounded-md px-3 text-body text-ink transition-colors duration-(--dur-fast) ease-(--ease-out) active:bg-raised";

/** The store apps' bottom tabs: four destinations for the role and "More", a sheet with everything else. Phones only; tablets get the rail. */
export function AppTabs({ tabs, groups, signOut, labels }: Props) {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const inSheet = groups.some((g) => g.items.some((i) => isCurrent(pathname, i.href))) && !tabs.some((t) => isCurrent(pathname, t.href));
  const close = () => sheet.current?.close();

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
                  <span className="line-clamp-1">{item.label}</span>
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
              <span className="line-clamp-1">{labels.more}</span>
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
        className="app-sheet fixed inset-x-0 bottom-0 m-0 mt-auto max-h-[85dvh] w-full max-w-none border-0 bg-transparent p-0 text-ink backdrop:bg-black/40 md:hidden"
      >
        <div className="max-h-[85dvh] overflow-y-auto rounded-t-lg bg-surface px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <div className="sticky top-0 z-10 flex items-center justify-between bg-surface py-1">
            <span aria-hidden="true" className="ms-3 h-1 w-10 rounded-full bg-rule" />
            <form method="dialog">
              <button aria-label={labels.close} className="grid size-11 place-items-center rounded-full text-ink active:bg-raised">
                <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </button>
            </form>
          </div>
          {groups.map((g) => (
            <section key={g.label} className="grid gap-0.5 py-2">
              <h2 className="px-3 pb-1 text-label font-medium text-ink-muted">{g.label}</h2>
              <ul className="grid gap-0.5">
                {g.items.map((item) => {
                  const Icon = ICONS[item.href] ?? LayoutDashboard;
                  return (
                    <li key={item.href}>
                      <Link href={item.href} onClick={close} aria-current={isCurrent(pathname, item.href) ? "page" : undefined} className={`${row} aria-[current=page]:bg-raised aria-[current=page]:font-bold`}>
                        <Icon aria-hidden="true" className="size-5 shrink-0 text-ink-muted" strokeWidth={1.75} />
                        <span className="flex-1">{item.label}</span>
                        {item.badge ? (
                          <span className="rounded-full bg-down px-1.5 text-label leading-5 font-semibold text-on-primary">
                            <span className="num">{item.badge}</span>
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <div className="flex items-center justify-between gap-3 border-t border-hairline px-1 pt-3">
            <ThemeToggle withLabel />
            <LocaleSwitch />
          </div>
          <form action={signOut} className="pt-2">
            <SubmitButton pendingLabel={labels.signingOut} className={`${row} w-full text-ink-muted`}>
              <LogOut aria-hidden="true" className="size-5 shrink-0 rtl:-scale-x-100" strokeWidth={1.75} />
              {labels.signOut}
            </SubmitButton>
          </form>
        </div>
      </dialog>
    </>
  );
}
