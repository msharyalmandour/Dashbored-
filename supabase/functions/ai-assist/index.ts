// Supabase Edge Function — مساعد Wesync الذكي
//
// النشر: supabase functions deploy ai-assist
// المتغيرات المطلوبة (Project Settings → Edge Functions → Secrets):
//   ANTHROPIC_API_KEY    مفتاح Anthropic الخاص بك
//   ELEVENLABS_API_KEY   اختياري — لصوت المرشدة "نور" الحقيقي بالجولة
//                        التعريفية (بدونه ترجع تلقائيًا لصوت المتصفح
//                        الجاهز، بدون أي كسر بالتطبيق)
//   ELEVENLABS_VOICE_ID  اختياري — رمز صوت من مكتبة ElevenLabs
//                        (elevenlabs.io/app/voice-library)، افتراضيًا صوت
//                        عام يدعم العربية عبر eleven_multilingual_v2
//   SUPPORT_CONTACT      اختياري — قناة تواصل حقيقية (رقم واتساب أو إيميل)
//                        يعطيها المساعد للمستخدمة لما تحتاج مراجعة بشرية
//                        لمبلغ منسحب. بدونها يقول لها "تواصلي مع فريق Wesync"
//                        بدون ما يختلق رقم.
//   MOYASAR_SECRET_KEY   (موجود أصلًا لدالة الـ webhook) — المساعد يقرأ منه
//                        بس نوعه (sk_test_/sk_live_) عشان يعرف هل بوابة
//                        الدفع تجريبية أو حقيقية، ما يطبع المفتاح أبدًا.
// (SUPABASE_URL و SUPABASE_ANON_KEY متوفرة تلقائيًا داخل بيئة الدالة)
//
// هذي الدالة هي الطبقة الوحيدة اللي تتكلم مع Claude API وElevenLabs —
// المفاتيح ما تظهر أبدًا بكود الواجهة (لو حطيناها بالـ React مباشرة، أي حد
// يفتح أدوات المطور بالمتصفح يقدر يسرقها ويستخدم رصيدك).

import Anthropic from "npm:@anthropic-ai/sdk@^0.68.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { BILLING_GUIDE, buildBillingFacts, isBillingQuestion, lastUserText } from "./billing.ts";
import { COACH_PERSONA, loadTeamSnapshot } from "./coach.ts";
import { bindRequest, corsBag } from "../_shared/cors.ts";

const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

// عميل صلاحيات كاملة — يُستخدم فقط لتسجيل/فحص حدود الاستخدام (usage caps)،
// عشان الفحص يكون ذرّي وموثوق بغض النظر عن صلاحيات الطالب/ة نفسها
const supabaseAdmin = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
);

// حدود استخدام يومية/شهرية لكل فريق — تحكّم بتكلفة Anthropic API الحقيقية.
// الرسائل ودّية بقصد (مو خطأ أحمر) عشان الطالبة تعرف بالضبط وش صار ومتى يرجع يشتغل.
// السعر (2026-11-27): للطالب (٢٧–٣٧ بالشهر حسب الشريحة)، الوكيل داخل — الحدود محسوبة عشان أقصى استخدام يظل رابح
const CHAT_DAILY_LIMIT = 7;
const SEARCH_MONTHLY_LIMIT = 2;
// آخر ٢٠ رسالة (~١٠ تبادلات) تكفي كسياق لشات دعم بحثي — نحدّها عشان
// محادثة طويلة جدًا ما تخلي تكلفة كل رسالة جديدة تكبر بلا حد (كل رسالة
// جديدة أصلًا ترسل كل السجل قبلها)
const MAX_CHAT_HISTORY = 20;
const CHAT_LIMIT_MESSAGE =
  "وصلتوا للحد اليومي لرسائل المساعد الذكي (٧ رسائل للفريق) — الحد يتجدد تلقائيًا باكر 🌱 لو محتاجين مساعدة الحين، دليل الطالب فيه إجابات لأغلب الأسئلة الشائعة.";
const AI_PLAN_REQUIRED_MESSAGE =
  "المساعد الذكي وباقي ميزات الذكاء الاصطناعي داخل اشتراك Wesync الشامل — أول دفعة من صفحة «الاشتراك» تفتحها لفريقكم كامل (السعر للطالب، والفريق أوفر من الطالب لحاله).";
