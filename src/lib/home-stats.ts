import { unstable_cache } from "next/cache";
import { db } from "@/lib/db";

/** Real counts for the front door (website home and the apps' welcome). A count of zero is hidden by the caller. */
export type HomeCounts = { courses: number; lessons: number; subjects: number; teachers: number };

export async function loadHomeCounts(): Promise<HomeCounts> {
  const published = { published: true };
  const [courses, lessons, subjects, teachers] = await Promise.all([
    db.course.count({ where: published }),
    db.lesson.count({ where: { unit: { course: published } } }),
    db.subject.count({ where: { active: true, courses: { some: published } } }),
    db.user.count({ where: { courses: { some: published } } }),
  ]);
  return { courses, lessons, subjects, teachers };
}

/** Five-minute cache in production; in dev a cache hides the edits you are trying to see. */
export const getHomeCounts = process.env.NODE_ENV === "production" ? unstable_cache(loadHomeCounts, ["home-counts"], { revalidate: 300 }) : loadHomeCounts;

/** The non-zero counts in display order, keyed for the `home.legend.units.*` labels. */
export function visibleCounts(c: HomeCounts) {
  return (["courses", "lessons", "subjects", "teachers"] as const).map((key) => ({ key, value: c[key] })).filter((s) => s.value > 0);
}
