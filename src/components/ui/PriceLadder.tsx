"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { appTierFor, WEB_LADDER } from "@/lib/app-price";
import { formatMoney } from "@/lib/format";
import { field, label } from "./form";

/**
 * A price chosen from the ladder (src/lib/app-price.ts): every step sells in the iPhone and Android apps at one exact
 * store price. Posts the chosen whole-AED amount under `name`. `noneValue` is what "no price yet" posts: "" for an
 * optional AED price, "0" for a price that must be a number. The owner can also type any amount (`allowCustom`); a
 * teacher can only pick a step, plus keep the price a course already has.
 */
export function PriceLadder({
  name,
  text,
  defaultValue,
  allowCustom,
  noneValue = "",
  onValue,
}: {
  name: string;
  text: string;
  defaultValue: number | null;
  allowCustom: boolean;
  noneValue?: "" | "0";
  onValue?: (v: string) => void;
}) {
  const t = useTranslations("admin");
  const locale = useLocale();
  const start = defaultValue == null || defaultValue === 0 ? noneValue : String(defaultValue);
  const [value, setValue] = useState(start);
  const [custom, setCustom] = useState(false);
  const aed = (major: number) => formatMoney(Math.round(major * 100), "AED", locale);

  const n = Number(value);
  const none = value === "" || n === 0;
  const onLadder = WEB_LADDER.some((r) => r.web === n);
  const showCustom = allowCustom && (custom || (!none && !onLadder));
  // A price that is off the ladder (set before it existed) stays selectable for a teacher, so saving other fields keeps it.
  const keepCurrent = !allowCustom && !none && !onLadder;

  const set = (v: string) => {
    setValue(v);
    onValue?.(v);
  };
  const tier = none ? null : appTierFor(Math.round(n * 100));

  return (
    <div className="grid gap-1">
      <label className={label}>
        {text}
        <select
          value={showCustom ? "custom" : value}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "custom") setCustom(true);
            else {
              setCustom(false);
              set(v);
            }
          }}
          className={field}
        >
          <option value={noneValue}>{t("ladderNone")}</option>
          {keepCurrent && <option value={value}>{t("ladderCurrent", { web: aed(n) })}</option>}
          {WEB_LADDER.map((r) => (
            <option key={r.web} value={r.web}>
              {t("ladderOption", { web: aed(r.web), app: aed(r.app) })}
            </option>
          ))}
          {allowCustom && <option value="custom">{t("ladderCustom")}</option>}
        </select>
      </label>
      {showCustom && (
        <input type="number" min="0" step="0.01" value={value} onChange={(e) => set(e.target.value)} dir="ltr" aria-label={text} className={`${field} num`} />
      )}
      <input type="hidden" name={name} value={value} />
      {!none && (
        <p className="text-label text-ink-muted">{tier ? t("ladderApp", { app: aed(tier.price / 100) }) : t("ladderNoApp")}</p>
      )}
    </div>
  );
}