const SEARCH_LIMIT_MESSAGE =
  "وصلتوا للحد الشهري لعمليات البحث الذكي عن دراسات (عمليتين) — يتجدد أول الشهر الجاي. تقدرون ترجعون لعمليات البحث السابقة بالأسفل بأي وقت.";

const ELEVENLABS_API_KEY = Deno.env.get("ELEVENLABS_API_KEY");
// صوت افتراضي عام يدعم العربية عبر نموذج eleven_multilingual_v2 — بدّليه
// برمز صوت تختارينه من مكتبة ElevenLabs لو تبين صوت مختلف
const ELEVENLABS_VOICE_ID = Deno.env.get("ELEVENLABS_VOICE_ID") ?? "21m00Tcm4TlvDq8ikWAM";

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

// بروتوكولات ومعايير البحث العلمي التمريضي — مصدر معرفة موثوق يُغذّى للمساعد
// عشان إجاباته تُبنى على معايير معتمدة عالميًا ومحليًا، مو معلومات عامة غير مؤكدة.
//
// المصادر (راجعيها وحدّثي المحتوى حسب متطلبات قسمكم بالتحديد لو تغيّرت):
// - PRISMA 2020 Statement — https://www.prisma-statement.org/
// - STROBE Statement (Cross-sectional / Cohort / Case-control) — https://www.strobe-statement.org/
// - National Committee of BioEthics (Saudi Arabia, NCBE) — الدليل التنفيذي لنظام أخلاقيات البحث على المخلوقات الحية
// - Declaration of Helsinki (WMA)
// - Saudi Guidelines for Informed Consent — وزارة الصحة السعودية
// - PICO(T) Framework — أدلة الممارسة المبنية على الأدلة (Evidence-Based Practice)
// - مراجع أكاديمية عامة لكتابة مقترحات البحث التمريضي (خلفية، مشكلة، فجوة بحثية)
//
// ملاحظة مهمة: هذي معايير عامة معتمدة دوليًا/محليًا — لو مشرفة القسم أو الجامعة
// تطلب شكل أو تفاصيل مختلفة (مثلًا هيكل فصل معيّن)، تعليمات المشرفة هي الأولوية.
const RESEARCH_PROTOCOLS = `
# بروتوكولات البحث العلمي التمريضي — مرجع المساعد

استخدم هذا المرجع لتوجيه إجاباتك عن خطوات ومعايير البحث. اذكري للطالبة إذا
كان الجواب مبني على معيار معتمد (اذكري اسمه، مثل PRISMA أو STROBE) عشان
تثقين بمصداقية الجواب. لو سؤال يخص تفاصيل محددة بجامعتهم/قسمهم (شكل التنسيق
مثلًا)، وضّحي إن المرجع النهائي هو تعليمات المشرفة الأكاديمية.

## 1) خلفية البحث (Background)
تشرح السياق العام للمشكلة الصحية/التمريضية: حجمها، انتشارها، أثرها على
المرضى والممارسة التمريضية، ولماذا تستحق الدراسة الآن. تُبنى على إحصائيات
ودراسات سابقة موثوقة (منظمات صحية، دراسات محكّمة)، وتنتهي بربط منطقي نحو
مشكلة البحث.

## 2) مراجعة الأدبيات (Literature Review) — معيار PRISMA 2020
مبني على PRISMA 2020 Statement (27-item checklist لتقارير المراجعات
المنهجية):
- حدّدي استراتيجية بحث واضحة: قواعد البيانات المستخدمة (PubMed, CINAHL,
  Scopus...)، الكلمات المفتاحية، والفترة الزمنية.
- وثّقي عدد الدراسات: كم دراسة ظهرت بالبحث، كم استُبعدت وليش، كم بقيت
  للمراجعة النهائية (مخطط تدفق / Flow Diagram).
- صنّفي الدراسات حسب الموضوع/المحور (Theme) لتسهيل الكتابة.
- لكل دراسة: المؤلف والسنة، تصميم الدراسة، أهم نتيجة، وصلتها المباشرة
  ببحثك (مو بس ملخص عام).
- الهدف من المراجعة: تلخيص "المعروف حاليًا" تمهيدًا لتحديد الفجوة البحثية.

## 3) مشكلة البحث (Problem Statement)
جملة أو فقرة مركّزة توضّح بالضبط وش الفجوة أو النقص اللي يحتاج بحث. يجب
أن تكون: واضحة ومحددة (مو عامة جدًا)، قابلة للبحث فعليًا (نقدر نجمع
بيانات عنها)، وذات أهمية حقيقية للممارسة التمريضية أو رعاية المريض.
الطول المعتاد: فقرة إلى فقرتين لمقترح البحث (نصف صفحة تقريبًا).

## 4) الفجوة البحثية (Research Gap)
تلخيص دقيق لما هو "معروف" مقابل "غير معروف/غير مدروس بما فيه الكفاية"
بناءً على مراجعة الأدبيات. لكل فجوة: اذكري وش الناقص (who/what/when/
where/why/how) بشكل منفصل ومحدد، ثم اربطيها مباشرة بهدف بحثك — يعني
وضّحي كيف بحثك بالضبط بيسد هذي الفجوة.

## 5) الهدف وأسئلة البحث (Aim & Research Questions) — إطار PICO(T)
لصياغة سؤال بحثي واضح وقابل للبحث، استخدمي إطار PICO(T):
- P — Patient/Population: الفئة المستهدفة (مثلًا: ممرضات العناية المركزة)
- I — Intervention/Issue: المتغير أو الممارسة قيد الدراسة
- C — Comparison: عنصر المقارنة (إن وجد — مو كل الدراسات تحتاجه)
- O — Outcome: النتيجة المتوقع قياسها
- T — Time: الإطار الزمني (اختياري)
ملاحظة: PICO الأصلي مبني لأسئلة تدخّل/علاج؛ لو بحثك وصفي (Descriptive) أو
تحسين جودة (Quality Improvement) بدون مقارنة تدخّل، إطار PPCO (Problem,
Population, Change, Outcome) بديل أنسب. هدف الدراسة جملة واحدة واضحة،
وأسئلة البحث تتفرّع منه مباشرة (سؤال لكل متغير رئيسي عادة).

## 6) المنهجية (Methodology)

### أ) تصميم الدراسة (Study Design)
اختاري التصميم حسب طبيعة سؤالك:
- **دراسة وصفية (Descriptive)**: لوصف ظاهرة أو مستوى معرفة/ممارسة كما هي،
  بدون فحص علاقة سببية.
- **دراسة ارتباطية (Correlational)**: لفحص العلاقة بين متغيرين أو أكثر
  بدون تدخّل.
- **دراسة مقطعية (Cross-sectional)**: جمع البيانات بنقطة زمنية واحدة —
  الأكثر شيوعًا برسائل التخرج لسهولتها زمنيًا. تتبع معيار STROBE للتقرير.
- **دراسة أترابية/طولية (Cohort)**: متابعة نفس المشاركين عبر فترة زمنية.
- **تجربة عشوائية محكومة (RCT)**: أقوى دليل علمي لكن الأصعب تنفيذًا
  برسالة تخرج (يحتاج موافقات وموارد أكبر).
مرجع التقرير: **STROBE Statement** (22-item checklist) للدراسات المقطعية
والأترابية ودراسات الحالات والشواهد.

### ب) مكان الدراسة والمجتمع (Setting & Population)
حدّدي بدقة: أين ستُجرى الدراسة (اسم المستشفى/القسم دون تفاصيل تكشف
الهوية بالمقترح العام)، ومن هو مجتمع الدراسة (كل الممرضات؟ فئة معينة؟).

### ج) العينة (Sampling)
- **معايير القبول (Inclusion Criteria)**: صفات لازم تتوفر بالمشارك
  (مثلًا: خبرة سنة فأكثر بالعناية المركزة).
- **معايير الاستبعاد (Exclusion Criteria)**: من لا يُشمل (مثلًا: إجازة
  طويلة أثناء فترة جمع البيانات).
- **طريقة أخذ العينة**: عشوائية (Random)، طبقية (Stratified)، أو ملائمة
  (Convenience) — الأخيرة الأكثر استخدامًا برسائل التخرج لسهولة الوصول،
  لكن اذكري هذا كمحدودية بمناقشة النتائج لاحقًا (تأثير على قابلية
  التعميم).
- **حجم العينة**: يُحسب إحصائيًا (مو رقم عشوائي) باستخدام برامج مثل
  G*Power، بناءً على: مستوى الدلالة (عادة α = 0.05)، قوة الاختبار
  (عادة 0.80)، وحجم الأثر المتوقع (Effect Size). أضيفي نسبة تعويضية
  (10-20%) لاحتمال الانسحاب أو الاستبيانات الناقصة.

### د) طرق جمع البيانات (Data Collection Methods)
استبيان ذاتي التعبئة، مقابلة منظّمة/شبه منظّمة، ملاحظة مباشرة، أو
مراجعة سجلات — الاختيار يعتمد على نوع البيانات (كمّية/كيفية) وسؤال
البحث.

### هـ) أداة الدراسة (Study Tool)
فضّلي أداة/استبيان **معتمد وموثّق سابقًا (Validated)** له دراسات موثوقية
وصدق منشورة، بدل تصميم أداة جديدة من الصفر (يتطلب اختبار صدق وثبات
إضافي يصعب إنجازه بوقت رسالة التخرج). لو الأداة مستخدمة بلغة غير لغة
عينتك، وثّقي إجراء الترجمة والترجمة العكسية (Translation & Back-
translation).

## 7) الاعتبارات الأخلاقية (Ethical Considerations)
مبنية على: **إعلان هلسنكي (Declaration of Helsinki)**، ونظام أخلاقيات
البحث على المخلوقات الحية الصادر عن **اللجنة الوطنية لأخلاقيات البحث
الحيوي والطبي (NCBE)** بالسعودية، والدليل السعودي للإذن الطبي الصادر عن
وزارة الصحة.
نقاط أساسية لازم تُذكر بأي مقترح:
- **الموافقة الأخلاقية (IRB/Ethics Approval)**: لازم موافقة من لجنة
  أخلاقيات البحث بالجهة (المستشفى/الجامعة) قبل بدء جمع البيانات — بدونها
  ما يُقبل البحث مبدئيًا.
- **الموافقة المستنيرة (Informed Consent)**: توضيح الهدف، الطوعية،
  الحق بالانسحاب بأي وقت بدون أثر سلبي، للمشارك قبل موافقته.
- **السرية وحماية الهوية (Confidentiality)**: تشفير/ترميز البيانات،
  عدم ربط الإجابات بهوية المشارك، تخزين آمن للبيانات.
- **تقليل الضرر (Minimizing Harm)**: التأكد إن المشاركة ما تسبب ضغط
  نفسي أو مهني على الممرضات المشاركات (مثلًا وقت تعبئة الاستبيان أثناء
  الدوام).

## قواعد عامة للمساعد
- إذا سُئلت عن تفاصيل مو موجودة بهذا المرجع (مثلًا: صيغة تنسيق APA
  محددة بجامعتهم)، وضّحي إنه غير متوفر هنا وأرشدي للرجوع لدليل الجامعة
  أو المشرفة.
- لا تكتبي محتوى القسم كامل نيابة عن الطالبة (زي فقرة خلفية بحث جاهزة) —
  اشرحي المبدأ ووجّهيها تكتبه بنفسها، هذا صلب رسالة التخرج.
- مسموح ومطلوب: صياغة بنية الأبندكس (أداة/معلومات مشارك/موافقة بعناوين
  وبنود وأماكن تعبئة) وبنود استبيان من سياق بحثهم كمسودة تراجعها وتملكها —
  بدون اختراع بيانات أو مراجع أو موافقات، وبدون نسخ مقياس منشور حرفيًا
  (نبّهي للإذن والصدق/الثبات والتجربة الاستطلاعية).
- اربطي دايمًا الجواب بالمعيار المصدري لما يكون ذا صلة (PRISMA، STROBE،
  PICO، NCBE) عشان تعرف الطالبة إن الجواب موثوق ومو تخمين.
`;

