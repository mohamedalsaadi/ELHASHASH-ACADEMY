import { setRequestLocale } from "next-intl/server";
import { LegalPage, Mail, type Section } from "@/components/LegalPage";
import { SellerLine } from "@/components/SellerLine";
import { Link } from "@/i18n/navigation";
import { TERMS_VERSION } from "@/lib/legal";
import { alternates } from "@/lib/seo";

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return params.then(({ locale }) => ({ title: locale === "ar" ? "الشروط والأحكام" : "Terms of use", alternates: alternates(locale, "/terms") }));
}

const ar: Section[] = [
  {
    h: "من نحن",
    body: (
      <>
        <p>
          ذروة (Dhirwa) منصة تعليمية في الإمارات العربية المتحدة تقدم شروحات فيديو للمناهج الدراسية. باستخدامك للموقع أو شرائك
          لأي باقة فأنت توافق على هذه الشروط. للتواصل: <Mail />.
        </p>
        <SellerLine locale="ar" />
      </>
    ),
  },
  {
    h: "حسابك",
    body: (
      <ul>
        <li>الحساب شخصي لطالب واحد، ويجب أن تكون بياناتك صحيحة.</li>
        <li>يمكن مشاهدة الفيديوهات على جهاز واحد في نفس الوقت. التشغيل على جهاز جديد يوقف الجهاز السابق.</li>
        <li>أنت مسؤول عن سرية كلمة المرور. حسابات الطلاب لمن هم في عمر 13 عامًا فأكثر؛ من هم دون 13 يدرسون من حساب ولي الأمر فقط. وإذا اشترط قانون بلدك موافقة ولي الأمر لعمرك (في مصر دون 15، وفي السعودية وبقية دول الخليج دون 18) فيجب أن يوافق قبل الشراء. لا يجوز مشاهدة دروس الطالب من جهازين أو شبكتين في الوقت نفسه، وقد نحدّ عدد مرات التشغيل وعناوين IP لمنع مشاركة الحسابات.</li>
      </ul>
    ),
  },
  {
    h: "رقم الهاتف والرسائل الترويجية",
    body: (
      <ul>
        <li>رقم هاتفك هو حسابك في ذروة: تسجّل به وتدخل به، والبريد الإلكتروني اختياري. يجب أن يكون الرقم رقمك أو رقم ولي أمرك، وأن يبقى صحيحًا.</li>
        <li>بموافقتك على هذه الشروط تسمح لذروة بأن ترسل إلى رقمك رسائل ترويجية على واتساب، مثل العروض والخصومات والدورات الجديدة والحصص المباشرة. وتصلك أيضًا رسائل الخدمة (رمز الدخول، التأكيدات، التنبيهات) وهي ليست ترويجية.</li>
        <li>يمكنك إيقاف الرسائل الترويجية في أي وقت بالرد على الرسالة بكلمة «إيقاف» أو بمراسلتنا على <Mail />، ولا يؤثر ذلك على حسابك أو اشتراكك. لا نبيع رقمك ولا نشاركه مع جهات إعلانية.</li>
      </ul>
    ),
  },
  {
    h: "الباقات والدفع",
    body: (
      <ul>
        <li>
          الأسعار بعملة بلدك كما تظهر في صفحة الدفع (سبع عملات: الجنيه المصري، الريال السعودي، الدرهم الإماراتي، الدينار
          الكويتي، الريال القطري، الدينار البحريني، الريال العماني). الدفع عبر Ziina بالبطاقة أو Apple Pay أو Google Pay. لا نحتفظ ببيانات بطاقتك.
        </li>
        <li>كل باقة تفتح مادة محددة حتى تاريخ الانتهاء المكتوب عند الشراء (فصل دراسي، سنة كاملة، أو مراجعة نهائية).</li>
        <li>
          الباقات رقمية وتُفتح فور الدفع، وحالات الاسترداد وحقوقك القانونية في <Link href="/refund">سياسة الاسترداد</Link>.
        </li>
      </ul>
    ),
  },
  {
    h: "الشراء داخل تطبيقات ذروة",
    body: (
      <ul>
        <li>
          في تطبيقي الآيفون والأندرويد تشتري عبر Apple (متجر App Store) أو Google (متجر Google Play) بالسعر الظاهر في
          التطبيق. المتجر هو من يخصم المبلغ ويصدر إيصالك ويتولى ضريبة القيمة المضافة، وتنطبق شروطه على عملية الدفع.
        </li>
        <li>
          المحتوى رقمي ويُفتح لحظة تأكيد الدفع، فتبدأ استخدامه فورًا. طلبات استرداد مبلغ الشراء من التطبيق تُقدَّم إلى Apple
          أو Google وهما من يقرران فيها. إذا قُبل الاسترداد ينتهي الوصول الذي دُفع مقابله.
        </li>
        <li>
          توافق على أنه عند طلبك استرداد المبلغ من Apple يجوز لذروة أن تخبر Apple بمقدار ما استخدمته من الشراء (مثل الدروس
          التي شاهدتها والوقت الذي قضيته) ليكون قرارها عادلًا. وبعد تكرار الاسترداد قد نوقف الشراء داخل التطبيق لهذا الحساب.
        </li>
      </ul>
    ),
  },
  {
    h: "استخدام المحتوى",
    body: (
      <p>
        تحصل على حق شخصي غير قابل للتحويل لمشاهدة المحتوى للدراسة فقط. يُمنع تسجيل الفيديوهات أو تنزيلها أو نسخها أو بيعها
        أو نشرها أو مشاركة الحساب. الفيديوهات تحمل علامة مائية باسمك، ويحق لنا إيقاف أي حساب يخالف ذلك دون رد المبلغ.
      </p>
    ),
  },
  {
    h: "التواصل داخل المنصة",
    body: (
      <p>
        الأسئلة والإجابات وأسماء الحسابات والدردشة داخل الحصص المباشرة للتواصل التعليمي فقط. لا تشارك أرقام الهواتف أو روابط
        واتساب أو تيليجرام أو حسابات التواصل الاجتماعي. قد نخفي هذه البيانات تلقائيًا، والقنوات الرسمية للتواصل هي المذكورة في
        صفحة <Link href="/contact">تواصل معنا</Link>.
      </p>
    ),
  },
  {
    h: "المحتوى والخدمة",
    body: (
      <p>
        نعمل على تحديث المحتوى وتحسينه، وقد نعدّل ترتيب الدروس أو نضيف إليها. نسعى لأن يكون الموقع متاحًا دائمًا، لكن قد
        يتوقف أحيانًا للصيانة أو لأسباب خارجة عن إرادتنا. الشرح يساعدك على الاستعداد ولا يضمن درجة معينة في الامتحان.
      </p>
    ),
  },
  {
    h: "حدود المسؤولية",
    body: <p>في جميع الأحوال لا تتجاوز مسؤوليتنا تجاهك المبلغ الذي دفعته مقابل الباقة المعنية.</p>,
  },
  {
    h: "القانون والتعديلات",
    body: (
      <p>
        تخضع هذه الشروط لقوانين دولة الإمارات العربية المتحدة. قد نحدّث الشروط، وننشر التاريخ الجديد في أعلى هذه الصفحة،
        واستمرارك في استخدام الموقع بعد التحديث يعني موافقتك عليه.
      </p>
    ),
  },
  {
    h: "محتوى المدرّس وعملك",
    body: (
      <>
        <p>
          يبقى المحتوى الذي ينشره المدرّس ملكًا له، ويمنحنا ترخيصًا لعرضه وبثّه وترجمته داخل المنصة حتى يحذفه أو يغادر.
          وتبقى إجاباتك وواجباتك ملكًا لك، وتمنحنا ترخيصًا لتخزينها وتصحيحها وعرضها لك ولولي أمرك المرتبط بحسابك فقط.
        </p>
        <p>لا نسجّل الحصص المباشرة. إن سجّلها المدرّس أو أي مشارك فيلزمه إبلاغنا وموافقة أولياء أمور الطلاب قبل ذلك.</p>
      </>
    ),
  },
  {
    h: "الميزات المدعومة بالذكاء الاصطناعي",
    body: (
      <p>
        قد يقترح الذكاء الاصطناعي درجة أو ردًّا مساعدًا. القرار النهائي للمدرّس أو لفريق الدعم، وقد يكون الاقتراح خاطئًا،
        ولا يُعد نصيحة دراسية. لا تُستخدم إجابات الطالب في تدريب نماذج خارجية.
      </p>
    ),
  },
  {
    h: "محتوى الغير وحقوق النشر",
    body: (
      <p>
        تُعرض الفيديوهات عبر مزوّدين خارجيين (VdoCipher ويوتيوب) وتنطبق شروطهم أيضًا. إذا كنت صاحب حق وتعتقد أن محتوى
        منشورًا يخالفه، راسلنا على <Mail /> بوصف العمل ورابطه، ونراجعه ونزيله عند ثبوت المخالفة.
      </p>
    ),
  },
];

