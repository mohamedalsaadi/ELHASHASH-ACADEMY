// Direct SQL access to the throwaway e2e database, for rows the app only creates by email. Plain `pg`, because
// Playwright's loader cannot import the generated Prisma client (it uses import.meta).
import bcrypt from "bcryptjs";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import pg from "pg";
import { PASSWORD } from "./personas";

const url = process.env.DATABASE_URL ?? "";
if (!url.includes("@localhost:54329/dhirwa_e2e")) throw new Error("e2e db helper runs only on the throwaway e2e database");

export async function sql<T = unknown>(text: string, params: unknown[] = []) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    return (await c.query(text, params)).rows as T[];
  } finally {
    await c.end();
  }
}

/** A course id by slug, for grants that do not need the lesson layout. */
export async function courseIdOf(slug: string) {
  const rows = await sql<{ id: string }>(`SELECT id FROM "Course" WHERE slug = $1`, [slug]);
  return rows[0].id;
}

/** The seeded published exam paper of a course. */
export async function examOf(courseSlug: string) {
  const rows = await sql<{ id: string }>(
    `SELECT p.id FROM "ExamPaper" p JOIN "Course" c ON c.id = p."courseId" WHERE c.slug = $1 AND p.published = true LIMIT 1`,
    [courseSlug],
  );
  return rows[0].id;
}

/** A fresh student with an email, plus a valid password-reset token for it (the raw value the email would carry). */
export async function userWithResetToken(tag: string) {
  const id = randomUUID();
  const phone = `05${String(Date.now()).slice(-8)}`;
  await sql(`INSERT INTO "User" (id, name, phone, email, "passwordHash", role, locale, "termsAcceptedAt") VALUES ($1,$2,$3,$4,$5,'STUDENT','ar', now())`, [
    id, `E2E Reset ${tag}`, phone, `reset-${Date.now()}@example.test`, await bcrypt.hash(PASSWORD, 10),
  ]);
  const raw = randomBytes(32).toString("base64url");
  await sql(`INSERT INTO "Token" (id, "userId", kind, "tokenHash", "expiresAt") VALUES ($1,$2,'RESET',$3,(now() at time zone 'utc') + interval '30 minutes')`, [
    randomUUID(), id, createHash("sha256").update(raw).digest("hex"),
  ]);
  return { phone, raw };
}

/** A fresh student with no purchases. */
export async function freshStudent(tag: string) {
  const id = randomUUID();
  const phone = `05${String(Date.now()).slice(-8)}`;
  await sql(`INSERT INTO "User" (id, name, phone, "passwordHash", role, locale, "termsAcceptedAt") VALUES ($1,$2,$3,$4,'STUDENT','ar', now())`, [
    id, `E2E ${tag}`, phone, await bcrypt.hash(PASSWORD, 10),
  ]);
  return { id, phone };
}

/** Lesson ids of a seeded course: one in the free unit, one in a paid unit. */
export async function lessonsOf(courseSlug: string) {
  const rows = await sql<{ id: string; isFree: boolean; courseId: string }>(
    `SELECT l.id, u."isFree", c.id AS "courseId" FROM "Lesson" l JOIN "Unit" u ON u.id = l."unitId" JOIN "Course" c ON c.id = u."courseId"
     WHERE c.slug = $1 AND l."order" = 1 ORDER BY u."order"`,
    [courseSlug],
  );
  return { free: rows.find((r) => r.isFree)!.id, paid: rows.find((r) => !r.isFree)!.id, courseId: rows[0].courseId };
}

/** The seeded live sessions of a course: the one still running, and the cancelled one. */
export async function liveOf(courseSlug: string) {
  const rows = await sql<{ id: string; cancelledAt: string | null }>(
    `SELECT s.id, s."cancelledAt" FROM "LiveSession" s JOIN "Course" c ON c.id = s."courseId" WHERE c.slug = $1`,
    [courseSlug],
  );
  return { live: rows.find((r) => !r.cancelledAt)!.id, cancelled: rows.find((r) => r.cancelledAt)!.id };
}

/** Records guardian consent for a student, as the linked parent would. The parent acting verifies it. */
export async function consentLive(studentPhone: string) {
  await sql(
    `INSERT INTO "GuardianConsent" ("studentId","parentId","guardianName","rulesVersion","verifiedAt")
     SELECT s.id, p.id, p.name, 'e2e', now() FROM "User" s, "User" p
     WHERE s.phone = $1 AND p.role = 'PARENT'
     LIMIT 1
     ON CONFLICT ("studentId") DO UPDATE SET "verifiedAt" = now()`,
    [studentPhone],
  );
}

export async function clearConsent(studentPhone: string) {
  await sql(`DELETE FROM "GuardianConsent" WHERE "studentId" = (SELECT id FROM "User" WHERE phone = $1)`, [studentPhone]);
}

/** oneDevice binds an account to one browser fingerprint; a fresh browser context has to be allowed to claim it. */
export async function clearDevice(studentPhone: string) {
  await sql(`DELETE FROM "DeviceSession" WHERE "userId" = (SELECT id FROM "User" WHERE phone = $1)`, [studentPhone]);
}

