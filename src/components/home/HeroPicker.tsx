"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useState } from "react";
import { useRouter } from "@/i18n/navigation";

type Country = { code: string; name: string; grades: { level: number; name: string }[] };
type Labels = { country: string; grade: string; anyGrade: string; go: string };

const select = "min-h-12 w-full rounded-full bg-raised px-4 text-ink disabled:text-ink-muted";

/** The first action on the site: country, then grade, then that grade's courses. With nothing chosen it opens the catalogue. */
export function HeroPicker({ countries, labels, rtl }: { countries: Country[]; labels: Labels; rtl: boolean }) {
  const router = useRouter();
  const [code, setCode] = useState("");
  const [level, setLevel] = useState("");
  const grades = countries.find((c) => c.code === code)?.grades ?? [];
  const Arrow = rtl ? ArrowLeft : ArrowRight;

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        router.push(code ? `/courses/c/${code}${level ? `/${level}` : ""}` : "/courses");
      }}
      className="card grid w-full max-w-2xl grid-cols-2 gap-2 p-2 shadow-float sm:grid-cols-[1fr_1fr_auto] sm:rounded-full"
    >
      <label>
        <span className="sr-only">{labels.country}</span>
        <select
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setLevel("");
          }}
          className={select}
        >
          <option value="">{labels.country}</option>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        <span className="sr-only">{labels.grade}</span>
        <select value={level} onChange={(e) => setLevel(e.target.value)} disabled={grades.length === 0} className={select}>
          <option value="">{code ? labels.anyGrade : labels.grade}</option>
          {grades.map((g) => (
            <option key={g.level} value={g.level}>
              {g.name}
            </option>
          ))}
        </select>
      </label>
      <button className="btn btn-primary col-span-2 min-h-12 sm:col-span-1">
        {labels.go}
        <Arrow aria-hidden="true" className="size-4" strokeWidth={2.25} />
      </button>
    </form>
  );
}
