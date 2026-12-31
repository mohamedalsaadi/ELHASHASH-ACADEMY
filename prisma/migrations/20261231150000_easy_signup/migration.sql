-- Additive only.
-- A new account is made with a phone or an email and a password (or Google); the rest is asked right after, and until it is
-- given every page leads back to that form. Existing accounts are false, so they are never stopped.
ALTER TABLE "User" ADD COLUMN "profilePending" BOOLEAN NOT NULL DEFAULT false;

-- Students waiting for a course in a subject of their grade ("Tell me when it opens").
CREATE TABLE "SubjectInterest" (
    "userId" TEXT NOT NULL,
    "gradeId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SubjectInterest_pkey" PRIMARY KEY ("userId","gradeId","subjectId")
);
CREATE INDEX "SubjectInterest_gradeId_subjectId_idx" ON "SubjectInterest"("gradeId", "subjectId");
ALTER TABLE "SubjectInterest" ADD CONSTRAINT "SubjectInterest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubjectInterest" ADD CONSTRAINT "SubjectInterest_gradeId_fkey" FOREIGN KEY ("gradeId") REFERENCES "Grade"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "SubjectInterest" ADD CONSTRAINT "SubjectInterest_subjectId_fkey" FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE CASCADE ON UPDATE CASCADE;
