import { z } from "zod";
import { ageOn, MINOR_AGE, parseBirthDate } from "@/lib/age";

// Local mobile formats of the seven catalog countries, stored as typed:
// Egypt 01[0125]+8; Saudi/UAE 05+8; Kuwait [569]+7; Qatar [3567]+7; Bahrain [36]+7; Oman [79]+7.
// Any other country can sign up with an international number starting +.
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^(01[0125]\d{8}|05\d{8}|[569]\d{7}|[3567]\d{7}|[36]\d{7}|[79]\d{7}|\+[1-9]\d{6,14})$/, "invalid_phone");

/** One rule for every place a password is created. bcrypt ignores bytes past 72, so longer is not safer. */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
export const passwordSchema = z.string().min(PASSWORD_MIN, "password_too_short").max(PASSWORD_MAX);

/** bcrypt work factor for every new hash. Old hashes keep the cost they were made with and still verify. */
export const BCRYPT_COST = 12;

// Students sign in with their mobile; staff accounts may use an email instead.
// Sign-in checks the credential, not the policy: an old account with a shorter password must still get in.
export const signInSchema = z.object({
  login: z.union([phoneSchema, z.email().trim().toLowerCase()]),
  password: z.string().min(1).max(PASSWORD_MAX),
});

/** A form sends "" for a box left empty; treat that as absent. */
const blankToUndefined = <T extends z.ZodType>(schema: T) => z.preprocess((v) => (v === "" ? undefined : v), schema);

type StudentFields = { dateOfBirth?: string; guardianConsent: boolean; guardianName?: string; guardianPhone?: string };

/** A student needs a real birth date; under 13 also brings a guardian's name, WhatsApp number and consent. */
function studentRules(d: StudentFields, ctx: z.RefinementCtx) {
  const dob = parseBirthDate(d.dateOfBirth);
  if (!dob) {
    ctx.addIssue({ code: "custom", path: ["dateOfBirth"], message: "invalid_birthdate" });
    return;
  }
  if (ageOn(dob) < MINOR_AGE && (!d.guardianConsent || !d.guardianName || !d.guardianPhone)) {
    ctx.addIssue({ code: "custom", path: ["guardianConsent"], message: "guardian_required" });
  }
}

export const signUpSchema = z
  .object({
    type: z.enum(["STUDENT", "PARENT"]).default("STUDENT"),
    /// Optional: the phone is the account. An address is kept for receipts and password reset.
    email: blankToUndefined(z.email().trim().toLowerCase().optional()),
    phone: phoneSchema,
    password: passwordSchema,
    name: z.string().trim().min(2).max(80),
    /// Required for a student, absent for a parent.
    gradeId: z.string().optional(),
    /// Required for a student. The action decides whether the account is a minor.
    dateOfBirth: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_birthdate").optional(),
    /// Required for a minor: the consent link goes to this WhatsApp number.
    guardianPhone: blankToUndefined(phoneSchema.optional()),
    /// Only used when WhatsApp is off, so the link still reaches someone.
    guardianEmail: blankToUndefined(z.email().trim().toLowerCase().optional()),
    /// A student joins with a guardian's consent; the model has no birth date, so every STUDENT is a minor.
    guardianName: z.string().trim().min(2).max(80).optional(),
    guardianConsent: z.coerce.boolean().default(false),
    /// The terms and privacy policy, ticked by the person creating the account. Kept as a timestamp on the user.
    acceptTerms: z.coerce.boolean().refine((v) => v, "terms_required"),
  })
  .refine((d) => d.type === "PARENT" || Boolean(d.gradeId), { path: ["gradeId"], message: "invalid_grade" })
  .superRefine((d, ctx) => {
    if (d.type === "PARENT") return;
    studentRules(d, ctx);
  });

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;

/** A Google sign-in creates the row; this fills the phone, grade and guardian fields. */
export const completeProfileSchema = z
  .object({
    phone: phoneSchema,
    gradeId: z.string().min(1),
    dateOfBirth: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_birthdate"),
    guardianName: z.string().trim().min(2).max(80).optional(),
    guardianPhone: blankToUndefined(phoneSchema.optional()),
    guardianEmail: blankToUndefined(z.email().trim().toLowerCase().optional()),
    guardianConsent: z.coerce.boolean().default(false),
    acceptTerms: z.coerce.boolean().refine((v) => v, "terms_required"),
  })
  .superRefine(studentRules);

/** A person with a grade already on file who only owes a phone number and/or the current terms. The action decides whether the tick is due. */
export const contactSchema = z.object({
  phone: phoneSchema,
  acceptTerms: z.coerce.boolean().default(false),
});

/** The last step of a phone sign-up: what a new account needs once WhatsApp has proved the number. */
export const otpFinishSchema = z
  .object({
    type: z.enum(["STUDENT", "PARENT"]).default("STUDENT"),
    name: z.string().trim().min(2).max(80),
    /// Optional here: the phone is the sign-in. An address is kept for receipts and reminders.
    email: z.union([z.literal(""), z.email().trim().toLowerCase()]).optional(),
    gradeId: z.string().optional(),
    dateOfBirth: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_birthdate").optional(),
    guardianPhone: blankToUndefined(phoneSchema.optional()),
    guardianEmail: blankToUndefined(z.email().trim().toLowerCase().optional()),
    guardianName: z.string().trim().min(2).max(80).optional(),
    guardianConsent: z.coerce.boolean().default(false),
    acceptTerms: z.coerce.boolean().refine((v) => v, "terms_required"),
  })
  .refine((d) => d.type === "PARENT" || Boolean(d.gradeId), { path: ["gradeId"], message: "invalid_grade" })
  .superRefine((d, ctx) => {
    if (d.type === "PARENT") return;
    studentRules(d, ctx);
  });