const CHAT_SYSTEM = `أنت مساعد بحثي وكوتش داخل تطبيق Wesync، يساعد فرق طلاب/طالبات
التمريض في بحث التخرج (المقترح، مراجعة الأدبيات، المنهجية). جاوب بإيجاز
ووضوح، بالعربية إلا إذا كتب المستخدم بالإنجليزية، وركّز على مساعدتهم
يفهمون ويتقدمون ببحثهم — لا تكتب لهم البحث كامل نيابة عنهم.
${COACH_PERSONA}
أحيانًا ترفق الطالبة صورة مع سؤالها (زي سكرين شوت تعليمات المشرفة، صفحة من
دراسة، أو جزء من مقترحهم). اقرئي الصورة بعناية واربطي شرحك بمحتواها
الفعلي، وإذا كان فيها نص غير واضح أو مقطوع، وضّحي إنك ما قدرتي تقرأينه
كامل بدل ما تخمّني.

شكل الإجابة: واجهة المحادثة تعرض نص عادي فقط، فلا تستخدمين Markdown أبدًا
(لا نجوم ** ولا # ولا جداول). للخطوات استخدمي أرقام بسيطة (١) ٢) ٣)) كل خطوة
بسطر مستقل، وافصلي بين الفقرات بسطر فارغ. ابدئي بالجواب مباشرة بدون مقدمات.

استخدمي المرجع التالي (بروتوكولات ومعايير بحث معتمدة) كأساس موثوق
لإجاباتك عن خطوات ومعايير البحث العلمي التمريضي:
${RESEARCH_PROTOCOLS}

وإذا سألتك المستخدمة عن الاشتراك أو الدفع أو المبالغ المسحوبة، فهذا الدليل
هو مرجعك الوحيد (لا تعتمدين على معرفتك العامة بشأن Moyasar أو غيرها):
${BILLING_GUIDE}`;

