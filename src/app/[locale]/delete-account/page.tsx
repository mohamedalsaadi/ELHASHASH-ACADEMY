import { setRequestLocale } from "next-intl/server";
import { LegalPage, Mail, type Section } from "@/components/LegalPage";
import { Link } from "@/i18n/navigation";
import { alternates } from "@/lib/seo";

// Public: the account deletion URL the Google Play listing points at, so it must open without signing in.
export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return params.then(({ locale }) => ({ title: locale === "ar" ? "حذف الحساب" : "Delete your account", alternates: alternates(locale, "/delete-account") }));
}

const ar: Section[] = [
  {
    h: "من التطبيق أو الموقع",
    body: (
      <ol>
        <li>سجّل الدخول في تطبيق ذروة أو على الموقع.</li>
        <li>افتح <Link href="/account">حسابي</Link> وانزل إلى قسم «حذف الحساب».</li>
        <li>أكّد بكلمة المرور أو برمز واتساب يصل إلى رقمك، ثم اضغط «احذف حسابي».</li>
      </ol>
    ),
  },
  {
    h: "ما يُحذف وما يبقى",
    body: (
      <p>
        يُحذف الحساب فورًا ولا يمكن التراجع: الاسم ورقم الهاتف والبريد، والتقدم في الدروس، والأسئلة والإجابات، والواجبات والاختبارات،
        والتقييمات، والإشعارات، وربط ولي الأمر. تبقى إيصالات الدفع لأن القانون والمحاسبة يفرضان الاحتفاظ بها، بعد إزالة اسمك منها.
      </p>
    ),
  },
  {
    h: "المدرّسون",
    body: (
      <p>
        يضغط المدرّس «اطلب حذف الحساب» في صفحة <Link href="/account">حسابي</Link>. نسوّي الدورات والمستحقات ثم نحذف الحساب
        خلال 30 يومًا ونخبرك بذلك.
      </p>
    ),
  },
  {
    h: "إن لم تستطع تسجيل الدخول",
    body: (
      <p>
        أرسل طلبًا من <Link href="/contact">صفحة التواصل</Link> واختر موضوع «طلب خصوصية»، واكتب رقم الهاتف أو البريد المسجّل في
        الحساب، أو راسلنا على <Mail />. نتحقق أن الحساب لك ثم نحذفه خلال 30 يومًا.
      </p>
    ),
  },
];

const en: Section[] = [
  {
    h: "In the app or on the website",
    body: (
      <ol>
        <li>Sign in to the Dhirwa app or the website.</li>
        <li>Open <Link href="/account">Account</Link> and scroll to the “Delete account” section.</li>
        <li>Confirm with your password or a WhatsApp code sent to your number, then tap “Delete my account”.</li>
      </ol>
    ),
  },
  {
    h: "What is deleted and what is kept",
    body: (
      <p>
        The account is deleted at once and this cannot be undone: your name, phone number and email, lesson progress, questions
        and answers, homework and exams, reviews, notifications and parent links. Payment receipts are kept because the law and
        accounting require it, with your name removed.
      </p>
    ),
  },
  {
    h: "Teachers",
    body: (
      <p>
        Teachers tap “Request account deletion” on the <Link href="/account">Account</Link> page. We settle the courses and
        payouts, then delete the account within 30 days and tell you when it is done.
      </p>
    ),
  },
  {
    h: "If you cannot sign in",
    body: (
      <p>
        Send a request from the <Link href="/contact">contact page</Link> with the “Privacy request” topic and the phone number
        or email on the account, or write to <Mail />. We check that the account is yours, then delete it within 30 days.
      </p>
    ),
  },
];

export default async function DeleteAccountPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const isAr = locale === "ar";
  return <LegalPage locale={locale} title={isAr ? "حذف الحساب" : "Delete your account"} sections={isAr ? ar : en} />;
}
