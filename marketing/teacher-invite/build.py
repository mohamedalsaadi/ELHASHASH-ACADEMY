# Builds the teacher invitation emails (Arabic and English) from one set of copy.
# Inline styles and tables only, so Gmail and Outlook keep the layout. Brand values are the live ones.
GROUND, SURFACE, INK, MUTED, HAIR, GOLD, DARK = "#F5F5F7", "#FFFFFF", "#1D1D1F", "#636366", "#E2E2E6", "#E8B04B", "#1C1C1E"
FONT = "'Readex Pro','IBM Plex Sans Arabic',Tahoma,Arial,sans-serif"

COPY = {
 "ar": dict(dir="rtl", lang="ar", url="https://dhirwa.ae/ar/teach", brand="ذروة",
  title="دعوة للانضمام إلى ذروة كمعلّم",
  pre="70% لك من كل دورة، وسعر دورتك بيدك. ادعُ طلابك إلى مكان واحد لدروسك واختباراتك.",
  tag="دروس تقوية أونلاين لطلاب الثانوية، مع مدرّسين",
  kicker="دعوة خاصة للمعلمين",
  h1="طلابك يستحقون مكانًا واحدًا لدروسك واختباراتك",
  sub="ذروة منصة عربية تجمع شرحك وأسئلتك واختباراتك ومتابعة طلابك، وتدفع لك 70% من كل دورة تُباع.",
  hello="أهلاً بك أستاذنا الفاضل،",
  intro="نحن «ذروة»: دروس تقوية أونلاين لطلاب الثانوية، مع مدرّسين. يشتري الطالب دورة من معلمه، ويتعلّم بدروس فيديو، ويجيب عن أسئلة بعد كل درس، ويختبر نفسه باختبارات بوقت، ويسأل معلمه مباشرة، ويتابع وليّ الأمر تقدّمه بالأرقام. نبدأ بالإمارات وعُمان، ونضيف دولًا أخرى لاحقًا.",
  why="ما الذي ستكسبه معنا",
  perks=[
   ("70% من كل دورة", "تُحسب من سعر الدورة قبل الضريبة. يصلك كشف حساب شهري، ويُحوَّل المبلغ إلى حسابك البنكي في العاشر من الشهر بعد اعتمادك للكشف."),
   ("سعر دورتك بيدك", "أنت تحدّد السعر وتنشر دورتك مباشرة، دون انتظار موافقة."),
   ("أحضر طلابك إلى مكان واحد", "شارك رابط دورتك مع طلابك الحاليين، وأنشئ لهم كود خصم خاصًا بدورتك. فيجد الطالب شرحك وأسئلتك واختباراته في مكان واحد، بدل أن تتفرّق المواد بين تطبيقات ومجموعات."),
   ("اعرف من يحتاج إليك", "أسئلة الطلاب في مكان واحد، وتحليل لأداء كل طالب، وتنبيه حين لا يفتح طالب أي درس لمدة سبعة أيام."),
   ("أدوات التدريس جاهزة", "اختبارات بوقت، وبنك أسئلة، وواجبات، وحصص مباشرة بعد اعتماد فريقنا لحسابك."),
   ("صفحة عامة باسمك", "تظهر سيرتك وخبرتك لطلابك وأولياء أمورهم من صفحة دورتك."),
  ],
  exlabel="مثال توضيحي",
  ex1="دورة بسعر 300 درهم",
  ex2="يصل إليك 210 دراهم (70%) عن كل طالب يشتريها",
  ex3="قبل أي كود خصم تمنحه من نصيبك.",
  how="كيف تبدأ",
  steps=["قدّم طلبك من الرابط أدناه.", "نراجع طلبك ونفعّل حسابك.", "أنشئ دورتك، وحدّد سعرها، وانشرها، ثم شارك رابطها مع طلابك."],
  cta="قدّم طلبك الآن", ctasub="نراجع كل طلب ونردّ عليك بالبريد الإلكتروني.",
  note="إن كنت تعمل في مدرسة، فتأكد من عقدك ومن الأنظمة المعمول بها في الدولة بشأن الدروس الخصوصية قبل التسجيل.",
  stop="لإيقاف الدعوات، ردّ على هذه الرسالة بكلمة «إيقاف»."),
 "en": dict(dir="ltr", lang="en", url="https://dhirwa.ae/en/teach", brand="Dhirwa",
  title="An invitation to teach on Dhirwa",
  pre="70% of every course is yours, and you set the price. Bring your students to one place for your lessons and exams.",
  tag="Online tutoring for secondary students, with real teachers",
  kicker="A private invitation for teachers",
  h1="Your students deserve one place for your lessons and exams",
  sub="Dhirwa is an Arabic platform that brings your teaching, questions, exams and student follow-up together, and pays you 70% of every course sold.",
  hello="Dear teacher,",
  intro="We are Dhirwa: online tutoring for secondary students, with real teachers. A student buys a course from their teacher, learns from video lessons, answers questions after each lesson, tests themselves in timed exams and asks the teacher directly, while the parent follows progress in numbers. We start with the UAE and Oman, and add more countries later.",
  why="What you gain with us",
  perks=[
   ("70% of every course", "Calculated on the course price before VAT. You get a monthly statement, and the amount is sent to your bank account on the 10th of the month after you acknowledge it."),
   ("You set the price", "You choose the price and publish your course directly, with no approval step."),
   ("Bring your students to one place", "Share your course link with your current students and create a discount code just for your course. They find your teaching, questions and exams in one place, instead of materials scattered across apps and groups."),
   ("Know who needs you", "Student questions in one inbox, performance analytics for each student, and an alert when a student has opened no lesson for seven days."),
   ("Teaching tools ready", "Timed exams, a question bank, homework, and live sessions once our team approves your account for them."),
   ("A public page in your name", "Your bio and experience appear to students and parents from your course page."),
  ],
  exlabel="Illustrative example",
  ex1="A course priced at 300 AED",
  ex2="You receive 210 AED (70%) for every student who buys it",
  ex3="before any discount code you give from your share.",
  how="How to start",
  steps=["Apply with the link below.", "We review your application and activate your account.", "Create your course, set its price, publish it, then share its link with your students."],
  cta="Apply now", ctasub="We review every application and reply by email.",
  note="If you work at a school, check your contract and the rules that apply in your country about private tuition before you register.",
  stop="To stop receiving invitations, reply to this email with the word \"stop\"."),
}