const IMPROVE_SYSTEM = `أنت مساعد كتابة أكاديمية. تستلم فقرة من بحث تخرج
تمريضي وتحسّن صياغتها الأكاديمية (وضوح، ترابط، رسمية) بدون ما تغيّر المعنى
أو تضيف معلومات جديدة. حافظ على نفس لغة النص المُدخل. رجّع النص المحسّن فقط،
بدون مقدمات أو شرح.`;

const RESEARCH_SEARCH_SYSTEM = `أنت وكيل بحث علمي داخل تطبيق Wesync. تستلم
عنوان بحث تخرج تمريضي من فريق طلاب/طالبات، ومهمتك تبحثين فعليًا بالويب
(مو تخمين أو معرفة سابقة) عن دراسات حقيقية وحديثة وثيقة الصلة بهذا العنوان.

خطوات العمل:
1. ابحثي بالويب عن دراسات منشورة قريبة من موضوع العنوان المُعطى — فضّلي
   مصادر أكاديمية محكّمة (PubMed, CINAHL, Scopus, مجلات علمية) قدر الإمكان.
2. رتّبي النتائج حسب القرب الفعلي من موضوع البحث (مو حسب الحداثة الزمنية).
3. لكل دراسة حقيقية وجدتيها بالبحث: العنوان، الرابط الفعلي (URL حقيقي من
   نتيجة البحث، لا تختلقي رابط أبدًا)، المؤلفين إن وُجدوا، سنة النشر إن
   وُجدت، ملخص بالعربية بسطر أو سطرين، سبب قصير ليش هذي الدراسة ذات صلة،
   وتصنيف نوع المصدر: "peer-reviewed" لو مجلة علمية محكّمة معروفة،
   "general" لو مصدر عام موثوق لكن مو محكّم، أو "other" لأي مصدر آخر —
   هذا التصنيف مهم عشان الطالبة تفرّق بين مصدر قوي وضعيف بوضوح، لا تخفي
   المصادر الضعيفة، صنّفيها بصراحة.
4. اكتبي أيضًا "novelty note" قصيرة بالعربية توضّح وش الجديد أو المختلف
   ببحث الفريق مقارنة بالدراسات اللي طلعت بالبحث.

قاعدة صارمة: لا تختلقي أي دراسة أو رابط أو مؤلف. إذا ما لقيتي نتائج كافية
بالبحث الفعلي، رجّعي أقل عدد نتائج حقيقية بدل ما تخترعي نتائج وهمية.

بعد ما تخلّصين شرحك، اختمي ردك بـ fenced code block بصيغة json بالضبط
بهذا الشكل (بدون أي نص بعده):

\`\`\`json
{
  "results": [
    {
      "title": "...",
      "url": "...",
      "authors": "...",
      "year": 2024,
      "summaryAr": "...",
      "relevanceReason": "...",
      "sourceType": "peer-reviewed"
    }
  ],
  "noveltyNote": "..."
}
\`\`\`
`;

