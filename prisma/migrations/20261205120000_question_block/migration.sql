-- CreateTable
CREATE TABLE "QuestionBlock" (
    "id" TEXT NOT NULL,
    "teacherId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QuestionBlock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "QuestionBlock_studentId_idx" ON "QuestionBlock"("studentId");

-- CreateIndex
CREATE UNIQUE INDEX "QuestionBlock_teacherId_studentId_key" ON "QuestionBlock"("teacherId", "studentId");

-- AddForeignKey
ALTER TABLE "QuestionBlock" ADD CONSTRAINT "QuestionBlock_teacherId_fkey" FOREIGN KEY ("teacherId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QuestionBlock" ADD CONSTRAINT "QuestionBlock_studentId_fkey" FOREIGN KEY ("studentId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

