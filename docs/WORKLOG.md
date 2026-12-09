# سجل العمل المشترك — Claude × Grok

اقرأ `AGENTS.md` أول. أحدث سطر فوق. الصيغة:
`التاريخ · الوكيل · الفرع · الحالة (شغال/خلص/معلّق) · وش · الملفات`

## شغال الحين / معلّق
- ٢٠٢٦-١٢-٠٩ · Claude · الإنتاج · خلص (الواجهة) / معلّق SQL · «طلبات الدكتورة» `src/pages/Requests.tsx` على `/requests`:
  كل طلب منها بمكان واحد + وين ينسلّم (ملف أو رابط) + «سلّمناه» ← إيصال للدكتورة. يحتاج المالك يشغّل
  `supabase/PENDING_2026-12-08_supervisor_requests.sql` (عمود proof_url + دالتين). لا تعدّلون جدول commitments بدون ما تشوفونه.
- ٢٠٢٦-١٢-٠٩ · Claude · الإنتاج · خلص · «مهارات ويسي» `src/pages/AgentSkills.tsx` على `/research-search/skills`: ثيمات الدراسات
  ومسودة المناقشة. السيرفر دالة لحالها `supabase/functions/agent-skills` (منشورة v1) — ما لمسنا `project-agent`.
  الاستشهادات من مكتبة الأدلة بس. الجاي: باقي قائمة الـ٢٠ (انظر ROADMAP «٢٠ إضافة»).
- ٢٠٢٦-١٢-٠٨ · Claude · الإنتاج · خلص · صفحة هبوط جديدة `src/pages/WesyncLanding.tsx` (+ `styles/landing-ws.css`، بأسلوب Luma، قانون اللون)
  على «/» و«/welcome» (القديمة باقية على `/welcome-bright`)، والدخول/التسجيل `Login.tsx` صار داكن ومقسوم مع `StageMedia` (منطق الدخول ما تغيّر).
  عرض البداية ٢٠٪ لأول ٣ شهور: `lib/plans` + `CheckoutModal` + `moyasar-webhook` v32 — تشغّل ملف SQL (`migrations_applied/2026-12-08_intro_offer.sql`، تأكدنا من العمود).
  `ai-assist/billing.ts` تعدّل بالريبو بس، ما انشر (الدالة ملفات كثيرة).
- ٢٠٢٦-١٢-٠٨ · Claude · الإنتاج · خلص · نوافذ «المسرح» (`StageModal`) انربطت: الترحيب على أزرار «ابدأوا» بصفحة الهبوط،
  `StageWatchers` بالـLayout (طلبات الدكتورة الجديدة للقائد ← تحذير التجربة ≤٣ أيام مرة باليوم ← عرض الباقة مرة بنص التجربة)،
  و`askConfirm()` بدل `window.confirm` (٦ أماكن). أي تأكيد جديد استخدموا `askConfirm` مو `window.confirm`.
- ٢٠٢٦-١٢-٠٨ · Claude · `claude/publish-grok-blue` ← الإنتاج · خلص · نشر شغل Grok (main) على wesyncapp.com بطلب المالك، مع إصلاحات:
  عناوين `opal.css` البيضاء صارت داخل صفحات التطبيق بس (`div[data-sec]`)، صفحة البحث عن الدراسات رجعت على
  `/research-search/studies` (Grok بدّلها بالمحادثة) مع الدليل والعدّاد و«جهّزوا لنا البداية»، وزر لها في المحادثة.
  باقي: بطاقة المقترح وزر «ارموا ملف» لسه برتقالي.
- ٢٠٢٦-١٢-٠٨ · Grok · `main` · معلّق: ينتقل لفرع `grok/…` · ويسي محادثة (`src/pages/AiChat.tsx`)، المكتبة، خلفية `src/styles/opal.css`.
  ملاحظات المراجعة (Claude):
  1. `opal.css` يفرض `h1, h2 { color:#fff !important }` على الوضع الأسود ← عنوان صفحة الهبوط (`.bl-h1`) أبيض على فاتح. لازم يتحدد بصفحات الداشبورد بس.
  2. لون الوضع الأسود تغيّر من `#FF6A00` إلى `#3E73C4` في `ThemeContext.tsx` بدون قرار المالك (انظر AGENTS.md §5).
  3. `ece1fc8` شال من `ResearchSearch.tsx`: دليل «كيف تشتغل» وعدّاد البحث الشهري و `AgentKickstart` لين يمشي البناء ← لازم ترجع.
- ٢٠٢٦-١٢-٠٨ · Claude · `design-system-phase1` (محلي، ما انرفع) · معلّق على المالك · المرحلة ١ من نظام التصميم: `design/tokens.json` ← `src/styles/tokens.css` مع جسر للأسماء القديمة، بدون حذف.
  تتعارض مع `wesync-reset` (جلسة Claude ثانية، تحذف ٢٥ ملف CSS). المالك يختار وحدة.
- ٢٠٢٦-١١-٢٧ · Claude · — · موقوف بطلب المالك · Wesync Meet: الجاي A6 (المشرفة تدخل المكالمة) ثم A2–A5. التفاصيل في `docs/ROADMAP.md`.

## خلص
- ٢٠٢٦-١٢-٠٨ · #10 بطاقات صور الكانفس، #9 الجوال على iOS/Android ← في الإنتاج.
