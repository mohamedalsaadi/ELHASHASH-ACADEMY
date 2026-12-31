"use client";

import { label as labelStyle } from "./form";

/** Two or three choices side by side, as one pill. Real radio buttons underneath, so the keyboard and screen readers get a normal group. */
export function Segmented<T extends string>({
  name,
  legend,
  hideLegend,
  value,
  options,
  onChange,
}: {
  name: string;
  legend: string;
  hideLegend?: boolean;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
}) {
  return (
    <fieldset className="grid gap-1">
      <legend className={hideLegend ? "sr-only" : `${labelStyle} mb-1`}>{legend}</legend>
      <div className="grid auto-cols-fr grid-flow-col gap-1 rounded-full border border-field bg-raised p-1">
        {options.map((o) => (
          <label
            key={o.value}
            className="grid min-h-11 cursor-pointer place-items-center rounded-full px-3 text-small text-ink-muted has-checked:bg-surface has-checked:font-semibold has-checked:text-ink has-checked:shadow-paper has-focus-visible:outline-2 has-focus-visible:outline-offset-2"
          >
            <input type="radio" name={name} value={o.value} checked={value === o.value} onChange={() => onChange(o.value)} className="sr-only" />
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