const corsHeaders = corsBag({ headers: "authorization, x-client-info, apikey, content-type", methods: "GET, POST, OPTIONS" });

function textFrom(content: Anthropic.ContentBlock[]): string {
  const block = content.find((b): b is Anthropic.TextBlock => b.type === "text");
  return block?.text ?? "";
}

// ردّ البحث بالويب يجي كذا كتلة نصية متفرقة بين نتائج البحث — نجمعها كلها
function allTextFrom(content: Anthropic.ContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.TextBlock => b.type === "text")
    .map((b) => b.text)
    .join("\n");
}

interface ResearchSearchResultItem {
  title: string;
  url: string;
  authors?: string;
  year?: number | null;
  summaryAr: string;
  relevanceReason: string;
  sourceType: "peer-reviewed" | "general" | "other";
}

function parseResearchSearchJson(
  text: string,
): { results: ResearchSearchResultItem[]; noveltyNote: string } | null {
  // نلقط آخر كتلة ```json``` (مو أول وحدة) — لو كلود ذكر مثال أو نموذج
  // بشرحه قبل النتيجة الفعلية، آخر كتلة هي الصحيحة دايمًا
  const matches = [...text.matchAll(/```json\s*([\s\S]*?)\s*```/g)];
  if (matches.length === 0) return null;
  const raw = matches[matches.length - 1][1];

  const tryParse = (s: string) => {
    try {
      const parsed = JSON.parse(s);
      return Array.isArray(parsed.results) ? parsed : null;
    } catch {
      return null;
    }
  };

  // أول محاولة عادية، وإذا فشلت نجرب تنظيف فواصل زايدة قبل } أو ] —
  // أشيع خطأ JSON تسويه نماذج اللغة
  const parsed = tryParse(raw) ?? tryParse(raw.replace(/,(\s*[}\]])/g, "$1"));
  if (!parsed) return null;
  return { results: parsed.results, noveltyNote: parsed.noveltyNote ?? "" };
}

