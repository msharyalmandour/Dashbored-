# تدقيق أمني — ١٧ ديسمبر ٢٠٢٦

فرع الشغل: `cursor/security-hardening-d431`. ما انلمس الإنتاج، وما انحذف أي مسار. الأسعار في `src/lib/plans.ts` ما تغيّرت.

التطبيق واجهة عامة (HTML/JS) فوق Supabase. نسخ حزمة الواجهة ممكن لأي زائر؛ التشديد هنا يمنع خرائط المصدر والأسرار، ويقفل البيانات خلف الدخول وRLS.

## اللي انصلح في الكود

| الشدة | المشكلة | الإصلاح |
|---|---|---|
| عالية | `Access-Control-Allow-Origin: *` على دوال الحافة اللي يفتحها المتصفح | قائمة أصول: `wesyncapp.com` و`www` ونطاقاته، معاينات `*.vercel.app`، و`localhost`. غير المسموح يرجع أصل الإنتاج. الطلبات بدون أصل (كرون، ميسر، واتساب) تشتغل لأن CORS للمتصفح فقط |
| عالية | مسار التخزين كان `startsWith(teamId + "/")` فيقبل `..` قبل ما ينزل الملف بمفتاح الخدمة | `storageOwnedByTeam` في `doc-process` و`rubric-analyze` و`drop-read` و`chat-intel` و`supervisor-email` |
| متوسطة | قراءة الروابط (`drop-read` / `drop-sort`) تتبع التحويل بدون إعادة فحص، فموقع عام يقدر يحوّل لعنوان داخلي | `guardedFetch` يفحص كل قفزة ويرفض الخاص والمحلي وعناوين الميتاداتا |
| متوسطة | مقارنة سر ميسر بـ `!==`، ورقم الدفعة ينحط في رابط التحقق كما جاء | مقارنة ثابتة الوقت، حد ١٠٠ ك.ب للجسد، ورقم الدفعة لازم يكون معرفًا (`[A-Za-z0-9_-]{8,80}`) ثم نسأله من واجهة ميسر |
| متوسطة | `/api/minutes-pdf` يرسم HTML أي حساب مسجّل | لازم يكون له ملف شخصي، ويرفض `<script` و`javascript:` ومعالجات `onerror`/`onload` |
| منخفضة | شعار المحضر ينحط في `src` بدون تقييد | يقبل `data:image` فقط |
| منخفضة | روابط دراسة أو تسليم أو اجتماع من البيانات | `safeHref` يسمح بـ http/https العام أو مسار داخلي |
| منخفضة | تحويل المتصفح لرابط درايف الراجع من الدالة | ما ننتقل إلا لـ `https://accounts.google.com/o/oauth2/` |
| بناء | خرائط المصدر مو مقفلة صراحة، و`console.log` يبقى في الحزمة | `build.sourcemap: false`، وحذف `console.log` / `debug` / `info` و`debugger` في إنتاج فيت. `console.error` و`console.warn` باقيين |
| رؤوس | `vercel.json` بدون رؤوس أمان | HSTS، `nosniff`، `DENY`، `Referrer-Policy`، `Permissions-Policy` (الكاميرا والمايك ومشاركة الشاشة للموقع نفسه عشان الاجتماع)، وCSP مع `frame-ancestors 'none'` |

## CSP — عشان ما ينكسر الدفع ولا الاجتماع

- سكربتات: نفس الأصل، `blob:` (معالجات الصوت وعمال PDF)، `cdn.moyasar.com`، `vercel.live` لمعاينة فيرسل، وتجزئتا السكربتات داخل `index.html` (السمة وJSON-LD).
- التنسيق: `'unsafe-inline'` لأن ريأكت يحط `style` على العناصر، زائد ميسر وخطوط قوقل (طباعة المحضر).
- الخطوط: مستضافة عندنا (`font-src 'self'`) و`fonts.gstatic.com`.
- الاتصال: سوبابيس (https وwss)، ميسر، لايف كِت، خطوط قوقل.
- الإطارات: ميسر و`vercel.live`. `frame-ancestors 'none'` مع `X-Frame-Options: DENY`.

