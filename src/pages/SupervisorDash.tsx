import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import WLogo from "../components/brand/WLogo";
import { avatarLetter } from "../lib/avatarLetter";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Award, BarChart3, Bell, CalendarDays, FileText, HelpCircle, Hourglass as HourglassIcon, Home, Languages, Link2, MessageCircle, Radar as RadarIcon, Settings, Users, X } from "lucide-react";
import { publicBase, publicOrigin } from "../lib/publicUrl";
import { supabase } from "../lib/supabaseClient";
import Wesy from "../components/brand/Wesy";
import { isEn, setLang, tr } from "../lib/i18n";
import { formatDateShort } from "../lib/date";
import { forgetTeam, loadTeams, rememberTeam } from "../lib/supervisorLocal";
import { relTime } from "../components/supervisor/SvParts";
import SvTeam from "../components/supervisor/SvTeam";
import LinkExpired from "../components/supervisor/LinkExpired";
import { Ledger, type LedgerRow } from "../components/sup/SupParts";
import { AwaySheet, DeadlinesSheet, ExtCard, TimeLog } from "../components/sup/SvTime";
import { DocDay, DocTeams, DocWaitStrip } from "../components/sup/DocHome";
import { DocChatView } from "../components/sup/DocChat";
import DocCal from "../components/sup/DocCal";
import { lastActivity, loadTeam, proofProgress, radarOf, requestChips, teamStatus, waitingItems, type TeamData, type WaitItem, type WaitKind } from "../lib/supervisorDash";

type View = "home" | "chat" | "teams" | "requests" | "meetings" | "reports" | "settings";
const NAME_KEY = "wesync-supervisor-name";
const AV = ["#6585FF", "#6585FF", "#F4F4F5", "#6585FF"];
const dateFmt = new Intl.DateTimeFormat(isEn ? "en-GB" : "ar-u-ca-gregory-nu-latn", { weekday: "long", day: "numeric", month: "long" });
const todayISO = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10);

const WAIT_ICON: Record<WaitKind, ReactNode> = {
  extension: <HourglassIcon size={18} aria-hidden />,
  receipt: <Award size={18} aria-hidden />,
  minutes: <FileText size={18} aria-hidden />,
  decision: <HelpCircle size={18} aria-hidden />,
  booking: <CalendarDays size={18} aria-hidden />,
  question: <HelpCircle size={18} aria-hidden />,
  radar: <RadarIcon size={18} aria-hidden />,
};

function docName(raw: string): string {
  const n = raw.trim();
  if (!n) return "";
  return /^(د\.|د |dr\.?\s)/i.test(n) ? n : `${tr("د.")} ${n}`;
}