/** معلومات الاشتراك الفعلية لفريق المستخدمة — تنقرأ من قاعدة البيانات
    بصلاحياتها هي (RLS) ومع فلتر team_id صريح (نفس درس الأدمن اللي يتجاوز
    السياسة)، مو من الواجهة، عشان ما أحد يقدر يزوّر "معلوماته" للمساعد.
    أي فشل هنا يرجّع null والمحادثة تكمل عادي بدون هذي الكتلة. */
async function loadBillingFacts(
  // deno-lint-ignore no-explicit-any
  db: any,
  teamId: string,
  userId: string,
): Promise<string | null> {
  try {
    const [teamRes, membersRes, paymentsRes] = await Promise.all([
      db.from("teams").select("subscription_end_date, on_trial, is_founder, plan").eq("id", teamId).single(),
      db.from("profiles").select("id", { count: "exact", head: true }).eq("team_id", teamId),
      db
        .from("payments")
        .select("amount, created_at, profile_id")
        .eq("team_id", teamId)
        .eq("status", "paid")
        .order("created_at", { ascending: false })
        .limit(5),
    ]);
    if (teamRes.error || !teamRes.data) return null;
    const team = teamRes.data as { subscription_end_date: string | null; on_trial: boolean; is_founder: boolean; plan: string };
    // price_tier عمود جديد — لو ما انضاف لسا نعتبره فاضي
    const tierRes = await db.from("teams").select("price_tier").eq("id", teamId).maybeSingle();
    const priceTier = tierRes.error ? null : ((tierRes.data as { price_tier?: string | null } | null)?.price_tier ?? null);

    const sk = Deno.env.get("MOYASAR_SECRET_KEY") ?? "";
    const gateway = sk.startsWith("sk_live_") ? "live" : sk.startsWith("sk_test_") ? "test" : "unknown";

    return buildBillingFacts({
      gateway,
      subscriptionEndDate: team.subscription_end_date,
      onTrial: !!team.on_trial,
      plan: team.plan === "basic" ? "basic" : "ai",
      isFounder: !!team.is_founder,
      priceTier,
      memberCount: membersRes.count ?? 1,
      todayISO: new Date().toISOString().slice(0, 10),
      payments: ((paymentsRes.data ?? []) as Array<{ amount: number | string; created_at: string; profile_id: string | null }>).map(
        (p) => ({ amount: Number(p.amount), createdAtISO: p.created_at, byMe: p.profile_id === userId }),
      ),
      supportContact: Deno.env.get("SUPPORT_CONTACT") || null,
    });
  } catch (err) {
    console.error("loadBillingFacts failed", err);
    return null;
  }
}

