import { ArrowLeft, ArrowRight, Check, Play, RotateCcw } from "lucide-react";
import type { getTranslations } from "next-intl/server";

// Sample screens for /teach. Names, numbers and days are illustrations, so the page puts an "Example" pill on each one.

type TeachT = Awaited<ReturnType<typeof getTranslations<"teach">>>;

/** The protected player: the student's own name and phone travel over the picture (lib/vdocipher.ts). */
export function VideoPanel({ t }: { t: TeachT }) {
  return (
    <div className="relative grid aspect-video place-items-center overflow-hidden rounded-(--radius-md) bg-raised">
      <span className="grid size-14 place-items-center rounded-full bg-primary text-on-primary">
        <Play aria-hidden="true" className="size-6" />
      </span>
      <span className="watermark absolute inset-0 grid place-items-center">
        <span className="rounded-full border border-hairline bg-surface px-3 py-1 text-label font-semibold whitespace-nowrap shadow-paper">
          {t("video.student")} · <bdi dir="ltr" className="num">050 000 0000</bdi>
        </span>
      </span>
      <span className="absolute inset-x-4 bottom-3 h-1 overflow-hidden rounded-full bg-rule">
        <span className="block h-full w-2/5 rounded-full bg-ink" />
      </span>
    </div>
  );
}

export function OncePanel({ t }: { t: TeachT }) {
  const rows = [
    { k: "lesson", Icon: Play },
    { k: "replay", Icon: RotateCcw },
    { k: "quiz", Icon: Check },
  ] as const;
  return (
    <ul className="grid gap-1">
      {rows.map(({ k, Icon }, i) => (
        <li key={k} className="flex min-h-11 items-center gap-3">
          <span className={`grid size-8 shrink-0 place-items-center rounded-full ${i === 0 ? "bg-primary text-on-primary" : "bg-raised text-ink-muted"}`}>
            <Icon aria-hidden="true" className="size-3.5" />
          </span>
          {t(`features.once.${k}`)}
        </li>
      ))}
    </ul>
  );
}

export function InboxPanel({ t, ar }: { t: TeachT; ar: boolean }) {
  const Arrow = ar ? ArrowLeft : ArrowRight;
  return (
    <ul className="grid gap-1">
      {(["1", "2", "3"] as const).map((n) => (
        <li key={n} className="flex min-h-11 items-center gap-2 text-small">
          <span className="min-w-0 flex-1 text-ink-muted">{t(`features.inbox.m${n}`)}</span>
          <Arrow aria-hidden="true" className="size-3.5 shrink-0 text-ink-muted" />
          <span className="shrink-0 rounded-full bg-raised px-3 py-1 font-semibold">{t(`features.inbox.p${n}`)}</span>
        </li>
      ))}
    </ul>
  );
}

export function AbsentPanel({ t }: { t: TeachT }) {
  return (
    <div className="grid gap-1">
      <p className="text-small text-ink-muted">{t("features.absent.head")}</p>
      <ul>
        {([["s1", "2026/12/12"], ["s2", "2026/12/15"], ["s3", "2026/12/16"]] as const).map(([k, last]) => (
          <li key={k} className="flex min-h-9 items-center justify-between gap-3 border-t border-hairline first:border-t-0">
            {t(`features.absent.${k}`)}
            <span dir="ltr" className="num text-small text-ink-muted">{last}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
