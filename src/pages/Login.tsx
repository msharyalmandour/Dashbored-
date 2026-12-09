import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { ChevronRight, Gift, Info, Users } from "lucide-react";
import WLogo from "../components/brand/WLogo";
import { useAuth } from "../context/AuthContext";
import { demoCredentials, teamMembers } from "../data/mockData";
import Logo from "../components/Logo";
import LangToggle from "../components/ui/LangToggle";
import { tr } from "../lib/i18n";
import { clearSignupRef, parseRef, storedSignupRef } from "../lib/signupSource";
import "../styles/auth-ws.css";
import "../styles/auth-cosmos.css";

/** اقتراحات جاهزة بخانة "الجامعة" وقت التسجيل — الحقل نص حر أصلًا
    (datalist)، فأي جامعة مو بالقائمة تُكتب يدويًا بدون أي قيد */
const saudiUniversities = [
  tr("جامعة الملك سعود"),
  tr("جامعة الملك عبدالعزيز"),
  tr("جامعة الملك فيصل"),
  tr("جامعة الملك خالد"),
  tr("جامعة الأميرة نورة بنت عبدالرحمن"),
  tr("جامعة أم القرى"),
  tr("جامعة طيبة"),
  tr("جامعة القصيم"),
  tr("جامعة الجوف"),
  tr("جامعة تبوك"),
  tr("جامعة نجران"),
  tr("جامعة الباحة"),
  tr("جامعة حائل"),
  tr("جامعة جازان"),
  tr("جامعة الحدود الشمالية"),
  tr("جامعة شقراء"),
  tr("جامعة الإمام عبدالرحمن بن فيصل"),
  tr("جامعة الطائف"),
  tr("الجامعة السعودية الإلكترونية"),
  tr("جامعة الأمير سطام بن عبدالعزيز"),
  tr("جامعة الإمام محمد بن سعود الإسلامية"),
];

/** لحظة انتقال سينمائية عند نجاح الدخول: تلاشي لطبقة داكنة + تكبير خفيف
    للشعار — بدل القطع الفجائي المباشر للوحة الفريق */
function SuccessTransition() {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#05060c] animate-[success-fade_0.5s_ease-out_forwards]">
      <div className="animate-[success-pulse_0.65s_ease-out_forwards]">
        <Logo size={72} />
      </div>
    </div>
  );
}

