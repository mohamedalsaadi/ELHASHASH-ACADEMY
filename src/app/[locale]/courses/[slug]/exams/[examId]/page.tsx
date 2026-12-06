import { pick } from "@/lib/content";
import { pageMetadata } from "@/lib/seo";
import { notFound, redirect } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { auth } from "@/auth";
import { PageHeader } from "@/components/ui/PageHeader";
import { StatusChip } from "@/components/ui/StatusChip";
import { hasPlan } from "@/lib/assignments";
import { grantsFor, isCourseStaff } from "@/lib/catalog";
import { db } from "@/lib/db";
import { shuffled } from "@/lib/exams";
import { startExam } from "../actions";
import { QuestionPages } from "@/components/QuestionPages";
import { AiConsentCard, needsAiConsent } from "@/components/AiConsentCard";
import { ExamForm } from "../ExamForm";

export const dynamic = "force-dynamic";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageMetadata(params, "/courses", "exam", { key: "result", noindex: true });
}

export default async function ExamPage({ params }: { params: Promise<{ locale: string; slug: string; examId: string }> }) {
  const { locale, slug, examId } = await params;
  setRequestLocale(locale);
  const session = await auth();
  if (!session?.user) redirect(`/${locale}/signin?next=${encodeURIComponent(`/${locale}/courses/${slug}/exams/${examId}`)}`);

  const t = await getTranslations("exam");
  const tp = await getTranslations("practice");
  const ar = locale === "ar";

  const paper = await db.examPaper.findUnique({
    where: { id: examId, published: true },
    select: {
      id: true,
      title: true,
      durationMin: true,
      maxAttempts: true,
      course: { select: { id: true, slug: true, titleAr: true, titleEn: true, instructorId: true, aiGrading: true } },
      items: {
        orderBy: { order: "asc" },
        select: { item: { select: { id: true, kind: true, prompt: true, marks: true, answer: true, explanation: true, media: true, choices: { orderBy: { order: "asc" }, select: { id: true, label: true } } } } },
      },
      attempts: {
        where: { userId: session.user.id },
        orderBy: { startedAt: "desc" },
        take: 1,
        select: {
          id: true,
          status: true,
          marks: true,
          maxMarks: true,
          expiresAt: true,
          answers: { select: { itemId: true, correct: true, marks: true, text: true, choiceIds: true, choice: { select: { label: true } } } },
        },
      },
    },
  });
  if (!paper || paper.course.slug !== slug) notFound();

  // An exam is course-level work. It opens for the course's staff, for a student with a plan that is
  // running now, and — for a student who already sat it — so their own result is never taken away
  // when a plan expires. Starting a new attempt is gated separately in startExam.
  const alreadySat = paper.attempts.length > 0;
  if (!alreadySat && !isCourseStaff(session.user, paper.course)) {
    const grants = await grantsFor(session.user.id, paper.course.id);
    if (!hasPlan(grants, new Date())) redirect(`/${locale}/courses/${slug}#packages`);
  }

  const used = await db.examAttempt.count({ where: { paperId: paper.id, userId: session.user.id } });
  const canRetake = used < paper.maxAttempts;
  const attempt = paper.attempts[0];
  const items = paper.items.map((i) => i.item);

  if (attempt?.status === "IN_PROGRESS") {
    return (
      <main className="mx-auto grid max-w-3xl gap-6 px-4 py-12">
        <PageHeader
          back={{ href: `/courses/${slug}/exams`, label: t("title") }}
          eyebrow={pick(ar, paper.course.titleAr, paper.course.titleEn)}
          title={<span dir="auto">{paper.title}</span>}
        />
        {paper.course.aiGrading && (await needsAiConsent(session.user.id)) && <AiConsentCard purpose="grading" />}
        <ExamForm
          attemptId={attempt.id}
          expiresAt={attempt.expiresAt.toISOString()}
          items={shuffled(items, attempt.id).map((q) => ({ id: q.id, kind: q.kind, prompt: q.prompt, marks: q.marks, choices: shuffled(q.choices, `${attempt.id}:${q.id}`), mediaCount: q.media.length }))}
          labels={{
            submit: t("submit"),
            yourAnswer: t("written"),
            invalid: t("invalid"),
            closed: t("noAccess"),
            limited: t("invalid"),
            timeLeft: t("timeLeft"),
            timeUp: t("timeUp"),
            pictureAlt: tp("pictureAlt"),
            pickAll: tp("pickAll"),
          }}
        />
      </main>
    );
  }

  if (!attempt) {
    return (
      <main className="mx-auto grid max-w-3xl gap-6 px-4 py-12">
        <PageHeader back={{ href: `/courses/${slug}/exams`, label: t("title") }} title={<span dir="auto">{paper.title}</span>} />
        <form action={startExam}>
          <input type="hidden" name="paperId" value={paper.id} />
          <button className="btn btn-primary px-4 py-2 text-small">{t("start")}</button>
        </form>
      </main>
    );
  }

  const answered = new Map(attempt.answers.map((a) => [a.itemId, a]));

  return (
    <main className="mx-auto grid max-w-3xl gap-6 px-4 py-12">
      <PageHeader
        back={{ href: `/courses/${slug}/exams`, label: t("title") }}
        eyebrow={pick(ar, paper.course.titleAr, paper.course.titleEn)}
        title={<span dir="auto">{paper.title}</span>}
        meta={
          <span className="num inline-flex flex-wrap items-center gap-2">
            {attempt.marks ?? "—"} / {attempt.maxMarks} · {t("attemptsUsed", { used, max: paper.maxAttempts })}
            {/* The summit point: full marks on a graded paper. */}
            {attempt.status === "GRADED" && attempt.maxMarks > 0 && attempt.marks === attempt.maxMarks && (
              <span aria-hidden="true" className="size-2 rounded-full bg-summit" />
            )}
          </span>
        }
        actions={
          canRetake ? (
            <form action={startExam}>
              <input type="hidden" name="paperId" value={paper.id} />
              <button className="btn btn-outline px-4 py-2 text-small">{t("takeAgain")}</button>
            </form>
          ) : (
            <span className="text-small text-ink-muted">{t("noAttempts")}</span>
          )
        }
      />

      <StatusChip tone={attempt.status === "GRADED" ? "active" : "expiring"}>
        {attempt.status === "GRADED" ? t("graded") : t("waiting")}
      </StatusChip>

      <ul className="grid gap-3">
        {items.map((item, i) => {
          const ans = answered.get(item.id);
          const pending = item.kind === "WRITTEN" && (ans?.marks ?? null) === null;
          return (
            <li key={item.id} className="grid gap-1 card p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <span className="font-semibold" dir="auto">
                  <span className="num text-ink-muted">{i + 1}. </span>
                  {item.prompt}
                </span>
                <StatusChip tone={pending ? "neutral" : ans?.correct ? "active" : "expired"}>
                  {pending ? t("waiting") : `${ans?.marks ?? 0} / ${item.marks}`}
                </StatusChip>
              </div>
              {ans?.text && <p className="text-small text-ink-muted whitespace-pre-line break-words" dir="auto">{ans.text}</p>}
              <QuestionPages itemId={item.id} count={item.media.length} label={tp("pictureAlt")} />
              {ans?.choice && <p className="text-small text-ink-muted" dir="auto">{ans.choice.label}</p>}
              {item.kind === "MULTI" && ans && ans.choiceIds.length > 0 && (
                <p className="text-small text-ink-muted" dir="auto">{item.choices.filter((c) => ans.choiceIds.includes(c.id)).map((c) => c.label).join(" · ")}</p>
              )}
              {/* The key stays hidden while a retake is left, or the second attempt is just copying it. */}
              {!pending && !ans?.correct && item.answer && !canRetake && (
                <p className="text-small text-up" dir="auto">{item.answer}</p>
              )}
              {item.explanation && !pending && <p className="text-small text-ink-muted" dir="auto">{item.explanation}</p>}
            </li>
          );
        })}
      </ul>
    </main>
  );
}
