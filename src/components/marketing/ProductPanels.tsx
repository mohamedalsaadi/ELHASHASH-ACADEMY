import { Check, Play } from "lucide-react";
import type { getTranslations } from "next-intl/server";

// Sample product screens for the front door (website home, the apps' welcome). Every one carries an "Example" pill:
// the numbers on them are illustrations, never data (DESIGN.md §1 Honesty).

export type HomeT = Awaited<ReturnType<typeof getTranslations<"home">>>;

export function Example({ t }: { t: HomeT }) {
  return <span className="justify-self-start rounded-full bg-raised px-2.5 py-0.5 text-label font-medium text-ink-muted">{t("sample.label")}</span>;
}

export function LessonPanel({ t }: { t: HomeT }) {
  return (
    <div className="grid gap-4">
      <Example t={t} />
      <p className="font-display text-h3 font-bold">{t("sample.unit")}</p>
      <ul className="grid gap-1">
        {(["a", "b", "c"] as const).map((k, i) => (
          <li key={k} className="flex items-center gap-3 rounded-(--radius-sm) py-2">
            <span data-check={i === 0 ? "" : undefined} className={`grid size-8 shrink-0 place-items-center rounded-full ${i === 0 ? "bg-primary text-on-primary" : "bg-raised text-ink-muted"}`}>
              {i === 0 ? <Check aria-hidden="true" className="size-4" /> : <Play aria-hidden="true" className="size-3.5" />}
            </span>
            <span className="min-w-0 flex-1">{t(`sample.lessons.${k}`)}</span>
            <span className="num text-small text-ink-muted">{[12, 18, 25][i]}:00</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ExamPanel({ t }: { t: HomeT }) {
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">
        <Example t={t} />
        <span className="num text-small font-semibold">14:32</span>
      </div>
      <p className="font-display text-h3 font-bold">{t("sample.question")}</p>
      <ul className="grid gap-2">
        {["3", "4", "5"].map((a) => (
          <li key={a} className={`num flex min-h-11 items-center justify-between rounded-(--radius-md) border px-4 ${a === "4" ? "border-ink font-semibold" : "border-hairline text-ink-muted"}`}>
            {a}
            {a === "4" && <Check aria-hidden="true" className="size-4" />}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ProgressPanel({ t }: { t: HomeT }) {
  return (
    <div className="grid gap-4">
      <Example t={t} />
      <p className="flex items-baseline gap-3">
        <span className="num font-display text-[3.5rem] leading-none font-bold">81</span>
        <span className="text-ink-muted">/ 100 · {t("sample.tier")}</span>
      </p>
      <ul className="grid gap-3">
        {[
          { k: "a", v: 92, gold: true },
          { k: "b", v: 74, gold: false },
        ].map(({ k, v, gold }) => (
          <li key={k} className="grid gap-1.5 text-small">
            <span className="flex justify-between gap-3">
              {t(`sample.concepts.${k}`)}
              <span className="num font-semibold">{v}</span>
            </span>
            <span className="h-1.5 overflow-hidden rounded-full bg-raised">
              <span data-bar="" className={`block h-full rounded-full ${gold ? "bg-summit" : "bg-ink-muted"}`} style={{ width: `${v}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