## أسرار

ما لقينا مفتاح خدمة ولا JWT ولا مفتاح سري في الكود أو في `VITE_*`. المفتاح الظاهر `pk_test_…` في `src/lib/moyasar.ts` مفتاح نشر مقصود (تجريبي). `VITE_SUPABASE_ANON_KEY` مفتاح عام بالتصميم. مفاتيح الخدمة تُقرأ من بيئة الدالة فقط.

## قاعدة البيانات — لمشاري، ما انشغّلت

الملف: `supabase/PENDING_security_hardening.sql`.

| الشدة | الموجود | SQL |
|---|---|---|
| متوسطة | `my_ambassador_stats` يعد جامعات كل الإحالات هذا الشهر، مو إحالات السفير فقط | فلترة `x.code in (select code from mine)` |
| متوسطة | ما فيه سياسة تحديث على `teams` في الملفات، فالاشتراك مو مفتوح من الواجهة اليوم. أي سياسة تحديث لاحقة تفتح `subscription_end_date` و`plan` و`is_founder` و`price_tier` | تريقر يجمّد أعمدة الفوترة والرموز لحساب `authenticated`، وصلاحية تحديث على `name` و`university` فقط، وسياسة للقائد على صفه |
| منخفضة | `setup_progress` ما يتأكد إن `team_id` فريق الطالب | فحص `my_team_id()` |
| منخفضة | إدراج `paper_themes` ما يتأكد إن الدراسة والثيم لنفس المشروع | فحص الوجود داخل المشروع |
| منخفضة | `attach_commitment_link` يكتفي ببداية `https://` | رفض المسافات وعلامات HTML |
| تأكيد | قفل أعمدة `profiles` (٢٠٢٦-١١-٠٥) | إعادة `revoke`/`grant` نفسها |

ما لقينا جدولًا في `supabase/schema.sql` أو `supabase/migrations_applied/` بلا `enable row level security`. الجداول بلا سياسات (`push_config`، `drive_connections`، `calendar_feeds`، `whatsapp_messages`، `app_updates`، `agent_runs`) مغلقة على مفتاح الخدمة، وهذا المقصود. `validated_tools` بمكتبة مشتركة (`team_id` فاضي) مقصود: أي عضو يضيف أداة للمكتبة العامة. هذا إزعاج محتمل مو تسريب فريق.

`approved_by_reviewer` مقفول بتريقر إلا لو انحط `wesync.reviewer_action`. ما فيه دالة في المستودع تحط الإعداد هذا بعد؛ الحساب ما يقدر يستدعي `set_config` من الواجهة.

## دوال الحافة — اللي راجعناه وما تغيّر سلوكه

كل دالة يفتحها المتصفح تتحقق من JWT أو من رمز الرابط أو من سر الجدولة أو من توقيع واتساب. `moyasar-webhook` يتأكد من الدفعة عند ميسر بعد السر، مو من جسم الإشعار لحاله. سر الرابط (`?secret=`) يبقى كما هو عشان لوحة ميسر ما تنقطع؛ مقارنة السر صارت ثابتة الوقت. واتساب يتحقق من `X-Hub-Signature-256`. التقويم والدردشة مع المشرفة بدون حساب تعتمد على رمز UUID.

`commit-extract` و`app-updates` و`calendar-feed` و`whatsapp-bot` ما يرسلون للمتصفح رأس `*` أصلًا (كرون أو ميته أو تطبيق التقويم).

## واجهة