export default function SupervisorDash() {
  const [params, setParams] = useSearchParams();
  // ?t=<رمز الفريق> يفتح صفحة الفريق داخل اللوحة (بدل الصفحة القديمة المستقلة)، و?open= يفتح الطلب نفسه
  const teamToken = params.get("t") ?? "";
  const openTarget = params.get("open") ?? "";
  const view = teamToken ? "teams" : (params.get("v") as View) || "home";
  const nav = useNavigate();
  const [name, setName] = useState(() => {
    try {
      return localStorage.getItem(NAME_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [teams, setTeams] = useState<TeamData[]>(() => loadTeams().map((s) => ({ token: s.token, name: s.teamName, state: "loading", dash: null, board: null, items: [] })));
  const [sheet, setSheet] = useState<null | "away" | { deadlines: string }>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [link, setLink] = useState("");
  const [docCode, setDocCode] = useState<string | null>(null);
  const [docJoined, setDocJoined] = useState(0);
  const today = teams.find((t) => t.dash)?.dash?.today ?? todayISO();

  const reload = useCallback(async () => {
    const saved = loadTeams();
    const res = await Promise.all(saved.map((s) => loadTeam(s.token, s.teamName)));
    res.forEach((r) => r.state === "ok" && rememberTeam(r.token, r.name));
    setTeams(res);
  }, []);
  useEffect(() => {
    void reload();
    const t = setInterval(() => void reload(), 60_000);
    return () => clearInterval(t);
  }, [reload]);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // من «ردّوا»: ننزل لكرت الطلب نفسه
  useEffect(() => {
    const id = window.location.hash.split("#").pop();
    if (view !== "requests" || !id?.startsWith("ext-")) return;
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "center", behavior: "smooth" }), 200);
  }, [view, teams]);

  const ok = teams.filter((t) => t.state === "ok");
  const firstToken = ok[0]?.token ?? "";
  // كود الدكتورة (/j/:code) من رمز أول فريق — قبل ملف SQL يرجع خطأ ونستخدم رابط المصدر العادي
  useEffect(() => {
    if (!firstToken || !supabase) return;
    void supabase.rpc("supervisor_code", { p_token: firstToken }).then(({ data, error }) => !error && typeof data === "string" && setDocCode(data));
    void supabase.rpc("doc_code_stats", { p_token: firstToken }).then(({ data, error }) => !error && data && setDocJoined(Number((data as { joined?: number }).joined ?? 0)));
  }, [firstToken]);
  const waits = useMemo(() => waitingItems(ok), [ok]);
  const away = ok.find((t) => t.dash?.away)?.dash?.away ?? null;
  const go = (v: View) => setParams(v === "home" ? {} : { v });
  const openTeam = (token: string, open = "") => {
    setParams(open ? { t: token, open } : { t: token });
    window.scrollTo({ top: 0 });
  };
  const saveName = (v: string) => {
    setName(v);
    try {
      localStorage.setItem(NAME_KEY, v);
    } catch {
      /* بدون تخزين */
    }
  };
  const done = (msg: string) => {
    setToast(msg);
    setSheet(null);
    void reload();
  };
  const openWait = (w: WaitItem) => {
    if (w.to.startsWith("?")) {
      go("requests");
      setTimeout(() => document.getElementById(`ext-${w.extId}`)?.scrollIntoView({ block: "center", behavior: "smooth" }), 250);
      return;
    }
    // «/supervisor/<رمز>?open=…» ← صفحة الفريق داخل اللوحة على الطلب نفسه
    const m = w.to.match(/^\/supervisor\/([0-9a-f-]{36})(?:\?open=(.+))?$/i);
    if (m) openTeam(m[1], m[2] ?? "");
    else nav(w.to);
  };

  const rows = ok
    .map((t) => {
      const prog = t.dash ? proofProgress(t.dash) : null;
      const radar = t.dash ? radarOf(t.dash) : null;
      const need = waits.filter((w) => w.token === t.token).length * 10 + (radar?.tone === "late" ? 3 : radar?.tone === "orange" ? 2 : 0);
      return { t, prog, radar, need, chips: requestChips(t.items), last: lastActivity(t.dash) };
    })
    .sort((a, b) => b.need - a.need);

  const slots = ok
    .flatMap((t) => (t.dash?.bookings ?? []).filter((b) => b.date === today && b.status === "confirmed").map((b) => ({ ...b, team: t.name })))
    .sort((a, b) => a.time.localeCompare(b.time));
  const pendingExt = ok.flatMap((t) => (t.dash?.extensions ?? []).filter((e) => e.status === "pending").map((e) => ({ e, t })));
  const log = ok.flatMap((t) => (t.dash?.log ?? []).map((l) => ({ ...l, team: t.name }))).sort((a, b) => b.at.localeCompare(a.at));
  const ledger: LedgerRow[] = ok.flatMap((t) => t.items.map((c) => ({ ...c, title: `${c.title} · ${t.name}`, owner: c.assignee ? { name: c.assignee } : null })));
  const needsSql = ok.length > 0 && ok.every((t) => !t.dash);
  const hour = new Date().getHours();
  const dn = docName(name);

  const tones = ok.map((t) => teamStatus(t, waits).tone);
  const behind = tones.filter((x) => x !== "ok").length;
  const fine = tones.length - behind;
  const teamsWord = (n: number) => (n === 1 ? tr("فريق") : n === 2 ? tr("فريقين") : tr("{0} فرق", n));
  const statusLine = !ok.length
    ? tr("أضيفوا رابط فريق عشان تبدأ اللوحة")
    : behind === 0
      ? tr("كل الفرق ماشية تمام")
      : fine === 0
        ? tr("{0} يحتاجونك شوي", teamsWord(behind))
        : tr("{0} ماشين، و{1} يحتاجك شوي", teamsWord(fine), teamsWord(behind));
  const addLink = () => {
    const m = link.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
    if (!m) return setToast(tr("الرابط ما فيه رمز فريق — انسخوه كامل من رسالة الفريق."));
    rememberTeam(m[0].toLowerCase(), "");
    setLink("");
    setTeams((p) => [...p.filter((x) => x.token !== m[0].toLowerCase()), { token: m[0].toLowerCase(), name: "", state: "loading", dash: null, board: null, items: [] }]);
    void reload();
  };

  const unread = ok.filter((t) => t.dash?.lastTeamMessage).length;
  const pendingBookings = ok.reduce((n, t) => n + (t.board?.waiting.bookings.length ?? 0), 0);
  const minutesWaiting = waits.filter((w) => w.kind === "minutes" || w.kind === "extension" || w.kind === "receipt").length;
  // DocHome2: 5 بس — الرئيسية / المحادثات / المواعيد / فرقي / المحاضر. التقارير والإعدادات تحت كرت ساعات المكتب.
  const NAV: { v: View; label: string; icon: ReactNode; badge?: number; tab?: boolean }[] = [
    { v: "home", label: tr("الرئيسية"), icon: <Home size={18} aria-hidden />, tab: true },
    { v: "chat", label: tr("المحادثات"), icon: <MessageCircle size={18} aria-hidden />, badge: unread, tab: true },
    { v: "meetings", label: tr("المواعيد"), icon: <CalendarDays size={18} aria-hidden />, badge: pendingBookings, tab: true },
    { v: "teams", label: tr("فرقي"), icon: <Users size={18} aria-hidden />, tab: true },
    { v: "requests", label: tr("المحاضر والطلبات"), icon: <FileText size={18} aria-hidden />, badge: minutesWaiting },
  ];
  const NAV2: { v: View; label: string; icon: ReactNode }[] = [
    { v: "reports", label: tr("التقارير"), icon: <BarChart3 size={18} aria-hidden /> },
    { v: "settings", label: tr("الإعدادات"), icon: <Settings size={18} aria-hidden /> },
  ];
  const nowMin = (() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  })();
  const tabBtns = NAV.filter((n) => n.tab).map((n) => (
    <button key={n.v} type="button" className="dh-tab" aria-current={view === n.v ? "page" : undefined} onClick={() => go(n.v)}>
      {n.icon}
      <span>{n.label}</span>
      {!!n.badge && <i className="dh-tab-b">{n.badge}</i>}
    </button>
  ));
  const navBtns = NAV.map((n) => (
    <button key={n.v} type="button" className="sd-nav" aria-current={view === n.v ? "page" : undefined} onClick={() => go(n.v)}>
      {n.icon}
      {n.label}
      {!!n.badge && <span className="sd-badge">{n.badge}</span>}
    </button>
  ));

  // ───────── الكتل ─────────
  const toneCls = (tone?: string) => (tone === "late" ? "sd-late" : tone === "orange" ? "sd-orange" : "sd-gold");
  const avatars = (t: TeamData) => (
    <div className="sd-avs" aria-hidden>
      {(t.dash?.members ?? []).slice(0, 5).map((m, i) => (
        <span key={m.id} style={{ background: AV[i % AV.length] }}>
          {avatarLetter(m.name)}
        </span>
      ))}
    </div>
  );
  const teamsBlock = (full: boolean) => (
    <section className="sd-glass sd-in sd-d2" aria-labelledby="sd-teams-h">
      <div className="sd-h" style={{ marginBottom: 10 }}>
        <span className="sup-ic">
          <Users size={16} aria-hidden />
        </span>
        <b id="sd-teams-h">{tr("فرقك")}</b>
        <span style={{ fontSize: 14, color: "#A1A1AA" }}>{tr("مرتبة حسب اللي يحتاجك")}</span>
      </div>
      {rows.length === 0 && teams.every((t) => t.state !== "loading") && <p style={{ margin: 0, fontSize: 14, color: "#A1A1AA" }}>{tr("ما فيه فرق بعد. الصقوا رابط المتابعة اللي أرسله لكم الفريق:")}</p>}
      {teams.some((t) => t.state === "loading") && rows.length === 0 && (
        <div style={{ display: "grid", gap: 10 }}>
          <div className="sup-skel" />
          <div className="sup-skel" style={{ width: "70%" }} />
        </div>
      )}
      <div className="sd-tdesk">
        {rows.length > 0 && (
          <div className="sd-tgrid sd-thead" style={{ paddingTop: 0 }}>
            <span>{tr("الفريق")}</span>
            <span>{tr("التقدّم بالدليل")}</span>
            <span>{tr("طلباتك")}</span>
            <span>{tr("التسليم")}</span>
            <span>{tr("آخر نشاط")}</span>
            <span />
          </div>
        )}
        {rows.map(({ t, prog, radar, chips, last }) => (
          <div key={t.token} className="sd-tgrid sd-trow">
            <div style={{ minWidth: 0 }}>
              <b style={{ fontSize: 16 }}>{t.name || tr("فريق بدون اسم")}</b>
              {avatars(t)}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <b style={{ fontSize: 18, width: 46 }} dir="ltr">
                {prog ? `${prog.pct}%` : "—"}
              </b>
              <span className="sd-bar">
                <span style={{ width: `${prog?.pct ?? 0}%` }} />
              </span>
            </div>
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {chips.waiting > 0 && <span className="sup-chip gold">{tr("ينتظر {0}", chips.waiting)}</span>}
              {chips.doing > 0 && <span className="sup-chip">{tr("قيد {0}", chips.doing)}</span>}
              {chips.done > 0 && <span className="sup-chip">{tr("خلص {0}", chips.done)}</span>}
              {!chips.waiting && !chips.doing && !chips.done && <span style={{ fontSize: 12, color: "#A1A1AA" }}>—</span>}
            </div>
            <div style={{ lineHeight: 1.35 }}>
              {t.dash?.project?.deadline ? <b style={{ fontSize: 14 }}>{formatDateShort(t.dash.project.deadline)}</b> : <span style={{ fontSize: 14, color: "#A1A1AA" }}>{tr("بدون موعد")}</span>}
              {radar && (
                <div className={`sd-risk ${toneCls(radar.tone)}`}>
                  <i />
                  {radar.short}
                </div>
              )}
            </div>
            <span style={{ fontSize: 14, color: "#6585FF" }}>{last ? relTime(last) : "—"}</span>
            <div style={{ display: "grid", gap: 6 }}>
              <button type="button" className="sd-open" onClick={() => openTeam(t.token)}>
                {tr("افتحوا")}
              </button>
              {full && t.dash && (
                <button type="button" className="sd-open" onClick={() => setSheet({ deadlines: t.token })}>
                  {tr("المواعيد النهائية")}
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      <div className="sd-tmob">
        {rows.map(({ t, prog, radar }) => (
          <div key={t.token} className="sd-glass sd-mteam">
            <button type="button" onClick={() => openTeam(t.token)} style={{ color: "inherit", display: "block", width: "100%", textAlign: "start", background: "none", border: 0, padding: 0, font: "inherit", cursor: "pointer" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <b style={{ flex: 1, fontSize: 16 }}>{t.name || tr("فريق بدون اسم")}</b>
                {radar && (
                  <span className={`sd-risk ${toneCls(radar.tone)}`}>
                    <i />
                    {radar.short}
                  </span>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
                <b style={{ fontSize: 16 }} dir="ltr">
                  {prog ? `${prog.pct}%` : "—"}
                </b>
                <span className="sd-bar">
                  <span style={{ width: `${prog?.pct ?? 0}%` }} />
                </span>
                <span style={{ fontSize: 12, color: "#6585FF", whiteSpace: "nowrap" }}>{t.dash?.project?.deadline ? tr("تسليم {0}", formatDateShort(t.dash.project.deadline)) : tr("بدون موعد")}</span>
              </div>
            </button>
            {full && t.dash && (
              <button type="button" className="sd-open" style={{ width: "100%", marginTop: 10 }} onClick={() => setSheet({ deadlines: t.token })}>
                {tr("المواعيد النهائية")}
              </button>
            )}
          </div>
        ))}
      </div>
      {full && (
        <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
          <label className="sd-field" style={{ flex: 1 }}>
            <Link2 size={16} aria-hidden style={{ color: "#A1A1AA" }} />
            <input value={link} onChange={(e) => setLink(e.target.value)} placeholder={tr("الصقوا رابط فريق جديد")} aria-label={tr("الصقوا رابط فريق جديد")} dir="ltr" />
          </label>
          <button type="button" className="sup-btn-cream" style={{ flex: "none", padding: "0 18px", minHeight: 48 }} disabled={!link.trim()} onClick={addLink}>
            {tr("أضيفوه")}
          </button>
        </div>
      )}
      {teams
        .filter((t) => t.state === "expired" || t.state === "revoked")
        .map((t) => (
          <LinkExpired key={t.token} state={t.state as "expired" | "revoked"} teamName={t.name} />
        ))}
      {full && teams.some((t) => t.state === "error") && (
        <div style={{ marginTop: 12 }}>
          {teams
            .filter((t) => t.state === "error")
            .map((t) => (
              <div key={t.token} className="sup-row sup-dim">
                <span style={{ flex: 1, fontSize: 14 }}>{tr("{0} — الرابط ما عاد يشتغل", t.name || tr("فريق"))}</span>
                <button type="button" className="sup-star" aria-label={tr("إزالة من القائمة")} onClick={() => (forgetTeam(t.token), setTeams((p) => p.filter((x) => x.token !== t.token)))}>
                  <X size={16} aria-hidden />
                </button>
              </div>
            ))}
        </div>
      )}
    </section>
  );

  const radarBlock = (
    <section className="sd-glass sd-in sd-d3" aria-labelledby="sd-radar-h">
      <div className="sd-h">
        <span className="sup-ic">
          <RadarIcon size={16} aria-hidden />
        </span>
        <b id="sd-radar-h">{tr("رادار التأخير")}</b>
      </div>
      <div className="sd-legend">
        <span>
          <i style={{ width: 10, height: 4, background: "#6585FF" }} /> {tr("اللي راح من الوقت")}
        </span>
        <span>
          <i style={{ width: 10, height: 4, background: "repeating-linear-gradient(90deg,#6585FF 0 3px,transparent 3px 5px)" }} /> {tr("التوقع بسرعتهم")}
        </span>
        <span>
          <i style={{ width: 2, height: 10, background: "#F4F4F5" }} /> {tr("الموعد")}
        </span>
      </div>
      {rows.filter((r) => r.radar).length === 0 && <p style={{ margin: "6px 0 0", fontSize: 14, color: "#A1A1AA" }}>{needsSql ? tr("الرادار يشتغل بعد تحديث قاعدة البيانات.") : tr("ما فيه بيانات كفاية بعد.")}</p>}
      {rows
        .filter((r) => r.radar)
        .map(({ t, radar }, i) => {
          const r = radar!;
          const color = r.tone === "late" ? "#6585FF" : r.tone === "orange" ? "#6585FF" : "#6585FF";
          const f = r.pos.finish;
          return (
            <div key={t.token} style={{ padding: "10px 0", borderTop: i ? "1px solid rgba(255,255,255,0.06)" : undefined }}>
              <div style={{ display: "flex", justifyContent: "space-between", gap: 8, fontSize: 14 }}>
                <b>{t.name}</b>
                <span style={{ color, fontWeight: 800 }}>{r.label}</span>
              </div>
              <div className="sd-radar" role="img" aria-label={`${t.name}: ${r.label}`}>
                <span style={{ top: 9, insetInline: 0, height: 4, borderRadius: 99, background: "rgba(255,255,255,0.07)" }} />
                <span style={{ top: 9, insetInlineStart: 0, width: `${r.pos.today}%`, height: 4, borderRadius: 99, background: "linear-gradient(90deg,#6585FF,#6585FF)" }} />
                {f !== null && f > r.pos.today && <span style={{ top: 9, insetInlineStart: `${r.pos.today}%`, width: `${f - r.pos.today}%`, height: 4, background: `repeating-linear-gradient(90deg, ${color} 0 6px, transparent 6px 10px)`, opacity: 0.8 }} />}
                {r.pos.deadline !== null && <span title={tr("الموعد")} style={{ top: 0, insetInlineStart: `${r.pos.deadline}%`, width: 2, height: 22, background: "#F4F4F5" }} />}
                {f !== null && <span style={{ top: 4, insetInlineStart: `calc(${f}% - 7px)`, width: 14, height: 14, borderRadius: "50%", background: color, boxShadow: "0 0 0 4px rgba(0,0,0,.4)" }} />}
              </div>
            </div>
          );
        })}
    </section>
  );

  const ledgerBlock = <Ledger rows={ledger} docName={dn || tr("المشرف/ة")} viewer="supervisor" />;

  // الدكتورة هي أقوى قناة: فرقها الثانية تثق فيها (فكرة Kahoot — docs/GROWTH_RESEARCH.md)
  const inviteLink = docCode ? `${publicOrigin()}/j/${docCode}` : `${publicBase()}?ref=supervisor`;
  const inviteMsg = tr("هلا 👋 أتابع بحوث التخرج على Wesync، وأرد عليكم من هناك أسرع. سجّلوا فريقكم من الرابط، وتطلعون عندي مباشرة: {0}", inviteLink);
  // SupInvite / CeoSupInvite: ويسي الرسمي (ما يغمز ولا يضحك) + «أرسلوها واتساب» (برتقالي) + «انسخوا الرابط» (زجاج)
  const inviteBlock = (
    <section className="si-card sd-in" aria-labelledby="sd-inv-h">
      <div className="si-wesy" aria-hidden>
        <Wesy formal state="idle" size={132} shadow={false} />
        <span className="si-plaque">{tr("ويسي · مساعد {0}", dn || tr("المشرف/ة"))}</span>
      </div>
      <div style={{ flex: 1, minWidth: 220, lineHeight: 1.45 }}>
        <b id="sd-inv-h" style={{ fontSize: 20 }}>
          {tr("عندكم فرق ثانية؟")}
        </b>
        <p style={{ margin: "4px 0 0", fontSize: 14, color: "#6585FF" }}>{tr("أرسلوا لهم رابطكم، وكل فريق يسجّل منه يطلع عندكم بلوحة وحدة.")}</p>
        <p className="si-msg" dir="auto">
          {inviteMsg}
        </p>
        {docJoined > 0 && <p style={{ margin: "6px 0 0", fontSize: 14, color: "#6585FF", fontWeight: 800 }}>{docJoined === 1 ? tr("فريق سجّل من رابطكم ✓") : tr("{0} فرق سجّلت من رابطكم ✓", docJoined)}</p>}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12 }}>
          <a className="dc-send" style={{ textDecoration: "none" }} href={`https://wa.me/?text=${encodeURIComponent(inviteMsg)}`} target="_blank" rel="noreferrer">
            <MessageCircle size={16} aria-hidden />
            {tr("أرسلوها واتساب")}
          </a>
          <button
            type="button"
            className="dh-glass"
            style={{ padding: "0 18px" }}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(inviteLink);
                setToast(tr("انسخ الرابط ✓"));
              } catch {
                setToast(tr("ما قدرنا ننسخ — استخدموا زر الواتساب"));
              }
            }}
          >
            {tr("انسخوا الرابط")}
          </button>
        </div>
      </div>
    </section>
  );

  const others = waits.filter((w) => w.kind !== "extension");
  const requestsView = (
    <>
      {others.length > 0 && (
        <section className="sd-glass sd-in">
          <div className="sd-h">
            <span className="sup-ic">
              <Bell size={16} aria-hidden />
            </span>
            <b>{tr("تنتظركم")}</b>
            <span className="note">{others.length}</span>
          </div>
          {others.map((w) => (
            <div key={w.key} className="sup-row">
              <span className="sup-ic">{WAIT_ICON[w.kind]}</span>
              <div style={{ flex: 1, minWidth: 0, lineHeight: 1.35 }}>
                <b style={{ fontSize: 14 }}>{w.title}</b>
                <div style={{ fontSize: 12, color: "#A1A1AA", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{w.sub}</div>
              </div>
              <button type="button" className="sd-open" onClick={() => openWait(w)}>
                {w.action}
              </button>
            </div>
          ))}
        </section>
      )}
      {needsSql && <p className="sd-glass" style={{ margin: 0, fontSize: 14, color: "#6585FF" }}>{tr("طلبات التمديد تشتغل بعد تحديث قاعدة البيانات.")}</p>}
      <div className="sd-bottom" style={{ gridTemplateColumns: undefined }}>
        <div style={{ display: "grid", gap: 18 }}>
          {pendingExt.length === 0 && !needsSql && (
            <section className="sd-glass">
              <b style={{ fontSize: 18 }}>{tr("طلبات الوقت")}</b>
              <p style={{ margin: "6px 0 0", fontSize: 14, color: "#A1A1AA" }}>{tr("ما فيه طلبات تمديد معلّقة.")}</p>
            </section>
          )}
          {pendingExt.map(({ e, t }, i) => (
            <ExtCard key={e.id} ext={e} team={t.name} token={t.token} name={dn || tr("المشرف/ة")} primary={i === 0} onDone={done} />
          ))}
        </div>
        <TimeLog log={log} showTeam limit={12} />
      </div>
    </>
  );

  const meetingsView = <DocCal teams={ok} today={today} name={dn} onOpenTeam={(tk, open) => openTeam(tk, open ?? "")} onToast={setToast} onChanged={() => void reload()} />;

  const reportsView = (
    <section className="sd-glass">
      <div className="sd-h">
        <span className="sup-ic">
          <BarChart3 size={16} aria-hidden />
        </span>
        <b>{tr("التقارير")}</b>
      </div>
      <p style={{ margin: "4px 0 6px", fontSize: 14, color: "#A1A1AA" }}>{tr("تقرير شهري لكل فريق، جاهز للطباعة أو PDF.")}</p>
      {ok.map((t) => (
        <div key={t.token} className="sup-row">
          <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>{t.name}</span>
          <Link to={`/supervisor/${t.token}/report`} className="sd-open">
            {tr("افتحوا التقرير")}
          </Link>
        </div>
      ))}
    </section>
  );

  const settingsView = (
    <section className="sd-glass" style={{ display: "grid", gap: 14 }}>
      <div className="sd-h">
        <span className="sup-ic">
          <Settings size={16} aria-hidden />
        </span>
        <b>{tr("الإعدادات")}</b>
      </div>
      <label style={{ display: "grid", gap: 6 }}>
        <span className="sup-lbl" style={{ marginTop: 0 }}>
          {tr("اسمكم (يظهر للطلاب)")}
        </span>
        <span className="sd-field">
          <input
            value={name}
            maxLength={80}
            onChange={(e) => saveName(e.target.value)}
            placeholder={tr("د. ...")}
          />
        </span>
      </label>
      <div>
        <span className="sup-lbl">{tr("اللغة")}</span>
        <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
          <button type="button" className="sd-chipbtn" aria-pressed={isEn} onClick={() => setLang("en")}>
            English
          </button>
          <button type="button" className="sd-chipbtn" aria-pressed={!isEn} onClick={() => setLang("ar")}>
            العربية
          </button>
        </div>
      </div>
      <div>
        <span className="sup-lbl">{tr("مو متاح/ة")}</span>
        <div style={{ marginTop: 6 }}>
          <button type="button" className="sup-btn-cream" style={{ padding: "0 18px" }} onClick={() => setSheet("away")}>
            {away ? tr("مو متاح/ة لين {0} — عدّلوا", formatDateShort(away.to)) : tr("حددوا «مو متاح/ة»")}
          </button>
        </div>
      </div>
      <p style={{ margin: 0, fontSize: 12, color: "#A1A1AA" }}>{tr("إشعارات الإيميل لكل فريق من صفحة الفريق نفسه.")}</p>
    </section>
  );
  const settingsWithInvite = (
    <>
      {settingsView}
      {inviteBlock}
    </>
  );

  const deadlineTeam = sheet && typeof sheet === "object" ? ok.find((t) => t.token === sheet.deadlines) : null;

  return (
    <div className="sd-page">
      <div className="sd-wrap">
        <aside className="sd-side" aria-label={tr("بوابة المشرف/ة")}>
          <div className="sd-brand">
            <WLogo size={34} />
            <div style={{ lineHeight: 1.2 }}>
              <b style={{ fontSize: 20 }}>Wesync</b>
              <div style={{ fontSize: 12, color: "#6585FF" }}>{tr("بوابة المشرف/ة")}</div>
            </div>
          </div>
          {navBtns}
          <span style={{ flex: 1 }} />
          <div className="dh-hours">
            <b>{tr("ساعات مكتبك")}</b>
            <span>{tr("الطلاب يحجزون من الأوقات الفاضية")}</span>
            <button type="button" onClick={() => (ok[0] ? openTeam(ok[0].token, "setup:0") : go("meetings"))}>
              {tr("عدّلوها")}
            </button>
          </div>
          {NAV2.map((n) => (
            <button key={n.v} type="button" className="sd-nav sd-nav-sm" aria-current={view === n.v ? "page" : undefined} onClick={() => go(n.v)}>
              {n.icon}
              {n.label}
            </button>
          ))}
          <button type="button" className="sd-nav sd-nav-sm" onClick={() => setLang(isEn ? "ar" : "en")} aria-label={isEn ? "التبديل للعربية" : "Switch to English"}>
            <Languages size={18} aria-hidden />
            {isEn ? "العربية" : "English"}
          </button>
          <div className="sd-me">
            <span className="sd-docav" aria-hidden>
              {avatarLetter(dn)}
            </span>
            <div style={{ lineHeight: 1.35 }}>
              <div style={{ fontWeight: 700, fontSize: 14 }}>{dn || tr("المشرف/ة")}</div>
              <div style={{ fontSize: 12, color: "#A1A1AA" }}>{ok.length === 1 ? tr("فريق واحد") : tr("{0} فرق", ok.length)}</div>
            </div>
          </div>
        </aside>

        <main className="sd-main">
          <header style={{ display: "flex", alignItems: "flex-end", gap: 14, flexWrap: "wrap" }}>
            <div style={{ flex: 1, minWidth: 220 }}>
              <div className="sd-hi">{hour < 12 ? tr("صباح الخير يا") : tr("مساء الخير يا")}</div>
              <h1 className="sd-name" style={{ margin: 0 }}>
                {dn || tr("أهلًا بكم")}
              </h1>
              {!dn && (
                <button type="button" onClick={() => go("settings")} style={{ background: "none", border: 0, padding: "4px 0", minHeight: 44, color: "#6585FF", font: "inherit", fontSize: 14, fontWeight: 700, cursor: "pointer" }}>
                  {tr("أضيفوا اسمكم عشان يظهر للطلاب")}
                </button>
              )}
              <div className="sd-sub">
                {dateFmt.format(new Date())} · {statusLine}
              </div>
            </div>
            <button type="button" className="sd-pill" onClick={() => setSheet("away")}>
              <i className={away ? "away" : ""} aria-hidden />
              {away ? tr("مو متاح/ة لين {0}", formatDateShort(away.to)) : tr("متاح/ة اليوم")}
              {away && <span>{tr("عدّلوا")}</span>}
            </button>
            <button type="button" className="sd-bell" aria-label={waits.length ? tr("التنبيهات: {0} تنتظركم", waits.length) : tr("التنبيهات")} onClick={() => go("requests")}>
              <Bell size={18} aria-hidden />
              {waits.length > 0 && <i />}
            </button>
          </header>
          <nav className="dh-tabbar" aria-label={tr("بوابة المشرف/ة")}>
            {tabBtns}
          </nav>

          {teamToken &&
            (() => {
              const lt = teams.find((t) => t.token === teamToken);
              return lt && (lt.state === "expired" || lt.state === "revoked") ? (
                <LinkExpired state={lt.state} teamName={lt.name} />
              ) : (
                <SvTeam key={teamToken} token={teamToken} openTarget={openTarget} nameDraft={name} setNameDraft={saveName} onBack={() => go("teams")} onToast={setToast} onChanged={() => void reload()} />
              );
            })()}
          {!teamToken && view === "home" && (
            <>
              <article className="sd-focus">
                <p>{tr("بدون حساب")}</p>
                <h2>{slots[0] ? tr("اليوم {0} مع {1}", slots[0].time, slots[0].team) : tr("ما فيه اجتماع اليوم")}</h2>
                <button type="button" onClick={() => go("requests")}>
                  {minutesWaiting ? tr("{0} ينتظر اعتمادكم", minutesWaiting) : tr("المحاضر والطلبات")}
                </button>
              </article>
              <DocWaitStrip waits={waits} icon={(w) => WAIT_ICON[w.kind]} onOpen={openWait} onAll={() => go("requests")} />
              <DocDay slots={slots.map((x) => ({ id: x.id, time: x.time, durationMin: x.durationMin, team: x.team }))} nowMin={nowMin} onAll={() => go("meetings")} />
              {rows.length === 0 && teams.every((t) => t.state !== "loading") ? teamsBlock(false) : <DocTeams teams={ok} waits={waits} onChat={(t) => setParams({ v: "chat", team: t.token })} onOpen={(t) => openTeam(t.token)} />}
              {teams.some((t) => t.state === "loading") && rows.length === 0 && teamsBlock(false)}
              {ok.length > 0 && inviteBlock}
            </>
          )}
          {!teamToken && view === "chat" && <DocChatView teams={ok} name={dn} initial={params.get("team") ?? ""} onOpenTeam={(tk) => openTeam(tk)} />}
          {!teamToken && view === "teams" && (
            <>
              {teamsBlock(true)}
              <div className="sd-bottom">
                {ledgerBlock}
                {radarBlock}
              </div>
            </>
          )}
          {view === "requests" && requestsView}
          {view === "meetings" && meetingsView}
          {view === "reports" && reportsView}
          {view === "settings" && settingsWithInvite}
        </main>
      </div>

      {sheet === "away" && (
        <AwaySheet
          teams={ok.map((t) => ({ token: t.token, dash: t.dash, pendingCount: waits.filter((w) => w.token === t.token && w.kind !== "radar").length }))}
          name={dn || tr("المشرف/ة")}
          today={today}
          current={away}
          onClose={() => setSheet(null)}
          onSaved={done}
        />
      )}
      {deadlineTeam?.dash && <DeadlinesSheet token={deadlineTeam.token} team={deadlineTeam.name} dash={deadlineTeam.dash} name={dn || tr("المشرف/ة")} onClose={() => setSheet(null)} onSaved={(m) => (setToast(m), void reload())} />}
      {toast && (
        <div className="sd-toast" role="status">
          {toast}
        </div>
      )}
    </div>
  );
}