export default function Login() {
  const { currentUser, mode, loginAsMock, signInWithPassword, signUpWithPassword, resetPassword } =
    useAuth();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const inviteTeamId = searchParams.get("team");
  // رابط دعوة على مهمة محددة (?task=) — نحفظها، وبعد الدخول يوصل عليها مباشرة (PendingTaskRedirect)
  const inviteTaskId = searchParams.get("task");
  useEffect(() => {
    if (!inviteTaskId) return;
    try {
      localStorage.setItem("wesync.pendingTask", inviteTaskId);
    } catch {
      /* تخزين غير متاح */
    }
  }, [inviteTaskId]);
  // ?ref= بالرابط أو المحفوظ من أول فتح للموقع (رابط المشرفة يوصل للرئيسية قبل الـ #)
  const refRaw = searchParams.get("ref") ?? storedSignupRef();
  const { code: referralCode, source: signupSource } = parseRef(refRaw);

  // نلتقط هل المستخدمة كانت مسجلة دخولها أصلًا وقت أول تحميل للصفحة (زي
  // استرجاع جلسة محفوظة) — عشان ما نشغّل حركة الاحتفال إلا لما تسجّل دخول
  // فعلي بهذي الزيارة، مو كل مرة يفتح فيها كومبوننت اللوقن
  const wasLoggedInOnMount = useRef(!!currentUser);
  const [celebrating, setCelebrating] = useState(false);
  const [readyToNavigate, setReadyToNavigate] = useState(false);

  useLayoutEffect(() => {
    if (currentUser && !wasLoggedInOnMount.current) {
      setCelebrating(true);
    }
  }, [currentUser]);

  useEffect(() => {
    if (!celebrating) return;
    const t = setTimeout(() => setReadyToNavigate(true), 650);
    return () => clearTimeout(t);
  }, [celebrating]);

  const [isSignUp, setIsSignUp] = useState(!!inviteTeamId || !!referralCode || !!signupSource || searchParams.has("signup"));
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [gender, setGender] = useState<"male" | "female">("female");
  const [university, setUniversity] = useState("");
  const [showManualTeamCode, setShowManualTeamCode] = useState(false);
  const [manualTeamCode, setManualTeamCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetSent, setResetSent] = useState(false);
  const [resetSubmitting, setResetSubmitting] = useState(false);

  const [universityId, setUniversityId] = useState("");
  const [mockPassword, setMockPassword] = useState("");
  const [mockError, setMockError] = useState<string | null>(null);
  const [showDemoCreds, setShowDemoCreds] = useState(false);

  if (currentUser && wasLoggedInOnMount.current) {
    const f = (location.state as { from?: Location })?.from;
    const from = f ? `${f.pathname}${f.search ?? ""}` : "/";
    return <Navigate to={from} replace />;
  }
  if (readyToNavigate) {
    const f = (location.state as { from?: Location })?.from;
    const from = f ? `${f.pathname}${f.search ?? ""}` : "/";
    return <Navigate to={from} replace />;
  }
  if (celebrating) {
    return <SuccessTransition />;
  }

  const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    // احتياط لو رابط الدعوة ما وصل بالتاق (مثلًا انفتح داخل متصفح واتساب
    // وضاع جزء الرابط) — العضو يقدر يلصق رمز الفريق يدويًا بدلًا منه
    const trimmedManualCode = manualTeamCode.trim();
    if (isSignUp && !inviteTeamId && trimmedManualCode && !UUID_RE.test(trimmedManualCode)) {
      setError(tr("رمز الفريق غير صحيح — تأكدي إنك نسختيه كامل من صفحة الفريق."));
      return;
    }
    const effectiveTeamId = inviteTeamId ?? (trimmedManualCode || undefined);

    setSubmitting(true);
    const result = isSignUp
      ? await signUpWithPassword(
          email,
          password,
          name,
          gender,
          effectiveTeamId,
          referralCode,
          effectiveTeamId ? undefined : university || undefined,
          signupSource,
        )
      : await signInWithPassword(email, password);

    setSubmitting(false);
    if (result.error) setError(result.error);
    else if (isSignUp) {
      clearSignupRef();
      setError(tr("تم إنشاء الحساب! تحقق من بريدك الإلكتروني لتأكيد الحساب ثم سجّل دخولك."));
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError(null);
    setResetSubmitting(true);
    const result = await resetPassword(resetEmail);
    setResetSubmitting(false);
    if (result.error) setResetError(result.error);
    else setResetSent(true);
  };

  const handleMockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setMockError(null);
    const match = demoCredentials.find(
      (c) => c.universityId === universityId.trim() && c.password === mockPassword,
    );
    if (!match) {
      setMockError(tr("الرقم الجامعي أو كلمة المرور غير صحيحة — جرّب البيانات التجريبية تحت."));
      return;
    }
    loginAsMock(match.memberId);
  };

  /** رسائل تحقق المتصفح الافتراضية (زي "Please fill out this field") تطلع
      بلغة المتصفح نفسه مو بلغة الصفحة — فتظهر بالإنجليزي لأي زائر متصفحه
      مو عربي، بموقع عربي بالكامل. نستبدلها برسالة عربية واضحة بدل كذا. */
  const arabicInvalidHandler =
    (requiredMsg: string, formatMsg?: string) => (e: React.InvalidEvent<HTMLInputElement>) => {
      const el = e.currentTarget;
      if (el.validity.valueMissing) el.setCustomValidity(requiredMsg);
      else if ((el.validity.typeMismatch || el.validity.tooShort) && formatMsg) el.setCustomValidity(formatMsg);
      else el.setCustomValidity("");
    };
  const clearValidity = (e: React.ChangeEvent<HTMLInputElement>) => e.currentTarget.setCustomValidity("");

  // في النسخة التجريبية (mock) ما فيه إنشاء حساب، فعنوان الإنشاء يطلع بس بالوضع الحقيقي
  const signUpView = isSignUp && mode === "supabase";
  const switchTo = (up: boolean) => {
    setIsSignUp(up);
    setError(null);
  };

  /* التسجيل والدخول بنفس تركيب شاشة اشتراك TradingView (طلب المالك 2026-12-09): مسرح كوني، عنوان كبير، شريط، تبويبين،
     كرت داكن فيه الحقول كسطور، وزر أبيض واحد. نفس المنطق بالضبط: التسجيل، الدخول، الاسترجاع، رابط الفريق، رمز الدعوة، الإحالة، والتجريبي. */
  return (
    <div className="au2 photo">
      {/* صورة حقيقية غامقة متدرّجة فوق (الاتجاه A اللي اختاره المالك 2026-12-09) */}
      <div className="au2-photo" style={{ backgroundImage: `url(/auth/${signUpView ? "community" : "walk"}.webp)` }} aria-hidden />
      <header className="au2-top">
        <Link to="/" className="au2-back" aria-label={tr("Wesync — الصفحة الرئيسية")}>
          <ChevronRight size={22} aria-hidden />
          {tr("رجوع")}
        </Link>
        <span className="au2-logo">
          <WLogo size={34} />
        </span>
        <LangToggle className="border-white/15 !bg-transparent !text-white hover:bg-white/5" />
      </header>

      <main className="au2-main">
        <span className="au2-kick">Wesync</span>
        <h1 key={isForgotPassword ? "f" : signUpView ? "s" : "l"}>{isForgotPassword ? tr("نسيتوها؟") : signUpView ? tr("ابدأوا") : tr("هلا من جديد")}</h1>
        {inviteTeamId && mode === "supabase" ? (
          <span className="au2-pill">
            <Users size={16} aria-hidden />
            {tr("دعوة انضمام لفريق بحثي")}
          </span>
        ) : !inviteTeamId && referralCode && mode === "supabase" && signUpView ? (
          <span className="au2-pill" title={tr("لما تبدأون فعليًا تاخذون أسبوعين هدية أنتم وهم، ولما تشتركون شهر")}>
            <Gift size={16} aria-hidden />
            {tr("دعوة من فريق — هدية لكم ولهم")}
          </span>
        ) : (
          <span className="au2-pill" title={tr("ما نطلب بطاقة دفع، وما فيه تجديد تلقائي")}>
            {isForgotPassword ? tr("نرسل لكم رابط على بريدكم") : signUpView ? tr("14 يوم مجانًا · بدون بطاقة") : tr("كمّلوا من وين وقفتوا")}
            <Info size={16} aria-hidden />
          </span>
        )}

        {mode === "supabase" && !isForgotPassword && (
          <div className="au2-tabs" role="tablist" aria-label={tr("حساب جديد أو دخول")}>
            <button type="button" role="tab" aria-selected={isSignUp} onClick={() => switchTo(true)}>
              {tr("حساب جديد")}
            </button>
            <button type="button" role="tab" aria-selected={!isSignUp} onClick={() => switchTo(false)}>
              {tr("دخول")}
            </button>
          </div>
        )}

        <div className="au2-box">
          {mode === "supabase" && isForgotPassword ? (
            resetSent ? (
              <p className="au2-ok">{tr("تم إرسال رابط إعادة تعيين كلمة المرور لبريدك — تحقق منه واضغط الرابط لتعيين كلمة مرور جديدة.")}</p>
            ) : (
              <form onSubmit={handleResetSubmit} className="au2-form">
                <div className="au2-card">
                  <label className="au2-row">
                    <span>{tr("البريد الجامعي")}</span>
                    <input
                      required
                      type="email"
                      autoComplete="email"
                      value={resetEmail}
                      onChange={(e) => {
                        clearValidity(e);
                        setResetEmail(e.target.value);
                      }}
                      onInvalid={arabicInvalidHandler(tr("البريد الإلكتروني مطلوب"), tr("صيغة البريد الإلكتروني غير صحيحة"))}
                      placeholder="you@example.com"
                      dir="ltr"
                    />
                  </label>
                </div>
                {resetError && <p className="au2-err">{resetError}</p>}
                <button type="submit" disabled={resetSubmitting} className="au2-cta">
                  {resetSubmitting ? "..." : tr("إرسال رابط إعادة التعيين")}
                </button>
              </form>
            )
          ) : mode === "supabase" ? (
            <form onSubmit={handleSubmit} className="au2-form">
              <div className="au2-card">
                {isSignUp && (
                  <label className="au2-row">
                    <span>{tr("الاسم الكامل")}</span>
                    <input
                      required
                      value={name}
                      onChange={(e) => {
                        clearValidity(e);
                        setName(e.target.value);
                      }}
                      onInvalid={arabicInvalidHandler(tr("الاسم الكامل مطلوب"))}
                      placeholder={tr("مثال: سارة العتيبي")}
                      autoComplete="name"
                    />
                  </label>
                )}
                {isSignUp && (
                  <div className="au2-row seg">
                    <span>{tr("نخاطبك بـ")}</span>
                    <div className="au2-seg" role="radiogroup">
                      {(
                        [
                          ["female", tr("أنتِ")],
                          ["male", tr("أنتَ")],
                        ] as const
                      ).map(([g, label]) => (
                        <button key={g} type="button" role="radio" aria-checked={gender === g} onClick={() => setGender(g)}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
                <label className="au2-row">
                  <span>{tr("البريد الجامعي")}</span>
                  <input
                    required
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      clearValidity(e);
                      setEmail(e.target.value);
                    }}
                    onInvalid={arabicInvalidHandler(tr("البريد الإلكتروني مطلوب"), tr("صيغة البريد الإلكتروني غير صحيحة"))}
                    placeholder="you@example.com"
                    dir="ltr"
                  />
                </label>
                <label className="au2-row">
                  <span>{tr("كلمة المرور")}</span>
                  <input
                    required
                    type="password"
                    autoComplete={isSignUp ? "new-password" : "current-password"}
                    minLength={6}
                    value={password}
                    onChange={(e) => {
                      clearValidity(e);
                      setPassword(e.target.value);
                    }}
                    onInvalid={arabicInvalidHandler(tr("كلمة المرور مطلوبة"), tr("كلمة المرور لازم تكون 6 أحرف على الأقل"))}
                    placeholder="••••••••"
                    dir="ltr"
                  />
                </label>
                {isSignUp && !inviteTeamId && !manualTeamCode.trim() && (
                  <label className="au2-row">
                    <span>
                      {tr("الجامعة ")}
                      <small>{tr("(اختياري)")}</small>
                    </span>
                    <input list="university-options" value={university} onChange={(e) => setUniversity(e.target.value)} placeholder={tr("مثال: جامعة الملك سعود")} />
                    <datalist id="university-options">
                      {saudiUniversities.map((u) => (
                        <option key={u} value={u} />
                      ))}
                    </datalist>
                  </label>
                )}
                {isSignUp && !inviteTeamId && showManualTeamCode && (
                  <label className="au2-row">
                    <span>{tr("رمز دعوة الفريق")}</span>
                    <input value={manualTeamCode} onChange={(e) => setManualTeamCode(e.target.value)} placeholder={tr("الصقيه من صفحة الفريق عند قائدة فريقكم")} dir="ltr" />
                  </label>
                )}
              </div>
              {error && <p className="au2-err">{error}</p>}
              <button type="submit" disabled={submitting} className="au2-cta">
                {submitting ? "..." : isSignUp ? tr("أنشئ حسابي") : tr("تسجيل الدخول")}
              </button>
              {isSignUp && !inviteTeamId && !showManualTeamCode && (
                <button type="button" onClick={() => setShowManualTeamCode(true)} className="au2-link">
                  {tr("عندك رمز دعوة من فريقك؟ ")}
                  <b>{tr("ادخله هنا")}</b>
                </button>
              )}
              {!isSignUp && (
                <button
                  type="button"
                  onClick={() => {
                    setIsForgotPassword(true);
                    setError(null);
                  }}
                  className="au2-link"
                >
                  {tr("نسيت كلمة المرور؟")}
                </button>
              )}
            </form>
          ) : (
            <>
              <form onSubmit={handleMockSubmit} className="au2-form">
                <div className="au2-card">
                  <label className="au2-row">
                    <span>{tr("الرقم الجامعي")}</span>
                    <input required inputMode="numeric" value={universityId} onChange={(e) => setUniversityId(e.target.value)} placeholder="442100154" dir="ltr" />
                  </label>
                  <label className="au2-row">
                    <span>{tr("كلمة المرور")}</span>
                    <input required type="password" value={mockPassword} onChange={(e) => setMockPassword(e.target.value)} placeholder="••••••••" dir="ltr" />
                  </label>
                </div>
                {mockError && <p className="au2-err">{mockError}</p>}
                <button type="submit" className="au2-cta">
                  {tr("تسجيل الدخول")}
                </button>
              </form>
              <button onClick={() => setShowDemoCreds((s) => !s)} className="au2-link">
                {showDemoCreds ? tr("إخفاء بيانات الدخول التجريبية") : tr("عرض بيانات الدخول التجريبية")}
              </button>
              {showDemoCreds && (
                <div className="au2-card au2-demo">
                  {demoCredentials.map((c) => {
                    const member = teamMembers.find((m) => m.id === c.memberId)!;
                    return (
                      <button
                        key={c.memberId}
                        type="button"
                        onClick={() => {
                          setUniversityId(c.universityId);
                          setMockPassword(c.password);
                          setMockError(null);
                        }}
                      >
                        <span>
                          {member.name}
                          {member.role === "leader" && <small>{tr("(قائدة الفريق)")}</small>}
                        </span>
                        <span dir="ltr">
                          {c.universityId} / {c.password}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
              <p className="au2-fine">{tr("هذا تسجيل دخول تجريبي بمحاكاة بوابة الطالب — لتفعيل تسجيل دخول حقيقي بالبريد الجامعي وكلمة المرور، أضف مفاتيح Supabase في متغيرات البيئة (راجع ملف .env.example).")}</p>
            </>
          )}
          {mode === "supabase" && isForgotPassword && (
            <button
              onClick={() => {
                setIsForgotPassword(false);
                setResetSent(false);
                setResetError(null);
              }}
              className="au2-link"
            >
              {tr("الرجوع لتسجيل الدخول")}
            </button>
          )}
        </div>
        <p className="au2-legal">
          {tr("بالمتابعة توافقون على ")}
          <Link to="/legal/terms">{tr("الشروط")}</Link>
          {tr(" و")}
          <Link to="/legal/privacy">{tr("الخصوصية")}</Link>
        </p>
      </main>
    </div>
  );
}