- `dangerouslySetInnerHTML` في مخطط PRISMA يهرب النص (`esc`) قبل الرسم. مشهد ويسي يرسم SVG ثابت من الكود.
- محادثة الفريق لا تفتح إلا روابط `https?://`.
- استعادة كلمة المرور ترجع لنفس الأصل والمسار، مو لرابط خارجي.
- جلسة سوبابيس في `localStorage` هذا وضع المكتبة. سرقتها تحتاج XSS؛ لذلك تقفيل الروابط وCSP.

## الاعتماديات

`npm audit fix` (بدون `--force`) شال الثغرات الحرجة. الباقي يحتاج كسر متعمد فما انمس:

- `exceljs` → `unzipper` (كتابة ملفات zip). الإصلاح المقترح ينزّل exceljs إلى 1.7 ويكسر تصدير Excel.
- `pptxgenjs` → `image-size` 1.2 (حلقة لا نهائية في محلّلات صور نادرة). النسخة المرقّعة 2.4 تغيّر واجهة المكتبة.
- `glob` / `minimatch` داخل `vite-plugin-pwa` و`exceljs`. الإصلاح ينزّل إضافة PWA نسخة قديمة.

`console.log` انشال من كود التطبيق. اللي يبقى في الحزمة داخل `livekit-client` و`pptxgenjs` الجاهزين، و`console.error` / `console.warn` باقيين.

## نسخ الموقع

`robots.txt` يسمح بـ `/` و`/welcome` و`/pricing` و`/legal/`، ويمنع `/api/` و`/j/` و`/admin/` و`/login` و`/supervisor` وملفات `.map`. الشاشات الخاصة وراء `#` فما يفهرسها الزاحف كصفحات. حزمة JS تبقى قابلة للتنزيل؛ بدون خريطة المصدر ما يرجع TypeScript الأصلي.

## باقي على المالك

1. تشغيل `supabase/PENDING_security_hardening.sql`.
2. نشر دوال الحافة المعدّلة (CORS ومسارات التخزين وميسر). نشر الواجهة على فيرسل يكفي للرؤوس والبناء.
3. HSTS فيه `preload`. لا ترسلوا النطاق لقائمة التحميل المسبق إلا إذا كل النطاقات الفرعية HTTPS.
4. مفتاح ميسر في الواجهة ما زال `pk_test_`. تبديله بـ `pk_live_` من لوحة ميسر يوم ما يشتغل الدفع الحقيقي، مو من المستودع.

## تدقيق ٢٠٢٦-١٢-٢٠ — سلامة قاعدة البيانات والأمان (فرع muse/wesync2-db-security)

فحص على محتوى الإنتاج بعد PR #52. ما انلمس الإنتاج ولا انشغّل أي SQL.

### انصلح بالكود
- **IDOR بـ drive-upload (عالية):** `meeting_minutes_id` كان يُكتب بمفتاح الخدمة
  بـ `.eq("id", …)` بس — أي حساب مسجّل يقدر يلصق ملف درايف بمحضر فريق ثانٍ.
  صار: فحص ملكية بصلاحيات المستخدم (RLS + مشروع فريقه) قبل الرفع، وحصر
  الكتابة بـ `research_project_id`، وحد حجم ٢٥ ميغا، ورسائل خطأ بدون تسريب
  `error.message` من قاعدة البيانات. (drive-team كان محصورًا صح أصلًا.)
- حارس اختبارات `src/lib/dbSecurityGuard.test.ts`: لا service_role/سر حي
  بالواجهة، متغيرات `VITE_` المسموحة بس URL/anon، حصر كتابة المحاضر،
  وكل جدول بملفات SQL عليه RLS.

### SQL بانتظار المالك
- `supabase/PENDING_2026-12-20_db_security.sql`: تدوير رابط المشرفة
  المنتهي/الملغى كل ٥ دقائق بدل ساعة (دوال RPC القديمة للمشرفة تتحقق من
  `share_token` فقط؛ نافذة الإلغاء الفعلية عليها كانت حتى ٦٠ دقيقة)،
  وFK ناقصة على `drop_items.team_id` / `drop_results.team_id` (NOT VALID).