def build(k):
    c = COPY[k]
    al = "right" if c["dir"] == "rtl" else "left"
    perks = "".join(
        f'<tr><td style="padding:0 0 14px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{SURFACE};border:1px solid {HAIR};border-radius:14px"><tr><td style="padding:16px 18px;text-align:{al}"><div style="font-size:16px;font-weight:700;color:{INK};margin:0 0 4px 0"><span style="color:{GOLD}">&#9679;</span>&nbsp;{t}</div><div style="font-size:14.5px;line-height:1.75;color:{MUTED}">{d}</div></td></tr></table></td></tr>'
        for t, d in c["perks"]
    )
    steps = "".join(
        f'<tr><td style="padding:0 0 10px 0;text-align:{al};font-size:15px;line-height:1.7;color:{INK}"><span style="display:inline-block;width:26px;height:26px;line-height:26px;text-align:center;border-radius:13px;background:{INK};color:{SURFACE};font-size:13px;font-weight:700">{i}</span>&nbsp; {s}</td></tr>'
        for i, s in enumerate(c["steps"], 1)
    )
    return f'''<!doctype html>
<html lang="{c["lang"]}" dir="{c["dir"]}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>{c["title"]}</title>
<link href="https://fonts.googleapis.com/css2?family=Readex+Pro:wght@400;600;700&family=IBM+Plex+Sans+Arabic:wght@400;600&family=Reem+Kufi:wght@700&display=swap" rel="stylesheet"></head>
<body dir="{c["dir"]}" style="margin:0;padding:0;background:{GROUND};font-family:{FONT}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">{c["pre"]}</div>
<div dir="{c["dir"]}" style="background:{GROUND};padding:24px 12px">
<table role="presentation" align="center" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto">
<tr><td style="padding:0 0 14px 0;text-align:center"><span style="font-family:'Reem Kufi',{FONT};font-size:30px;font-weight:700;color:{INK}">{c["brand"]}</span><span style="color:{GOLD};font-size:30px">&#8226;</span><div style="font-size:12.5px;color:{MUTED};margin-top:2px">{c["tag"]}</div></td></tr>
<tr><td style="background:{DARK};border-radius:20px 20px 0 0;padding:36px 28px 32px 28px;text-align:{al}">
 <div style="font-size:12.5px;font-weight:700;letter-spacing:.04em;color:{GOLD};margin:0 0 12px 0">{c["kicker"]}</div>
 <div style="font-size:27px;line-height:1.45;font-weight:700;color:#FFFFFF;margin:0 0 14px 0">{c["h1"]}</div>
 <div style="font-size:15.5px;line-height:1.8;color:#D1D1D6">{c["sub"]}</div></td></tr>
<tr><td style="background:{SURFACE};border:1px solid {HAIR};border-top:0;border-radius:0 0 20px 20px;padding:28px 24px">
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
 <tr><td style="text-align:{al};font-size:15.5px;line-height:1.9;color:{INK};padding:0 0 22px 0"><b>{c["hello"]}</b><br>{c["intro"]}</td></tr>
 <tr><td style="text-align:{al};font-size:19px;font-weight:700;color:{INK};padding:0 0 12px 0">{c["why"]}</td></tr>
 {perks}
 <tr><td style="padding:6px 0 22px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:{GROUND};border-radius:14px"><tr><td style="padding:16px 18px;text-align:{al}">
  <div style="font-size:12px;font-weight:700;color:{MUTED};margin:0 0 6px 0">{c["exlabel"]}</div>
  <div style="font-size:15px;color:{INK};line-height:1.7">{c["ex1"]}<br><span style="font-size:19px;font-weight:700"><span style="border-bottom:3px solid {GOLD}">{c["ex2"]}</span></span><br><span style="font-size:13px;color:{MUTED}">{c["ex3"]}</span></div></td></tr></table></td></tr>
 <tr><td style="text-align:{al};font-size:19px;font-weight:700;color:{INK};padding:0 0 12px 0">{c["how"]}</td></tr>
 {steps}
 <tr><td align="center" style="padding:20px 0 6px 0"><a href="{c["url"]}" style="display:inline-block;background:{GOLD};color:{INK};font-weight:700;font-size:17px;text-decoration:none;padding:15px 38px;border-radius:999px">{c["cta"]}</a><div style="font-size:12.5px;color:{MUTED};margin-top:10px">{c["ctasub"]}</div></td></tr>
 <tr><td style="text-align:{al};font-size:12.5px;line-height:1.7;color:{MUTED};padding:18px 0 0 0;border-top:1px solid {HAIR}">{c["note"]}</td></tr>
 </table></td></tr>
<tr><td style="padding:16px 8px 0 8px;text-align:center;font-size:12px;line-height:1.7;color:{MUTED}">{c["brand"]} &middot; <a href="https://dhirwa.ae" style="color:{MUTED}">dhirwa.ae</a><br>{c["stop"]}</td></tr>
</table></div></body></html>'''


for k in COPY:
    html = build(k)
    if k == "ar":
        # Keep "70%" in reading order inside right-to-left lines.
        html = html.replace("70%", '<span dir="ltr">70%</span>')
    open(f"invite-{k}.html", "w", encoding="utf-8").write(html)
print("ok")
