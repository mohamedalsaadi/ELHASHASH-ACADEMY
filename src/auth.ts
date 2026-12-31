import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import MicrosoftEntraID from "next-auth/providers/microsoft-entra-id";
import { cookies } from "next/headers";
import { currentSrc, logEvent } from "@/lib/analytics";
import { logEvent as siteLog } from "@/lib/site-log";
import { logWarn } from "@/lib/log-error";
import bcrypt from "bcryptjs";
import { BCRYPT_COST, signInSchema } from "@/lib/schemas/auth";
import { findUserByPhone } from "@/lib/user-phone";
import { readProof } from "@/lib/otp";
import { isChild } from "@/lib/age";
import { randomUUID } from "node:crypto";
import { db } from "@/lib/db";
import { clientIp } from "@/lib/client-ip";
import { isLimited, recordAttempt } from "@/lib/rate-limit";
import type { Role } from "@/generated/prisma/client";

declare module "@auth/core/jwt" {
  interface JWT {
    checkedAt?: number;
    /// The user's passwordChangedAt when this token was issued, in ms. A different value now means the password changed.
    pwdAt?: number;
    /// The account's details are not given yet; src/middleware.ts reads this and leads every page to /complete-profile.
    pending?: boolean;
  }
}

declare module "next-auth" {
  interface User {
    role: Role;
    pwdAt?: number;
    pending?: boolean;
  }
  interface Session {
    user: { id: string; name: string; role: Role };
  }
}

// Credentials sign-in requires the JWT strategy; the token lives in an HttpOnly, SameSite=Lax cookie (Auth.js default).
// The role and id ride in the token, so the token is re-checked against the database at most every five minutes:
// a deleted account loses its session and a demoted one its old role within that window (requireStaff reads the
// database on every call, so staff pages and actions lose access at once). Seven days bounds an offline token.
/** How often a live session re-reads the user row. Tests set it to 0 so a reset lands on the next request. */
export const RECHECK_MS = Number(process.env.SESSION_RECHECK_MS ?? 5 * 60_000);

const SEVEN_DAYS = 7 * 24 * 60 * 60;

const NO_ACCOUNT_HASH = bcrypt.hashSync(randomUUID(), BCRYPT_COST);

/** An under-13 student signing in: there are no child accounts (a parent signs up instead). Shown instead of "wrong password". */
export class ChildAgeError extends CredentialsSignin {
  code = "child_age";
}