- قبله لازم تأكيد تشغيل الملفات المعلّقة الأقدم (خصوصًا
  `PENDING_security_hardening.sql` و`PENDING_2026-12-19_supervisor_link_expiry.sql`
  و`PENDING_2026-12-19_supervisor_rubric_review.sql` و`PENDING_2026-12-19_notifications.sql`
  و`PENDING_2026-12-19_kau_fields.sql` و`PENDING_2026-12-19_evidence_doi_pmid.sql`
  وملفات ١٢-١٧) — من المستودع ما نقدر نثبت أيها انشغّل فعليًا بقاعدة الإنتاج.
- بعد دمج هذا الفرع: إعادة نشر دالة `drive-upload` من لوحة Supabase.

### تحقق نظيف (أدلة)
- ٩٦ جدولًا معرّفًا بملفات SQL، كلها `enable row level security`. الجداول بلا
  سياسات (push_config، drive_connections، calendar_feeds، whatsapp_messages،
  app_updates، agent_runs، referrals، reminder_log، supervisor_codes،
  supervisor_email_subscriptions) مغلقة على مفتاح الخدمة — مقصود.
- سياسة `using (true)` الوحيدة: قراءة `validated_tools` لأي عضو مسجّل
  (مكتبة مشتركة مقصودة). ما فيه سياسات anon على جداول.
- دوال `security definer` كلها بـ `set search_path` (فحص آلي). دوال admin_*
  تتحقق `is_super_admin()` داخليًا. قفل أعمدة profiles (الدور/الفريق/
  المشرف العام) موجود؛ دور profiles مقيد بـ check (leader/member).
- لا service_role ولا JWT ولا سر حي بالواجهة؛ `VITE_` بس URL/anon؛ مفتاح
  ميسر الظاهر `pk_test_` (نشر تجريبي مقصود). `.env` خارج git.
- كل دوال Edge الـ٢٢ توثّق نفسها: JWT للمستخدم، أو سر جدولة
  (verify_digest_secret)، أو توقيع واتساب، أو رمز رابط UUID (تقويم/مشرفة)،
  أو سر ويب هوك ميسر + تحقق من واجهة ميسر. بوابات باقة AI fail-closed
  (ai-assist/research/project/workspace/agent-skills/study-tools/drop-sort/
  rubric-analyze/chat-intel). doc-process بلا AI أصلًا.
- حاويتا التخزين (payment-proofs، drops) خاصتان وسياساتهما محصورة بأول
  مقطع مسار = team_id. share_token فريد (unique index). ٢١١ مرجع FK.
- رؤوس vercel.json (HSTS/CSP/frame-ancestors none) موجودة من تدقيق ١٢-١٧.

### باقٍ / BLOCKED
- حالة قاعدة الإنتاج الحقيقية (أي PENDING انشغّل، سياسات حية، منح anon
  فعلية) ما تُثبت من المستودع — تحتاج فحص لوحة Supabase أو SQL قراءة فقط
  من المالك. لا يوجد supabase/config.toml بالمستودع، فإعدادات verify_jwt
  لكل دالة مو موثقة بالكود (موثقة بتعليقات الدوال فقط).
- دوال RPC المشرفة القديمة ما تتحقق من الانتهاء/الإلغاء بنفسها؛ الاعتماد
  على تدوير الرمز (٥ دقائق بعد ملف SQL أعلاه). إصلاح جذري كامل = إضافة
  فحص `supervisor_link_team(p_token)` داخل كل دالة — يحتاج تحققًا حيًا
  بقاعدة البيانات قبل إعادة تعريف ~٢٥ دالة.
- `validated_tools`: أي عضو مسجّل يقدر يضيف للمكتبة المشتركة (إزعاج محتمل،
  مو تسريب) — قرار منتج.
- Moyasar ما زال pk_test (قرار/حساب مالك).