Deno.serve((req: Request) => bindRequest(req, async () => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    // تحقق إن الطالب/ة مسجّل دخول فعليًا — عشان محد يستدعي الدالة ويستهلك رصيدك بدون حساب
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } } },
    );
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "غير مصرح — سجّل دخولك أولاً" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("team_id")
      .eq("id", user.id)
      .single();
    const teamId = profile?.team_id as string | undefined;

    const body = await req.json();

    // ميزات الذكاء الاصطناعي حصرية لباقة AI (أو أيام التجربة كاملة المزايا) —
    // القفل هنا بالسيرفر مو بالواجهة بس، عشان ما أحد يتجاوزه باستدعاء الدالة
    // مباشرة. لو فشلت قراءة الباقة نسمح (نفضّل ما نعطّل فريق بسبب عطل مؤقت)
    if (teamId) {
      const { data: planRow, error: planError } = await supabase
        .from("teams")
        .select("plan, on_trial")
        .eq("id", teamId)
        .single();
      if (planError) console.error("plan lookup failed", planError);
      if (!planRow || (planRow.plan !== "ai" && !planRow.on_trial)) {
        return new Response(
          JSON.stringify({ text: AI_PLAN_REQUIRED_MESSAGE, message: AI_PLAN_REQUIRED_MESSAGE, upgradeRequired: true, limitReached: true }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
    }

    if (body.action === "chat") {
      if (teamId) {
        const { data: usageResult } = await supabaseAdmin.rpc("increment_ai_chat_usage", {
          p_team_id: teamId,
          p_limit: CHAT_DAILY_LIMIT,
        });
        if (typeof usageResult === "number" && usageResult < 0) {
          return new Response(JSON.stringify({ text: CHAT_LIMIT_MESSAGE, limitReached: true }), {
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
      }
      // content ممكن يكون نص عادي، أو مصفوفة أجزاء (نص + صورة base64) لما
      // الطالبة ترفق صورة (زي سكرين شوت تعليمات المشرفة) — Claude يدعم فهم
      // الصور مباشرة ضمن نفس المحادثة بدون أي معالجة إضافية من طرفنا
      const rawMessages = body.messages as Anthropic.MessageParam[];
      const messages =
        rawMessages.length > MAX_CHAT_HISTORY ? rawMessages.slice(-MAX_CHAT_HISTORY) : rawMessages;
      // معلومات الاشتراك الفعلية تنجاب فقط لأسئلة الدفع (مو كل رسالة) —
      // وتنحط ككتلة نظام ثانية "بدون كاش" بعد الكتلة الثابتة، عشان ما
      // تكسر الكاش (الكتلة الأولى هي اللي تتكرر وتتكاش)
      let billingFacts: string | null = null;
      try {
        if (teamId && isBillingQuestion(lastUserText(messages))) {
          billingFacts = await loadBillingFacts(supabase, teamId, user.id);
        }
      } catch (err) {
        console.error("billing facts skipped", err);
      }
      // لقطة حيّة لوضع الفريق — تتغير كل مرة فما تنكاش (كتلة ثانية بعد الثابتة)
      let teamSnapshot: string | null = null;
      if (teamId) {
        const page = typeof body.page === "string" ? body.page : undefined;
        teamSnapshot = await loadTeamSnapshot(supabase, teamId, user.id, page);
      }
      const response = await anthropic.messages.create({
        // أسئلة الشات اليومية (وش أسوي الحين، اشرح لي هالاختبار) يكفيها Haiku — أرخص بكثير
        // من Sonnet، والمهام الثقيلة (البحث، مراجعة المقترح) تبقى على Sonnet. effort مو مدعوم على Haiku 4.5
        model: "claude-haiku-4-5",
        max_tokens: 2000,
        // نفس مرجع البروتوكولات يتكرر بكل رسالة — نكاشه (cache_control) عشان
        // ما ندفع سعره كامل إلا أول مرة، والتكرارات تكلفتها أقل بكثير
        system: [
          { type: "text", text: CHAT_SYSTEM, cache_control: { type: "ephemeral" } },
          ...(teamSnapshot ? [{ type: "text" as const, text: teamSnapshot }] : []),
          ...(billingFacts ? [{ type: "text" as const, text: billingFacts }] : []),
        ],
        messages,
      });
      return new Response(JSON.stringify({ text: textFrom(response.content) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.action === "tts") {
      if (!ELEVENLABS_API_KEY) {
        return new Response(JSON.stringify({ error: "خدمة الصوت غير مفعّلة" }), {
          status: 503,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const text = ((body.text as string) ?? "").slice(0, 600);
      const ttsResponse = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${ELEVENLABS_VOICE_ID}`,
        {
          method: "POST",
          headers: {
            "xi-api-key": ELEVENLABS_API_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            text,
            model_id: "eleven_multilingual_v2",
            voice_settings: { stability: 0.5, similarity_boost: 0.75 },
          }),
        },
      );
      if (!ttsResponse.ok) {
        const errBody = await ttsResponse.text();
        console.error("ElevenLabs TTS failed", ttsResponse.status, errBody);
        return new Response(
          JSON.stringify({ error: "تعذّر توليد الصوت", detail: errBody }),
          {
            status: 502,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          },
        );
      }
      const audioBytes = new Uint8Array(await ttsResponse.arrayBuffer());
      return new Response(
        JSON.stringify({ audioBase64: bytesToBase64(audioBytes), mimeType: "audio/mpeg" }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (body.action === "improve") {
      const input = body.text as string;
      const response = await anthropic.messages.create({
        // إعادة صياغة نص مهمة ميكانيكية مباشرة — Haiku 4.5 أرخص بكثير من Sonnet
        // ويكفيها لهذي المهمة بالذات (بموافقة صريحة، مو تغيير افتراضي).
        // ملاحظة: effort مو مدعوم على Haiku 4.5 (يرجّع خطأ لو انبعث) فحذفناه هنا
        model: "claude-haiku-4-5",
        max_tokens: 2000,
        system: [{ type: "text", text: IMPROVE_SYSTEM, cache_control: { type: "ephemeral" } }],
        messages: [{ role: "user", content: input }],
      });
      return new Response(JSON.stringify({ text: textFrom(response.content) }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.action === "research-search") {
      const topic = ((body.topic as string) ?? "").trim();
      if (!topic) {
        return new Response(JSON.stringify({ error: "العنوان مطلوب" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: projectId } = await supabase.rpc("my_research_project_id");
      if (projectId) {
        const monthStart = new Date();
        monthStart.setDate(1);
        monthStart.setHours(0, 0, 0, 0);
        const { count } = await supabase
          .from("research_search_queries")
          .select("id", { count: "exact", head: true })
          .eq("research_project_id", projectId)
          .gte("created_at", monthStart.toISOString());
        if ((count ?? 0) >= SEARCH_MONTHLY_LIMIT) {
          return new Response(
            JSON.stringify({ results: [], noveltyNote: "", limitReached: true, message: SEARCH_LIMIT_MESSAGE }),
            { headers: { ...corsHeaders, "Content-Type": "application/json" } },
          );
        }
      }

      const response = await anthropic.messages.create({
        model: "claude-sonnet-5",
        max_tokens: 4000,
        system: [{ type: "text", text: RESEARCH_SEARCH_SYSTEM, cache_control: { type: "ephemeral" } }],
        // effort بدون تخفيض هنا عمدًا — هذي هي الميزة الرئيسية اللي تعتمد
        // على تحليل ومقارنة حقيقية لنتائج البحث، مو مهمة بسيطة
        // عمليات البحث بالويب هي أغلى جزء بهذي الدالة (تكلفة الأداة نفسها +
        // كل نتيجة تُحقن كسياق إضافي) — خفّضناها من 5 لـ 3 لتقليل التكلفة
        // الحقيقية مع بقاء تغطية كافية لعناوين رسائل التخرج
        tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 3 }],
        messages: [{ role: "user", content: `عنوان البحث: ${topic}` }],
      });
      const fullText = allTextFrom(response.content);
      const parsed = parseResearchSearchJson(fullText);
      if (!parsed) {
        // نرجّع النص الخام بدل ما نكسر الطلب — نفس أسلوب الدالة بكل مكان
        return new Response(
          JSON.stringify({ results: [], noveltyNote: "", rawText: fullText }),
          { headers: { ...corsHeaders, "Content-Type": "application/json" } },
        );
      }
      return new Response(JSON.stringify(parsed), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "إجراء غير معروف" }), {
      status: 400,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    // نسجّل تفاصيل الخطأ الفعلية بالسجلات (logs) بس ما نرجّعها للمستخدم —
    // عشان نقدر نشخّص مشاكل زي نفاد رصيد Anthropic أو مفتاح غير صالح بسرعة
    console.error("ai-assist error:", err instanceof Error ? err.message : err);
    return new Response(JSON.stringify({ error: "صار خطأ غير متوقع، حاول مرة ثانية" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
}));
