import { getLocale, getTranslations } from "next-intl/server";
import { auth, signOut } from "@/auth";
import { adminNavItems } from "@/app/[locale]/admin/AdminNav";
import { teacherNavItems } from "@/app/[locale]/teacher/TeacherNav";
import { ActiveLink } from "@/components/ActiveLink";
import { AppRail, type RailItem } from "@/components/AppRail";
import { AppBar } from "@/components/app/AppBar";
import { AppTabs } from "@/components/app/AppTabs";
import { appPlatform } from "@/lib/app-platform";
import { LocaleSwitch } from "@/components/LocaleSwitch";
import { MobileNav } from "@/components/MobileNav";
import { TabBar } from "@/components/TabBar";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { Wordmark } from "@/components/brand/Mark";
import { Link } from "@/i18n/navigation";
import { db } from "@/lib/db";

const navItem =
  "inline-flex min-h-11 items-center rounded-full px-3 py-2 text-small font-medium text-ink-muted transition-colors duration-(--dur-fast) ease-(--ease-out) hover:text-ink aria-[current=page]:text-ink";

type NavItem = { href: string; label: string; badge?: number; primary?: boolean };

export async function SiteHeader() {
  const [t, locale, session] = await Promise.all([getTranslations("nav"), getLocale(), auth()]);
  const role = session?.user?.role;
  const unread = session?.user ? await db.notification.count({ where: { userId: session.user.id, readAt: null } }) : 0;

  async function signOutAction() {
    "use server";
    await signOut({ redirectTo: `/${locale}` });
  }

  const items: NavItem[] = [{ href: "/courses", label: t("courses") }];
  if (session?.user) {
    if (role !== "INSTRUCTOR" && role !== "PARENT") items.push({ href: "/dashboard", label: t("dashboard") });
    if (role === "PARENT") items.push({ href: "/parent", label: t("parent") });
    if (role === "ADMIN") items.push({ href: "/admin", label: t("admin") });
    if (role === "INSTRUCTOR") items.push({ href: "/teacher", label: t("teacher") });
    items.push({ href: "/notifications", label: t("notifications"), badge: unread }, { href: "/account", label: t("account") });
  } else {
    items.push({ href: "/signin", label: t("signIn") }, { href: "/signup", label: t("signUp"), primary: true });
  }

  // Desktop rail (trial): the same destinations plus the role's sections. Settings-like pages open as popups.
  let rail: React.ReactNode = null;
  if (session?.user) {
    const main: RailItem[] = [];
    if (role === "STUDENT") main.push({ href: "/", label: t("home") });
    for (const i of items) if (i.href !== "/notifications" && i.href !== "/account" && i.href !== "/teacher" && i.href !== "/parent" && i.href !== "/admin") main.push(i);
    if (role === "STUDENT") main.push({ href: "/review", label: t("review") });
    const section =
      role === "ADMIN" ? { name: "admin", label: t("admin"), items: await adminNavItems() }
      : role === "INSTRUCTOR" ? { name: "teacher", label: t("teacher"), items: [...(await teacherNavItems())] }
      : role === "PARENT" ? await getTranslations("parent").then((tp) => ({ name: "parent", label: t("parent"), items: [{ href: "/parent", label: tp("navChildren") }, { href: "/parent/requests", label: tp("navRequests") }] }))
      : undefined;
    rail = (
      <AppRail
        main={main}
        section={section}
        tools={[
          { href: "/notifications", label: t("notifications"), badge: unread },
          { href: "/suggest", label: t("suggest") },
          { href: "/account", label: t("account") },
        ]}
        signOut={signOutAction}
        warm={Boolean(await appPlatform())}
        labels={{ nav: t("mainNav"), signOut: t("signOut"), signingOut: t("signingOut"), collapse: t("collapseNav"), expand: t("expandNav") }}
      />
    );
  }

  // Store apps: app chrome instead of the website's header (top bar, bottom tabs, "More" sheet; the rail on tablets).
  if (await appPlatform()) {
    const ta = await getTranslations("app");
    const tf = await getTranslations("footer");
    const sections = role === "ADMIN" ? await adminNavItems() : role === "INSTRUCTOR" ? [...(await teacherNavItems())] : [];
    const pick = (href: string, label?: string): RailItem => ({ href, label: label ?? sections.find((s) => s.href === href)?.label ?? href });
    const alerts = { href: "/notifications", label: ta("tabAlerts"), badge: unread };
    const tabs: RailItem[] = !session?.user
      ? []
      : role === "ADMIN" ? [pick("/admin"), pick("/admin/orders"), pick("/admin/support"), alerts]
      : role === "INSTRUCTOR" ? [pick("/teacher"), pick("/teacher/questions"), pick("/teacher/live"), alerts]
      : role === "PARENT" ? await getTranslations("parent").then((tp) => [{ href: "/parent", label: tp("navChildren") }, { href: "/courses", label: ta("tabCourses") }, { href: "/parent/requests", label: tp("navRequests") }, alerts])
      : [{ href: "/", label: ta("tabHome") }, { href: "/dashboard", label: ta("tabLearning") }, { href: "/courses", label: ta("tabCourses") }, alerts];
    const inTabs = (href: string) => tabs.some((x) => x.href === href);
    const mine: RailItem[] = [
      ...(role === "STUDENT" ? [{ href: "/review", label: t("review") }] : []),
      ...(role === "ADMIN" || role === "INSTRUCTOR" ? [{ href: "/courses", label: t("courses") }] : []),
      { href: "/account", label: t("account") },
      { href: "/suggest", label: t("suggest") },
    ];
    const groups = [
      ...(sections.length ? [{ label: role === "ADMIN" ? t("admin") : t("teacher"), items: sections.filter((s) => !inTabs(s.href)) }] : []),
      { label: ta("more"), items: mine },
      {
        label: ta("helpAndLegal"),
        items: [
          { href: "/faq", label: tf("faq") },
          { href: "/contact", label: tf("contact") },
          { href: "/terms", label: tf("terms") },
          { href: "/privacy", label: tf("privacy") },
          { href: "/delete-account", label: tf("deleteAccount") },
        ],
      },
    ];
    // One menu model for every screen size: the tabs and the More groups above feed the phone's tab bar and sheet, and the
    // tablet / open-fold rail, so the destinations, their order, grouping and icons are the same on all of them.
    const appRail = session?.user ? (
      <AppRail
        main={tabs}
        groups={groups}
        sectionName={role === "ADMIN" ? "admin" : role === "INSTRUCTOR" ? "teacher" : role === "PARENT" ? "parent" : undefined}
        warm
        signOut={signOutAction}
        labels={{ nav: t("mainNav"), signOut: t("signOut"), signingOut: t("signingOut"), collapse: t("collapseNav"), expand: t("expandNav") }}
      />
    ) : null;
    return (
      <>
        {appRail}
        <AppBar roots={tabs.length ? tabs.map((x) => x.href) : ["/"]} backLabel={ta("back")} />
        {session?.user && (
          <AppTabs
            tabs={tabs}
            groups={groups}
            signOut={signOutAction}
            labels={{ nav: t("mainNav"), more: ta("more"), close: t("close"), signOut: t("signOut"), signingOut: t("signingOut") }}
          />
        )}
      </>
    );
  }

  return (
    <>
      {rail}
      {/* The floating layer: glass here and on the phone tab bar, nowhere in content. */}
      <header className="site-header glass sticky top-0 z-30 border-b border-hairline/60 print:hidden">
        <div className="mx-auto flex h-14 max-w-(--container-page) items-center justify-between gap-3 px-4">
          <Link href="/" className="flex min-h-11 items-center rounded-sm py-1 text-ink">
            <Wordmark locale={locale} headerMark className="text-[1.45rem]" />
          </Link>

          <nav aria-label={t("mainNav")} className="hidden flex-wrap items-center gap-0.5 md:flex">
            {items.map((item) =>
              item.primary ? (
                <Link key={item.href} href={item.href} className="btn btn-primary ms-1 px-4 text-small">
                  {item.label}
                </Link>
              ) : (
                <ActiveLink key={item.href} href={item.href} activeClassName="text-ink" className={navItem}>
                  {item.label}
                  {item.badge ? (
                    <span className="ms-1.5 rounded-full bg-down px-1.5 text-label leading-5 font-semibold text-on-primary">{item.badge}</span>
                  ) : null}
                </ActiveLink>
              ),
            )}
            {session?.user && (
              <form action={signOutAction}>
                <SubmitButton pendingLabel={t("signingOut")} className={navItem}>
                  {t("signOut")}
                </SubmitButton>
              </form>
            )}
            <ThemeToggle />
            <LocaleSwitch />
          </nav>

          <MobileNav items={items} signOut={session?.user ? signOutAction : undefined} />
        </div>
      </header>
      {session?.user && <TabBar items={items} label={t("mainNav")} />}
    </>
  );
}
