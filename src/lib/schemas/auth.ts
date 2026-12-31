import { z } from "zod";
import { parseBirthDate } from "@/lib/age";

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

/**
 * A student needs a real birth date. Whether the age is allowed, and whether a guardian is needed, depends on the
 * country of the chosen grade, so the actions decide that (`studentAgeError` in lib/age).
 */
function studentRules(d: StudentFields, ctx: z.RefinementCtx) {
  if (!parseBirthDate(d.dateOfBirth)) ctx.addIssue({ code: "custom", path: ["dateOfBirth"], message: "invalid_birthdate" });
}

/**
 * Step one of a sign-up: a phone or an email, and a password. Everything else (name, role, grade, birth date, consent) is
 * asked right after by `completeProfileSchema`, and no other page opens until it is given.
 */
export const signUpSchema = z.discriminatedUnion("by", [
  z.object({ by: z.literal("phone"), phone: phoneSchema, password: passwordSchema }),
  z.object({ by: z.literal("email"), email: z.email().trim().toLowerCase(), password: passwordSchema }),
]);

export type SignInInput = z.infer<typeof signInSchema>;
export type SignUpInput = z.infer<typeof signUpSchema>;

/** `name` and `terms` are asked of a new account only; `email` is offered (never required) to one that has no address. */
export type ProfileNeed = { grade: boolean; dob: boolean; phone: boolean; name?: boolean; email?: boolean; terms?: boolean };
export type CompleteProfileInput = {
  name?: string;
  email?: string;
  phone?: string;
  gradeId?: string;
  countryId?: string;
  dateOfBirth?: string;
  guardianName?: string;
  guardianPhone?: string;
  guardianEmail?: string;
  guardianConsent: boolean;
};

const ignored = z.unknown().transform(() => undefined).optional();

/**
 * Fills what an account still lacks. A new account (password or Google) gives everything at once; an older one gives its
 * grade and birth date after sign-in and its phone at checkout. A field the person is not being asked for is ignored.
 */
export function completeProfileSchema(need: ProfileNeed) {
  return z
    .object({
      name: need.name ? z.string().trim().min(2).max(80) : ignored,
      email: need.email ? blankToUndefined(z.email().trim().toLowerCase().optional()) : ignored,
      acceptTerms: need.terms ? z.coerce.boolean().refine((v) => v, "terms_required") : ignored,
      phone: need.phone ? phoneSchema : ignored,
      gradeId: need.grade ? z.string().min(1) : ignored,
      countryId: need.grade ? z.string().min(1) : ignored,
      dateOfBirth: need.dob ? z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_birthdate") : ignored,
      guardianName: blankToUndefined(z.string().trim().min(2).max(80).optional()),
      guardianPhone: blankToUndefined(phoneSchema.optional()),
      guardianEmail: blankToUndefined(z.email().trim().toLowerCase().optional()),
      guardianConsent: z.coerce.boolean().default(false),
    })
    .superRefine((d, ctx) => {
      if (need.dob) studentRules(d as StudentFields, ctx);
    }) as unknown as z.ZodType<CompleteProfileInput>;
}

/** The last step of a phone sign-up: what a new account needs once WhatsApp has proved the number. */
export const otpFinishSchema = z
  .object({
    type: z.enum(["STUDENT", "PARENT"]).default("STUDENT"),
    name: z.string().trim().min(2).max(80),
    /// Optional here: the phone is the sign-in. An address is kept for receipts and reminders.
    email: z.union([z.literal(""), z.email().trim().toLowerCase()]).optional(),
    gradeId: z.string().optional(),
    countryId: z.string().optional(),
    dateOfBirth: blankToUndefined(z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_birthdate").optional()),
    guardianPhone: blankToUndefined(phoneSchema.optional()),
    guardianEmail: blankToUndefined(z.email().trim().toLowerCase().optional()),
    guardianName: blankToUndefined(z.string().trim().min(2).max(80).optional()),
    guardianConsent: z.coerce.boolean().default(false),
    acceptTerms: z.coerce.boolean().refine((v) => v, "terms_required"),
  })
  .refine((d) => d.type === "PARENT" || Boolean(d.gradeId && d.countryId), { path: ["gradeId"], message: "invalid_grade" })
  .superRefine((d, ctx) => {
    if (d.type === "PARENT") return;
    studentRules(d, ctx);
  });