export async function setLiveApproved(phone: string, on: boolean) {
  await sql(`UPDATE "User" SET "liveApproved" = $2 WHERE phone = $1`, [phone, on]);
}

/** Marks a lesson finished, so the post-lesson confidence row appears. */
export async function completeLesson(userId: string, lessonId: string) {
  await sql(
    `INSERT INTO "LessonView" ("userId","lessonId","completedAt","lastSeenAt")
     VALUES ($1,$2,(now() at time zone 'utc'),(now() at time zone 'utc'))
     ON CONFLICT ("userId","lessonId") DO UPDATE SET "completedAt" = (now() at time zone 'utc')`,
    [userId, lessonId],
  );
}

/** A whole-course grant that starts in the future, for testing "not yet" versus "running". */
export async function grantCourseFrom(userId: string, courseId: string, daysFromNow: number) {
  await sql(
    `INSERT INTO "Entitlement" (id, "userId", "courseId", "accessType", "startsAt", "endsAt")
     VALUES ($1,$2,$3,'SEMESTER',(now() at time zone 'utc') + ($4 || ' days')::interval,(now() at time zone 'utc') + interval '1 year')`,
    [randomUUID(), userId, courseId, String(daysFromNow)],
  );
}

/** A whole-course grant that ended yesterday. */
export async function grantExpired(userId: string, courseId: string) {
  await sql(
    `INSERT INTO "Entitlement" (id, "userId", "courseId", "accessType", "startsAt", "endsAt")
     VALUES ($1,$2,$3,'SEMESTER',(now() at time zone 'utc') - interval '60 days',(now() at time zone 'utc') - interval '1 day')`,
    [randomUUID(), userId, courseId],
  );
}

/** A finished attempt, as if the student sat the paper while their plan was running. */
export async function sitExam(userId: string, paperId: string) {
  await sql(
    `INSERT INTO "ExamAttempt" (id,"paperId","userId","startedAt","expiresAt",status,"maxMarks")
     VALUES ($1,$2,$3,(now() at time zone 'utc') - interval '2 days',(now() at time zone 'utc') - interval '2 days','GRADED',1)`,
    [randomUUID(), paperId, userId],
  );
}

export async function grantCourse(userId: string, courseId: string) {  await sql(`INSERT INTO "Entitlement" (id, "userId", "courseId", "accessType", "startsAt", "endsAt") VALUES ($1,$2,$3,'YEARLY',(now() at time zone 'utc') - interval '1 minute',(now() at time zone 'utc') + interval '1 year')`, [
    randomUUID(), userId, courseId,
  ]);
}

/** A fresh parent account, so the link rate-limit counter starts empty. */
export async function freshParent(tag: string) {
  const id = randomUUID();
  const phone = `05${String(Date.now()).slice(-6)}${String(Math.floor(Math.random() * 100)).padStart(2, "0")}`;
  await sql(`INSERT INTO "User" (id, name, phone, "passwordHash", role, locale, "termsAcceptedAt") VALUES ($1,$2,$3,$4,'PARENT','ar', now())`, [
    id, `E2E Parent ${tag}`, phone, await bcrypt.hash(PASSWORD, 10),
  ]);
  return { id, phone };
}

/** Writes the code a student's account page would show, hashed the way the app hashes it. */
export async function setParentCode(studentId: string, code: string) {
  const hash = createHash("sha256").update(code).digest("hex");
  await sql(
    `INSERT INTO "ParentCode" ("studentId","codeHash","expiresAt") VALUES ($1,$2,(now() at time zone 'utc') + interval '15 minutes')
     ON CONFLICT ("studentId") DO UPDATE SET "codeHash" = EXCLUDED."codeHash", "expiresAt" = EXCLUDED."expiresAt"`,
    [studentId, hash],
  );
}

export async function parentLinkExists(parentId: string, studentId: string) {
  const rows = await sql(`SELECT 1 FROM "ParentLink" WHERE "parentId" = $1 AND "studentId" = $2`, [parentId, studentId]);
  return rows.length > 0;
}

/** Homework of teacherAe's course with this student's answer in it. The course goes to the student; delete the row afterwards. */
export async function handedIn(studentId: string, courseId: string, status: "SUBMITTED" | "RETURNED") {
  await grantCourse(studentId, courseId);
  const id = randomUUID();
  await sql(
    `INSERT INTO "Assignment" (id, "courseId", title, instructions, "maxScore", "dueAt", "createdById", "updatedAt")
     SELECT $1, id, 'Flow homework', 'Do it', 10, (now() at time zone 'utc') + interval '2 days', "instructorId", now() FROM "Course" WHERE id = $2`,
    [id, courseId],
  );
  await sql(`INSERT INTO "Submission" (id, "assignmentId", "studentId", text, status, "updatedAt") VALUES ($1, $2, $3, 'My first answer', $4::"SubmissionStatus", now())`, [randomUUID(), id, studentId, status]);
  return id;
}