export const { handlers, auth, signIn, signOut, unstable_update: refreshSession } = NextAuth({
  session: { strategy: "jwt", maxAge: SEVEN_DAYS },
  pages: { signIn: "/signin" },
  // Auth.js sends any unexpected sign-in failure to its own "Server error" page and only prints the reason to the host log.
  // Keep the reason in the site log (type, the underlying error's name and code), minus wrong-password noise.
  logger: {
    error(e) {
      const type = (e as { type?: string }).type ?? e.name;
      if (type === "CredentialsSignin") return;
      const cause = (e as { cause?: { err?: Error } }).cause?.err ?? (e.cause as Error | undefined);
      const code = (cause as { code?: string } | undefined)?.code;
      void siteLog({ level: "ERROR", source: "auth.error", message: `${type}${cause ? ` / ${cause.name}${code ? ` ${code}` : ""}: ${cause.message.slice(0, 150)}` : ""}` });
    },
  },
  providers: [
    Credentials({
      credentials: { login: {}, password: {} },
      async authorize(raw, request) {
        const parsed = signInSchema.safeParse(raw);
        if (!parsed.success) return null;
        const { login } = parsed.data;
        // Two keys: one account cannot be hammered, and one host cannot spray many accounts.
        const ipKey = `login-ip:${clientIp(request.headers)}`;
        if (await isLimited(ipKey, 30, 15 * 60_000)) {
          await logWarn("auth.refused", "password sign-in refused: too many attempts from one address", { sample: 600_000 });
          return null;
        }
        // 10 wrong passwords per account per 15 minutes. The limit counts failures, not attempts:
        // refusing before the comparison let anyone lock a student out with ten guesses.
        const key = `login:${login}`;
        const user = login.includes("@")
          ? await db.user.findUnique({ where: { email: login } })
          : await findUserByPhone(login);
        // An erased account keeps its row for the money record but can never sign in again.
        if (user?.deletedAt) return null;
        // Compare against a throwaway hash when there is no account, so a missing login takes as long as a wrong password.
        const ok = (await bcrypt.compare(parsed.data.password, user?.passwordHash ?? NO_ACCOUNT_HASH)) && !!user;
        if (!ok || !user) {
          if (!(await isLimited(key, 10, 15 * 60_000))) await recordAttempt(key);
          await recordAttempt(ipKey);
          return null;
        }
        // Ten failures lock the account for the window even against the right password, so a many-host guesser cannot keep trying.
        if (await isLimited(key, 10, 15 * 60_000)) {
          await logWarn("auth.refused", "password sign-in refused: account locked after 10 wrong passwords", { sample: 600_000 });
          return null;
        }
        // Checked after the password, so a wrong guess never learns that an account belongs to a child.
        if (user.role === "STUDENT" && isChild(user.dateOfBirth)) throw new ChildAgeError();
        return { id: user.id, name: user.name, role: user.role, pwdAt: user.passwordChangedAt?.getTime() ?? 0, pending: user.profilePending };
      },
    }),
    // Phone sign-in: a server action has already checked the WhatsApp code and hands over a signed proof.
    // Staff stay on passwords, so a stolen phone number can never open an admin or teacher account.
    Credentials({
      id: "otp",
      credentials: { proof: {} },
      async authorize(raw) {
        const phone = typeof raw?.proof === "string" ? readProof(raw.proof) : null;
        if (!phone) return null;
        const user = await db.user.findUnique({ where: { phone } });
        if (user && (user.deletedAt || (user.role !== "STUDENT" && user.role !== "PARENT"))) {
          await logWarn("auth.refused", "phone sign-in refused: staff or erased account", { sample: 600_000 });
        }
        if (!user || user.deletedAt || (user.role !== "STUDENT" && user.role !== "PARENT")) return null;
        if (user.role === "STUDENT" && isChild(user.dateOfBirth)) throw new ChildAgeError();
        return { id: user.id, name: user.name, role: user.role, pwdAt: user.passwordChangedAt?.getTime() ?? 0, pending: user.profilePending };
      },
    }),
    // Google is added only when its OAuth client is configured. Existing accounts match by email;
    // a new Google user becomes a student and finishes phone, grade and guardian details first.
    ...(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET ? [Google] : []),
    // Same rule for Microsoft (personal, school and work accounts). It may create an account but never opens an existing one.
    ...(process.env.AUTH_MICROSOFT_ENTRA_ID_ID && process.env.AUTH_MICROSOFT_ENTRA_ID_SECRET ? [MicrosoftEntraID] : []),
  ],
  callbacks: {
    async signIn({ user, account, profile }) {
      const google = account?.provider === "google";
      if (!google && account?.provider !== "microsoft-entra-id") return true;
      // Linking by email is only safe when Google vouches for the address.
      if (google && profile?.email_verified !== true) {
        await logWarn("auth.refused", "Google sign-in refused: Google did not verify the email address", { sample: 600_000 });
        return false;
      }
      const email = (user.email ?? (profile as { preferred_username?: string } | undefined)?.preferred_username)?.trim().toLowerCase();
      if (!email?.includes("@")) {
        await logWarn("auth.refused", "social sign-in refused: the provider gave no email address", { sample: 600_000 });
        return false;
      }
      const existing = await db.user.findUnique({
        where: { email },
        select: { id: true, role: true, deletedAt: true, emailVerifiedAt: true, passwordChangedAt: true, profilePending: true },
      });
      if (existing) {
        if (existing.deletedAt) {
          await logWarn("auth.refused", "social sign-in refused: erased account", { sample: 600_000 });
          return false;
        }
        // Microsoft does not vouch for the address the way Google does (a work tenant can claim any email), so it never opens an account that already exists.
        if (!google) {
          await logWarn("auth.refused", "Microsoft sign-in refused: it never opens an existing account", { sample: 600_000 });
          return false;
        }
        // Staff keep password sign-in only: a Google account must never open an admin or teacher account.
        if (existing.role !== "STUDENT" && existing.role !== "PARENT") {
          await logWarn("auth.refused", "Google sign-in refused: staff accounts use a password", { sample: 600_000 });
          return false;
        }
        user.id = existing.id;
        user.role = existing.role;
        user.pwdAt = existing.passwordChangedAt?.getTime() ?? 0;
        user.pending = existing.profilePending;
        // Google proved the address, so an earlier unverified signup is now verified. Password signup never proved it, though,
        // so whoever made that row may be a squatter: drop their password, phone and guardian link. The new passwordChangedAt
        // ends their sessions at the next re-check and is this session's pwdAt too, or the owner's own token would die there.
        if (!existing.emailVerifiedAt) {
          const now = new Date();
          await db.$transaction([
            db.guardianConsent.deleteMany({ where: { studentId: existing.id } }),
            db.user.update({
              where: { id: existing.id },
              data: { emailVerifiedAt: now, passwordHash: await bcrypt.hash(randomUUID(), BCRYPT_COST), passwordChangedAt: now, phone: null },
            }),
          ]);
          user.pwdAt = now.getTime();
        }
        return true;
      }
      // A first Google sign-in creates the row. The random password keeps credentials login closed
      // until the student chooses a password, and the profile page fills phone, grade and consent.
      // The language of the page the visitor was on, else the one their browser gave Google, else Arabic.
      const page = (await cookies()).get("NEXT_LOCALE")?.value;
      const locale = page === "en" || page === "ar" ? page : String((profile as { locale?: string } | undefined)?.locale ?? "").startsWith("en") ? "en" : "ar";
      const created = await db.user.upsert({
        where: { email },
        create: {
          name: user.name?.trim() || email.split("@")[0] || "Student",
          email,
          role: "STUDENT",
          locale,
          passwordHash: await bcrypt.hash(randomUUID(), BCRYPT_COST),
          emailVerifiedAt: google ? new Date() : null,
          profilePending: true,
        },
        update: {},
      });
      await logEvent({ name: "signup_completed", userId: created.id, props: { role: "STUDENT", method: google ? "google" : "microsoft", src: await currentSrc() } });
      user.id = created.id;
      user.role = created.role;
      user.pwdAt = created.passwordChangedAt?.getTime() ?? 0;
      user.pending = created.profilePending;
      return true;
    },
    async jwt({ token, user, trigger }) {
      if (user) {
        token.sub = user.id;
        token.role = user.role;
        token.pwdAt = user.pwdAt ?? 0;
        token.pending = user.pending;
        token.checkedAt = Date.now();
        return token;
      }
      // "update" is refreshSession(): the profile form has just changed the row, so the token takes it now.
      if (trigger !== "update" && typeof token.checkedAt === "number" && Date.now() - token.checkedAt < RECHECK_MS) return token;
      const row = await db.user.findUnique({ where: { id: token.sub! }, select: { role: true, passwordChangedAt: true, deletedAt: true, profilePending: true } });
      if (!row || row.deletedAt) return null;
      // A reset or password change after this token was issued ends the session, at the next re-check.
      if ((row.passwordChangedAt?.getTime() ?? 0) !== (token.pwdAt ?? 0)) return null;
      token.role = row.role;
      token.pending = row.profilePending;
      token.checkedAt = Date.now();
      return token;
    },
    session({ session, token }) {
      session.user.id = token.sub!;
      session.user.role = token.role as Role;
      return session;
    },
  },
});
