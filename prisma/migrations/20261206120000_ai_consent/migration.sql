-- Opt-in to AI features (Apple 5.1.2(i)): the user agrees that their text goes to Google Gemini. Additive only.
ALTER TABLE "User" ADD COLUMN "aiConsentAt" TIMESTAMP(3);