const en: Section[] = [
  {
    h: "Who we are",
    body: (
      <>
        <p>
          ذروة (Dhirwa) is an education platform in the United Arab Emirates offering video lessons for school
          curricula. By using the site or buying any package you agree to these terms. Contact: <Mail />.
        </p>
        <SellerLine locale="en" />
      </>
    ),
  },
  {
    h: "Your account",
    body: (
      <ul>
        <li>An account is personal to one student, and your details must be accurate.</li>
        <li>Videos play on one device at a time. Starting playback on a new device stops the previous one.</li>
        <li>You keep your password private. Student accounts are for ages 13 and over; a child under 13 studies only from a parent&apos;s account. If the law of your country requires a guardian&apos;s approval at your age (under 15 in Egypt, under 18 in Saudi Arabia and the rest of the Gulf), they must approve before you buy. A student&apos;s lessons may not be watched from two devices or networks at the same time, and we may limit plays and IP addresses to stop account sharing.</li>
      </ul>
    ),
  },
  {
    h: "Phone number and promotional messages",
    body: (
      <ul>
        <li>Your phone number is your Dhirwa account: you register and sign in with it, and an email address is optional. The number must be yours (or your guardian&apos;s) and kept accurate.</li>
        <li>By accepting these terms you allow Dhirwa to send promotional messages to your number on WhatsApp, such as offers, discounts, new courses and live sessions. You also receive service messages (sign-in codes, confirmations, alerts), which are not promotional.</li>
        <li>You can stop promotional messages at any time by replying &quot;STOP&quot; to a message or by writing to <Mail />; this does not affect your account or subscription. We do not sell your number or share it with advertisers.</li>
      </ul>
    ),
  },
  {
    h: "Packages and payment",
    body: (
      <ul>
        <li>
          Prices are in your country&apos;s currency as shown at checkout (seven currencies: EGP, SAR, AED, KWD, QAR, BHD,
          OMR). Payment is handled by Ziina: card, Apple Pay or Google Pay. We never
          store your card.
        </li>
        <li>Each package unlocks one subject until the end date shown at purchase (semester, full year or final revision).</li>
        <li>
          Packages are digital and unlock immediately; refund cases and your statutory rights are in the <Link href="/refund">refund policy</Link>.
        </li>
      </ul>
    ),
  },
  {
    h: "Purchases in the Dhirwa apps",
    body: (
      <ul>
        <li>
          In the iPhone and Android apps you buy through Apple (App Store) or Google (Google Play), at the price shown in
          the app. The store charges you, issues your receipt and handles VAT; its own terms apply to the payment.
        </li>
        <li>
          The content is digital and opens the moment the payment is confirmed, so you start using it straight away. Refund
          requests for an app purchase go to Apple or Google, who decide them. If a refund is granted, the access it paid
          for ends.
        </li>
        <li>
          You agree that when you ask Apple for a refund, Dhirwa may tell Apple how much of the purchase you have used (for
          example lessons watched and time spent), so Apple can decide fairly. After repeated refunds we may stop in-app
          purchases on the account.
        </li>
      </ul>
    ),
  },
  {
    h: "Using the content",
    body: (
      <p>
        You get a personal, non-transferable right to watch the content for your own study. Recording, downloading,
        copying, selling or publishing the videos, or sharing your account, is not allowed. Videos carry a watermark with
        your name, and we may suspend any account that breaks these rules without a refund.
      </p>
    ),
  },
  {
    h: "Contact inside the platform",
    body: (
      <p>
        Questions, answers, account names and chat inside live lectures are for learning only. Do not share phone numbers,
        WhatsApp or Telegram links, or social handles. We may hide such details automatically; the official channels are
        the ones listed on the <Link href="/contact">contact page</Link>.
      </p>
    ),
  },
  {
    h: "Content and service",
    body: (
      <p>
        We keep improving the content and may reorder or add lessons. We aim to keep the site available at all times, but
        it may pause for maintenance or reasons outside our control. The lessons help you prepare; they do not guarantee
        a particular exam result.
      </p>
    ),
  },
  {
    h: "Limit of liability",
    body: <p>In every case, our liability to you is limited to the amount you paid for the package concerned.</p>,
  },
  {
    h: "Law and changes",
    body: (
      <p>
        These terms are governed by the laws of the United Arab Emirates. We may update them and will show the new date at
        the top of this page; using the site after an update means you accept it.
      </p>
    ),
  },
  {
    h: "Teacher content and your work",
    body: (
      <>
        <p>
          A teacher keeps ownership of what they publish and gives us a licence to host, stream, translate and show it
          on the platform until they delete it or leave. Your answers and homework stay yours, and you give us a
          licence to store, mark and show them to you and to the guardian linked to your account.
        </p>
        <p>We do not record live sessions. If a teacher or a participant records one, they must tell us and get the agreement of the guardians of the students taking part.</p>
      </>
    ),
  },
  {
    h: "AI-assisted features",
    body: (
      <p>
        AI may suggest a mark or draft a reply. A teacher or the support team makes the decision, the suggestion can
        be wrong, and it is not study advice. A student answer is not used to train outside models.
      </p>
    ),
  },
  {
    h: "Third-party content and copyright",
    body: (
      <p>
        Video is served by outside providers (VdoCipher and YouTube) and their terms apply too. If you own a right and
        believe published content infringes it, email <Mail /> with the work and its link; we review it and remove it
        where the claim holds.
      </p>
    ),
  },
];

export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const isAr = locale === "ar";
  return <LegalPage locale={locale} title={isAr ? "الشروط والأحكام" : "Terms of use"} sections={isAr ? ar : en} updated={TERMS_VERSION} />;
}
