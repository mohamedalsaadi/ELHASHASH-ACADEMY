// A child under 13 has no account of their own: the parent buys on the parent's account and the child studies from it
// (owner decision 2026-12-05). So a parent holding a plan opens lessons, homework and exams like a student, and nothing
// they did not buy.
import { randomUUID } from "node:crypto";
import { test, expect, signInAs } from "./fixtures";
import { courseIdOf, examOf, freshParent, grantCourse, lessonsOf, sql } from "./db";
import { PERSONAS } from "./personas";

const COURSE = "ae-12-math-e2e";
const LESSONS = "eg-12-math"; // the seeded course with a free and a paid unit

test("a parent learns on the courses bought on their own account, and only those", async ({ page, loc }) => {
  const parent = await freshParent(`learns-${loc}-${test.info().project.name}`);
  const courseId = await courseIdOf(COURSE);
  await grantCourse(parent.id, courseId);
  const teacher = (await sql<{ id: string }>(`SELECT id FROM "User" WHERE phone = $1`, [PERSONAS.teacherAe.phone]))[0];
  const quiz = randomUUID();
  await sql(`INSERT INTO "Assignment" (id, "courseId", "createdById", kind, title, "linkUrl", "updatedAt") VALUES ($1,$2,$3,'QUIZ',$4,$5, now())`, [
    quiz, courseId, teacher.id, `E2E parent quiz ${loc}`, "https://docs.google.com/forms/d/e/e2e-parent/viewform",
  ]);
  await signInAs(page, loc, parent.phone);

  // The parent's home lists the course under "My courses".
  await page.goto(`/${loc}/parent`);
  await expect(page.locator(`main a[href$="/courses/${COURSE}"]`)).toBeVisible();

  await page.goto(`/${loc}/courses/${COURSE}/assignments/${quiz}`);
  await expect(page.locator(`a[href="/api/out/${quiz}"]`)).toBeVisible();

  const paperId = await examOf(COURSE);
  await page.goto(`/${loc}/courses/${COURSE}/exams/${paperId}`);
  await expect(page).toHaveURL(new RegExp(`/exams/${paperId}`));
  await expect(page.locator("main")).toContainText("E2E exam");

  // A course the parent did not buy stays closed, and opens once it is bought.
  const { paid, courseId: lessonsCourse } = await lessonsOf(LESSONS);
  await page.goto(`/${loc}/courses/${LESSONS}/lessons/${paid}`);
  await page.waitForURL(new RegExp(`/courses/${LESSONS}(#packages)?$`));
  await grantCourse(parent.id, lessonsCourse);
  await page.goto(`/${loc}/courses/${LESSONS}/lessons/${paid}`);
  await expect(page).toHaveURL(new RegExp(`/lessons/${paid}`));
  await expect(page.locator("main h1")).toBeVisible();
});
