import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";
import { Gift, Users } from "lucide-react";
import WLogo from "../components/brand/WLogo";
import { useAuth } from "../context/AuthContext";
import { demoCredentials, teamMembers } from "../data/mockData";
import Logo from "../components/Logo";
import LangToggle from "../components/ui/LangToggle";
import { tr } from "../lib/i18n";
import { clearSignupRef, parseRef, storedSignupRef } from "../lib/signupSource";
import "../styles/auth-ws.css";
import { StageMedia, type StageSlide } from "../components/ui/StageModal";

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

const SIGNUP_SLIDES: StageSlide[] = [
  { img: "/ph/t1.webp", kicker: tr("الفريق"), title: tr("فريق واحد، خطوة كل أسبوع"), sub: tr("كل واحد يعرف وش عليه، وويسي يذكّركم."), label: tr("الفريق") },
  { img: "/ph/m4.webp", kicker: tr("اجتماعات"), title: tr("اجتماع يكتب محضره بنفسه"), sub: tr("نص حي ومحضر جاهز ومهام."), label: tr("الاجتماعات") },
  { img: "/ph/m1.webp", kicker: tr("الدكتورة"), title: tr("طلبات الدكتورة ما تضيع"), sub: tr("وتتابعكم من لوحتها مجانًا."), label: tr("الدكتورة") },
  { img: "/ph/s4.webp", kicker: tr("بحث"), title: tr("دراسات حقيقية، بالعربي"), sub: tr("PubMed وOpenAlex وCrossref بضغطة."), label: tr("البحث") },
];
const LOGIN_SLIDES: StageSlide[] = [
  { img: "/ph/t2.webp", kicker: tr("ويسي"), title: tr("فريقكم ينتظركم"), sub: tr("نكمّل من وين وقفتوا؟"), label: tr("هلا") },
  { img: "/ph/w2.webp", kicker: tr("المقترح"), title: tr("فصل فصل، بدون ضغط"), sub: tr("ويسي يرتّب كلامكم، والكتابة منكم."), label: tr("المقترح") },
  { img: "/ph/t3.webp", kicker: tr("المناقشة"), title: tr("تدخلون المناقشة واثقين"), sub: tr("أسئلة اللجنة من بحثكم نفسه."), label: tr("المناقشة") },
];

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
  // أمان: بعد ثانيتين ونص نوقف حركة الظهور، عشان النموذج يبان حتى لو المتصفح ما شغّل الحركة
  const [blDone, setBlDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setBlDone(true), 2500);
    return () => clearTimeout(t);
  }, []);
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

  const inputClass =
    "w-full rounded-2xl border border-white/10 bg-[#0c0e14] px-[18px] py-3.5 text-base text-white outline-none transition-[border-color,box-shadow] placeholder:text-[#aeb8c9]/60 focus:border-[#4c8df6] focus:shadow-[0_0_0_4px_rgba(76,141,246,0.18)]";
  const glowButtonClass =
    "w-full rounded-full bg-white py-4 text-lg font-semibold text-[#04101f] transition hover:shadow-[0_0_0_5px_rgba(142,180,255,0.22)] disabled:opacity-60";
  // في النسخة التجريبية (mock) ما فيه إنشاء حساب، فعنوان الإنشاء يطلع بس بالوضع الحقيقي
  const signUpView = isSignUp && mode === "supabase";

  return (
    <div className={`wau${blDone ? " done" : ""}`}>
      <div className="wau-grid">
        <div className="wau-form">
          <main className="flex w-full flex-1 flex-col justify-center py-6">
            <div className="wau-pop mx-auto w-full max-w-[440px] text-white">
              <div className="mb-7 space-y-5">
                <div className="flex items-center justify-between gap-3">
                  <Link to="/" aria-label={tr("Wesync — الصفحة الرئيسية")} className="flex items-center gap-2.5 font-kufi text-xl font-extrabold">
                    <WLogo size={32} />
                    Wesync
                  </Link>
                  <div className="flex items-center gap-3">
                  {mode === "supabase" && !isForgotPassword && (
                    <button
                      type="button"
                      onClick={() => {
                        setIsSignUp((v) => !v);
                        setError(null);
                      }}
                      className="text-sm text-[#aeb8c9]"
                    >
                      {isSignUp ? (
                        <>{tr("عندك حساب؟ ")}<span className="text-[#8eb4ff]">{tr("ادخل")}</span>
                        </>
                      ) : (
                        <>{tr("ما عندك حساب؟ ")}<span className="text-[#8eb4ff]">{tr("أنشئ واحد")}</span>
                        </>
                      )}
                    </button>
                  )}
                    <LangToggle className="border-white/15 !bg-transparent !text-white hover:bg-white/5" />
                  </div>
                </div>
                <div>
                  <h1 className="text-[34px] font-normal leading-[1.25] sm:text-[42px]">
                    {isForgotPassword ? (
                      tr("استرجاع كلمة المرور")
                    ) : signUpView ? (
                      <>{tr("ابدأوا بحثكم")}<br />{tr("بالترتيب الصح.")}</>
                    ) : (
                      <>{tr("هلا من جديد")}</>
                    )}
                  </h1>
                  {signUpView && !isForgotPassword && (
                    <p className="mt-2 font-light text-[#aeb8c9]">{tr("14 يوم مجانًا كاملة، بدون بطاقة دفع.")}</p>
                  )}
                  {inviteTeamId && mode === "supabase" && (
                    <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#1a3d8c]/50 px-3 py-1 text-xs font-bold text-[#8eb4ff]">
                      <Users size={13} />{tr("دعوة انضمام لفريق بحثي — أكملوا التسجيل بالأسفل")}</span>
                  )}
                  {!inviteTeamId && referralCode && mode === "supabase" && (
                    <span className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-[#1a3d8c]/50 px-3 py-1 text-xs font-bold text-[#8eb4ff]">
                      <Gift size={13} />{tr("دعوة من فريق بحثي — أنشئوا حسابكم وابدأوا تجربة 14 يوم مجانية. لما تبدأون فعليًا تاخذون أسبوعين هدية أنتم وهم، ولما تشتركون شهر 🎉")}</span>
                  )}
                </div>
              </div>

              {mode === "supabase" && isForgotPassword ? (
                <>
                  {resetSent ? (
                    <p className="rounded-xl bg-[#1a3d8c]/50 px-3 py-3 text-center text-sm font-semibold text-[#8eb4ff]">{tr("تم إرسال رابط إعادة تعيين كلمة المرور لبريدك — تحقق منه واضغط الرابط لتعيين كلمة مرور جديدة.")}</p>
                  ) : (
                    <form onSubmit={handleResetSubmit} className="space-y-3">
                      <label className="block text-sm">
                        <span className="mb-2 block font-semibold">{tr("البريد الجامعي")}</span>
                        <input
                          required
                          type="email"
                          autoComplete="email"
                          value={resetEmail}
                          onChange={(e) => {
                            clearValidity(e);
                            setResetEmail(e.target.value);
                          }}
                          onInvalid={arabicInvalidHandler(
                            tr("البريد الإلكتروني مطلوب"),
                            tr("صيغة البريد الإلكتروني غير صحيحة"),
                          )}
                          className={inputClass}
                          placeholder="you@example.com"
                          dir="ltr"
                        />
                      </label>

                      {resetError && (
                        <p className="rounded-xl border border-[#8eb4ff]/40 bg-[#102454]/70 px-3 py-2 text-sm font-medium text-white">
                          {resetError}
                        </p>
                      )}

                      <button type="submit" disabled={resetSubmitting} className={glowButtonClass}>
                        {resetSubmitting ? "..." : tr("إرسال رابط إعادة التعيين")}
                      </button>
                    </form>
                  )}

                  <button
                    onClick={() => {
                      setIsForgotPassword(false);
                      setResetSent(false);
                      setResetError(null);
                    }}
                    className="mt-4 w-full text-center text-sm font-semibold text-[#8eb4ff] hover:underline"
                  >{tr("الرجوع لتسجيل الدخول")}</button>
                </>
              ) : mode === "supabase" ? (
                <>
                  <form onSubmit={handleSubmit} className="space-y-3">
                    {isSignUp && (
                      <label className="block text-sm">
                        <span className="mb-2 block font-semibold">{tr("الاسم الكامل")}</span>
                        <input
                          required
                          value={name}
                          onChange={(e) => {
                            clearValidity(e);
                            setName(e.target.value);
                          }}
                          onInvalid={arabicInvalidHandler(tr("الاسم الكامل مطلوب"))}
                          className={inputClass}
                          placeholder={tr("مثال: سارة العتيبي")}
                        />
                      </label>
                    )}
                    {isSignUp && (
                      <div className="text-sm">
                        <span className="mb-2 block font-semibold">{tr("نخاطبك بـ")}</span>
                        <div className="flex rounded-full border border-white/10 bg-[#0c0e14] p-1">
                          {(
                            [
                              ["female", tr("أنتِ")],
                              ["male", tr("أنتَ")],
                            ] as const
                          ).map(([g, label]) => (
                            <button
                              key={g}
                              type="button"
                              onClick={() => setGender(g)}
                              aria-pressed={gender === g}
                              className={`flex-1 rounded-full px-3 py-2.5 text-sm font-semibold transition-colors ${
                                gender === g
                                  ? "bg-white text-[#04101f]"
                                  : "text-[#aeb8c9] hover:text-white"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                    <label className="block text-sm">
                      <span className="mb-2 block font-semibold">{tr("البريد الجامعي")}</span>
                      <input
                        required
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          clearValidity(e);
                          setEmail(e.target.value);
                        }}
                        onInvalid={arabicInvalidHandler(
                          tr("البريد الإلكتروني مطلوب"),
                          tr("صيغة البريد الإلكتروني غير صحيحة"),
                        )}
                        className={inputClass}
                        placeholder="you@example.com"
                        dir="ltr"
                      />
                    </label>
                    <label className="block text-sm">
                      <span className="mb-2 block font-semibold">{tr("كلمة المرور")}</span>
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
                        onInvalid={arabicInvalidHandler(
                          tr("كلمة المرور مطلوبة"),
                          tr("كلمة المرور لازم تكون 6 أحرف على الأقل"),
                        )}
                        className={inputClass}
                        placeholder="••••••••"
                        dir="ltr"
                      />
                    </label>

                    {isSignUp && !inviteTeamId && !manualTeamCode.trim() && (
                      <label className="block text-sm">
                        <span className="mb-2 block font-semibold">{tr("الجامعة ")}<span className="font-normal text-[#aeb8c9]">{tr("(اختياري)")}</span>
                        </span>
                        <input
                          list="university-options"
                          value={university}
                          onChange={(e) => setUniversity(e.target.value)}
                          className={inputClass}
                          placeholder={tr("مثال: جامعة الملك سعود")}
                        />
                        <datalist id="university-options">
                          {saudiUniversities.map((u) => (
                            <option key={u} value={u} />
                          ))}
                        </datalist>
                      </label>
                    )}
                    {isSignUp && !inviteTeamId && showManualTeamCode && (
                      <label className="block text-sm">
                        <span className="mb-2 block font-semibold">{tr("رمز دعوة الفريق")}</span>
                        <input
                          value={manualTeamCode}
                          onChange={(e) => setManualTeamCode(e.target.value)}
                          className={inputClass}
                          placeholder={tr("الصقيه من صفحة الفريق عند قائدة فريقكم")}
                          dir="ltr"
                        />
                      </label>
                    )}
                    {error && (
                      <p className="rounded-xl border border-[#8eb4ff]/40 bg-[#102454]/70 px-3 py-2 text-sm font-medium text-white">
                        {error}
                      </p>
                    )}

                    <button type="submit" disabled={submitting} className={glowButtonClass}>
                      {submitting ? "..." : isSignUp ? tr("أنشئ حسابي") : tr("تسجيل الدخول")}
                    </button>
                    {isSignUp && !inviteTeamId && !showManualTeamCode && (
                      <button
                        type="button"
                        onClick={() => setShowManualTeamCode(true)}
                        className="block w-full text-center text-sm text-[#aeb8c9]"
                      >{tr("عندك رمز دعوة من فريقك؟ ")}<span className="text-[#8eb4ff]">{tr("ادخله هنا")}</span>
                      </button>
                    )}
                  </form>

                  {!isSignUp && (
                    <button
                      onClick={() => {
                        setIsForgotPassword(true);
                        setError(null);
                      }}
                      className="mt-3 w-full text-center text-xs font-semibold text-[#aeb8c9] hover:text-[#8eb4ff] hover:underline"
                    >{tr("نسيت كلمة المرور؟")}</button>
                  )}

                </>
              ) : (
                <>
                  <form onSubmit={handleMockSubmit} className="space-y-3">
                    <label className="block text-sm">
                      <span className="mb-2 block font-semibold">{tr("الرقم الجامعي")}</span>
                      <input
                        required
                        inputMode="numeric"
                        value={universityId}
                        onChange={(e) => setUniversityId(e.target.value)}
                        className={inputClass}
                        placeholder="442100154"
                        dir="ltr"
                      />
                    </label>
                    <label className="block text-sm">
                      <span className="mb-2 block font-semibold">{tr("كلمة المرور")}</span>
                      <input
                        required
                        type="password"
                        value={mockPassword}
                        onChange={(e) => setMockPassword(e.target.value)}
                        className={inputClass}
                        placeholder="••••••••"
                        dir="ltr"
                      />
                    </label>

                    {mockError && (
                      <p className="rounded-xl border border-[#8eb4ff]/40 bg-[#102454]/70 px-3 py-2 text-sm font-medium text-white">
                        {mockError}
                      </p>
                    )}

                    <button type="submit" className={glowButtonClass}>{tr("تسجيل الدخول")}</button>
                  </form>

                  <button
                    onClick={() => setShowDemoCreds((s) => !s)}
                    className="mt-4 w-full text-center text-sm font-semibold text-[#8eb4ff] hover:underline"
                  >
                    {showDemoCreds ? tr("إخفاء بيانات الدخول التجريبية") : tr("عرض بيانات الدخول التجريبية")}
                  </button>

                  {showDemoCreds && (
                    <div className="mt-3 space-y-1.5 rounded-xl bg-[#0c0e14] p-3">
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
                            className="flex w-full items-center justify-between rounded-xl px-2 py-1.5 text-xs hover:bg-white/5"
                          >
                            <span className="font-semibold text-white">
                              {member.name}
                              {member.role === "leader" && (
                                <span className="ms-1 text-[#8eb4ff]">{tr("(قائدة الفريق)")}</span>
                              )}
                            </span>
                            <span className="font-mono text-[#aeb8c9]" dir="ltr">
                              {c.universityId} / {c.password}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <p className="mt-6 text-center text-xs text-[#aeb8c9]">{tr("هذا تسجيل دخول تجريبي بمحاكاة بوابة الطالب — لتفعيل تسجيل دخول حقيقي بالبريد الجامعي وكلمة المرور، أضف مفاتيح Supabase في متغيرات البيئة (راجع ملف .env.example).")}</p>
                </>
              )}
            </div>
          </main>
          <footer className="pb-1 text-center text-xs tracking-wide text-[#aeb8c9]">{tr("منصة إدارة أبحاث التمريض")}</footer>
        </div>

        {/* الجنب: صور حقيقية (بألوانها) تتقلّب بشريط تقدّم — بأسلوب Luma */}
        <aside className="wau-side" aria-hidden>
          <StageMedia slides={signUpView ? SIGNUP_SLIDES : LOGIN_SLIDES} interval={5500} />
        </aside>
      </div>
    </div>
  );
}
