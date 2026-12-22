import { useEffect, useMemo, useState, type CSSProperties } from "react";
import Pond from "../components/hero/Pond";
import { HNum, HRing, HeroActs, HeroData } from "../components/hero/HeroData";
import "../styles/files26.css";
import { WSpin } from "../components/brand/WLogo";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Check, Clock, Eye, Folder } from "lucide-react";
import clsx from "clsx";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { useTeamRoster } from "../hooks/useTeamRoster";
import { useResearchProject } from "../hooks/useResearchProject";
import Dialog from "../components/ui/Dialog";
import { GoogleDriveLogo, WhatsAppLogo } from "../components/ui/BrandLogos";
import { driveReturnMessage, getDriveStatus, setDriveEmail, setSupervisorRole, startDriveConnect, type DriveStatus } from "../lib/driveTeam";
import { isGoogleOAuthUrl } from "../../supabase/functions/_shared/guard.ts";
import { DEFAULT_FOLDERS, isLinked, missingSentence, useDriveMembers, type DriveMemberRow, type DriveMemberStatus } from "../lib/driveMembers";
import { whatsappUrl } from "../lib/meetings";
import { relativeDayLabel } from "../lib/date";
import { tr } from "../lib/i18n";

/* الدرايف ومين مربوط (DriveD) — مجلد واحد للفريق والمشرف/ة، فيه 6 مجلدات فرعية.
   كل شخص بسطر: الحالة وإجراء واحد (ذكّروه بالواتساب / أضيفوا إيميله / غيّروا الصلاحية). */

const AV = ["#5B9DFF", "#5B9DFF", "#F4F4F5", "#5B9DFF", "#F4F4F5"];
const EMAIL = /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/;
export const inviteLink = () => `${window.location.origin}/#/drive/join`;

interface Person {
  key: string;
  name: string;
  role: string;
  status: DriveMemberStatus;
  sub: string;
  row: DriveMemberRow | null;
  profileId: string | null;
  supervisor: boolean;
  color: string;
  /** Google رفض يضيفه تلقائي (بالمجلد ملفات انرفعت من درايف مباشرة) — القائد يضيفه بنفسه */
  blocked: boolean;
}

export default function Drive() {
  const { isLeader } = useAuth();
  const { roster } = useTeamRoster();
  const { project } = useResearchProject();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [status, setStatus] = useState<DriveStatus | null>(null);
  const { rows, folders, notReady, syncing, blocked, sync, reload } = useDriveMembers({ sync: true });
  const [emailFor, setEmailFor] = useState<Person | null>(null);
  const [emailDraft, setEmailDraft] = useState("");
  const [roleOpen, setRoleOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void getDriveStatus({ fresh: true }).then(setStatus);
  }, []);

  // رجعة من Google (?drive=connected | joined | error)
  useEffect(() => {
    const r = params.get("drive");
    if (!r) return;
    showToast(
      r === "error"
        ? { title: tr("ما انربط الدرايف"), desc: driveReturnMessage(params.get("reason")), icon: Folder, tone: "rose" }
        : { title: r === "joined" ? tr("انربط درايفك بالفريق") : tr("انربط درايف الفريق"), desc: tr("سوّينا المجلد ورتبناه، ونتأكد من الصلاحيات كل ساعة."), icon: Check, tone: "brand" },
    );
    setParams({}, { replace: true });
    void getDriveStatus({ fresh: true }).then(setStatus);
    void sync(true);
  }, [params, setParams, showToast, sync]);

  const supName = (project?.supervisorName ?? "").trim() || tr("المشرف/ة");
  const people = useMemo<Person[]>(() => {
    const out: Person[] = roster.map((m, i) => {
      const row = rows?.find((r) => r.kind === "member" && r.profile_id === m.id) ?? null;
      const st: DriveMemberStatus = row?.status ?? (status?.connected && m.id === roster.find((x) => x.role === "leader")?.id ? "connected" : "missing_email");
      const role = m.role === "leader" ? tr("قائد الفريق") : tr("عضو");
      const sub =
        st === "connected"
          ? row?.last_sync_at
            ? tr("متصل · آخر مزامنة {0}", relativeDayLabel(row.last_sync_at.slice(0, 10)))
            : tr("متصل")
          : st === "invited"
            ? row?.invited_at
              ? tr("أرسلنا له الدعوة {0} · ما فتحها", relativeDayLabel(row.invited_at.slice(0, 10)))
              : tr("أرسلنا له الدعوة · ما فتحها")
            : blocked.includes(m.id)
              ? tr("درايف ما سمح نضيفه تلقائي · القائد يضيفه من درايف")
              : tr("ما وصلته دعوة · إيميله ناقص");
      return { key: m.id, name: m.name.split(" ")[0], role, status: st, sub, row, profileId: m.id, supervisor: false, color: AV[i % AV.length], blocked: blocked.includes(m.id) && st === "missing_email" };
    });
    const srow = rows?.find((r) => r.kind === "supervisor") ?? null;
    const supBlocked = blocked.includes("supervisor") && (srow?.status ?? "missing_email") === "missing_email" && !!srow?.email;
    out.push({
      key: "supervisor",
      name: supName,
      role: tr("المشرف/ة"),
      status: srow?.status ?? "missing_email",
      sub: supBlocked
        ? tr("درايف ما سمح نضيفها تلقائي · القائد يضيفها من درايف")
        : !srow || srow.status === "missing_email"
          ? tr("ما وصلتها دعوة · إيميلها ناقص") : srow.role === "writer" ? tr("تعدّل على الملفات") : srow.role === "reader" ? tr("تقرا بس · ما تعلّق") : tr("تشوف بس · ما تعدّل"),
      row: srow,
      profileId: null,
      supervisor: true,
      color: "#F4F4F5",
      blocked: supBlocked,
    });
    return out;
  }, [roster, rows, status?.connected, supName, blocked]);
  const anyBlocked = people.some((p) => p.blocked);

  const linked = people.filter((p) => isLinked(p.status)).length;
  const total = people.length;
  const connected = !!status?.connected;
  const sentence = !connected ? tr("الدرايف مو مربوط للحين. القائد يربطه مرة وحدة، ونسوي مجلد للفريق فيه 6 مجلدات.") : notReady ? tr("نجهّز قائمة مين مربوط…") : missingSentence(people);
  const shareText = tr("اربطوا درايفكم بمجلد بحثنا على Wesync عشان ملفاتكم تنحفظ فيه، والدكتورة تشوفها: {0}", inviteLink());
  const pct = total ? linked / total : 0;

  const saveEmail = async () => {
    if (!emailFor || !EMAIL.test(emailDraft.trim())) return;
    setBusy(true);
    const r = await setDriveEmail({ kind: emailFor.supervisor ? "supervisor" : "member", profileId: emailFor.profileId ?? undefined, email: emailDraft.trim() });
    setBusy(false);
    if (r.error) return showToast({ title: tr("ما انحفظ الإيميل"), desc: tr("جرّبوا مرة ثانية."), icon: Folder, tone: "rose" });
    setEmailFor(null);
    setEmailDraft("");
    void reload();
  };
  const changeRole = async (role: "writer" | "commenter" | "reader") => {
    setRoleOpen(false);
    setBusy(true);
    const r = await setSupervisorRole(role);
    setBusy(false);
    if (r.error) showToast({ title: tr("ما تغيّرت الصلاحية"), desc: tr("جرّبوا مرة ثانية."), icon: Folder, tone: "rose" });
    void reload();
  };
  const connect = async () => {
    const r = await startDriveConnect();
    if (r.data?.url && isGoogleOAuthUrl(r.data.url)) window.location.href = r.data.url;
    else showToast({ title: tr("ما قدرنا نبدأ الربط"), desc: tr("جرّبوا مرة ثانية."), icon: Folder, tone: "rose" });
  };

  /** الإضافة اليدوية: ننسخ الإيميل ونفتح المجلد — بدرايف: «مشاركة» ← الصقوه */
  const addByHand = async (p: Person) => {
    const email = p.row?.google_email || p.row?.email || "";
    try {
      if (email) await navigator.clipboard.writeText(email);
    } catch {
      /* المتصفح منع النسخ — الإيميل ظاهر بالرسالة */
    }
    if (status?.folderLink) window.open(status.folderLink, "_blank", "noopener");
    showToast({ title: email ? tr("نسخنا الإيميل: {0}", email) : tr("افتحوا المجلد"), desc: tr("بدرايف: «مشاركة» ← الصقوه ← «إرسال». نتأكد بعدها لحالنا."), icon: Folder, tone: "brand" });
  };

  const pill = (p: Person) =>
    p.blocked ? (
      <span className="dv-pill wait">{tr("يدوي")}</span>
    ) : p.status === "connected" ? (
      <span className="dv-pill gold">
        <Check size={13} strokeWidth={3} aria-hidden /> {tr("مربوط")}
      </span>
    ) : p.status === "view_only" ? (
      <span className="dv-pill gold">
        <Eye size={13} aria-hidden /> {tr("تشوف بس")}
      </span>
    ) : p.status === "invited" ? (
      <span className="dv-pill wait">
        <Clock size={13} aria-hidden /> {tr("ينتظر")}
      </span>
    ) : (
      <span className="dv-pill">{p.supervisor ? tr("مو مربوطة") : tr("مو مربوط")}</span>
    );
  const action = (p: Person) => {
    if (p.blocked)
      return isLeader && status?.folderLink ? (
        <button type="button" className="dv-cream" onClick={() => void addByHand(p)}>
          {p.supervisor ? tr("أضيفوها من درايف") : tr("أضيفوه من درايف")}
        </button>
      ) : null;
    if (p.supervisor && p.status !== "missing_email")
      return isLeader ? (
        <button type="button" className="dv-link" onClick={() => setRoleOpen(true)}>
          {tr("غيّروا الصلاحية")}
        </button>
      ) : null;
    if (p.status === "invited")
      return (
        <a className="dv-glass" href={whatsappUrl(tr("{0}، باقي تربط درايفك بمجلد البحث على Wesync: {1}", p.name, inviteLink()))} target="_blank" rel="noreferrer">
          {tr("ذكّروه بالواتساب")}
        </a>
      );
    if (p.status === "missing_email" && isLeader && connected)
      return (
        <button type="button" className="dv-cream" onClick={() => (setEmailFor(p), setEmailDraft(p.row?.email ?? ""))}>
          {p.supervisor ? tr("أضيفوا إيميلها") : tr("أضيفوا إيميله")}
        </button>
      );
    return null;
  };

  const list = folders ?? DEFAULT_FOLDERS;
  return (
    <div className="drv">
      <HeroData>
        <HRing pct={pct * 100} label={tr("{0} من {1} مربوطين", linked, total)} />
        <HNum n={list.length} label={tr("مجلدات مشتركة")} />
        <HNum n={(folders ?? []).reduce((a, f) => a + (f.count ?? 0), 0)} label={tr("ملف محفوظ")} />
      </HeroData>
      <HeroActs>
        {status?.folderLink ? (
          <a className="hbtn" href={status.folderLink} target="_blank" rel="noreferrer"><GoogleDriveLogo size={20} />{tr("افتحوا المجلد")}</a>
        ) : !connected && isLeader ? (
          <button type="button" className="hbtn" onClick={() => void connect()}><GoogleDriveLogo size={20} />{tr("اربطوا الدرايف")}</button>
        ) : null}
      </HeroActs>

      {/* الخريطة: المجلد بالنص، وكل شخص خيطه يوصل لما يرتبط */}
      <section className="drv-m has-pond" aria-label={tr("مين مربوط")}>
        <Pond />
        <div className="drv-o" style={{ "--n": total } as CSSProperties}>
          <span className="drv-c" role="img" aria-label="Google Drive"><GoogleDriveLogo size={62} /></span>
          {people.map((p, i) => (
            <span key={p.key} className={isLinked(p.status) ? "on" : undefined} style={{ "--i": i } as CSSProperties}><u aria-hidden /><i><b>{p.name.trim().charAt(0)}</b><small>{p.name}</small></i></span>
          ))}
        </div>
        <h2>{connected ? tr("{0} من {1} مربوطين", linked, total) : tr("الدرايف مو مربوط")}</h2>
        <p>{sentence}</p>
        {connected && linked < total && <a className="hbtn" href={whatsappUrl(shareText)} target="_blank" rel="noreferrer"><WhatsAppLogo size={20} />{tr("أرسلوا رابط الربط للباقين")}</a>}
        {!connected && !isLeader && <button type="button" className="hbtn" onClick={() => navigate("/team")}>{tr("مين القائد؟")}</button>}
      </section>

      <section className="drv-p" aria-labelledby="dv-who">
        <h2 id="dv-who">{tr("الأشخاص")}{syncing && <WSpin size={18} />}</h2>
        <ul>
          {people.map((p, i) => (
            <li key={p.key} style={{ "--i": i } as CSSProperties} className={isLinked(p.status) ? "on" : undefined}>
              <i aria-hidden>{p.name.trim().charAt(0)}</i>
              <span><b>{p.name}</b><small>{p.role}</small></span>
              {pill(p)}
              <p>{p.sub}</p>
              {action(p)}
            </li>
          ))}
        </ul>
        {anyBlocked && <p className="drv-w">{tr("ليش؟ فيه ملفات انرفعت للمجلد من درايف مباشرة، وGoogle ما يخلّي Wesync يشارك مجلد فيه ملفات ما رفعها هو. أضيفوهم مرة وحدة من درايف، وارفعوا ملفاتكم من Wesync عشان ما تتكرر.")}</p>}
      </section>

      <section className="drv-p" aria-labelledby="dv-tree">
        <h2 id="dv-tree">{tr("ترتيب المجلد")}</h2>
        <ul className="drv-f">
          {list.map((f, i) => (
            <li key={f.key} style={{ "--i": i } as CSSProperties}><span aria-hidden><s /></span><b>{f.name}</b><small className="num">{folders ? tr("{0} ملف", f.count) : tr("ينضاف لحاله")}</small></li>
          ))}
        </ul>
      </section>

      <Dialog open={!!emailFor} onClose={() => setEmailFor(null)} title={emailFor?.supervisor ? tr("إيميل المشرف/ة") : tr("إيميل {0}", emailFor?.name ?? "")}>
        <div className="flex flex-col gap-3">
          <p className="m-0 text-sm text-ws-text-accent">{tr("نشارك مجلد الفريق مع هالإيميل، ويوصله تنبيه من Google.")}</p>
          <input className="v3-select w-full" type="email" dir="ltr" value={emailDraft} onChange={(e) => setEmailDraft(e.target.value)} placeholder="name@example.com" aria-label={tr("الإيميل")} />
          <button type="button" className="lx-go" disabled={busy || !EMAIL.test(emailDraft.trim())} onClick={() => void saveEmail()}>
            {busy ? tr("نحفظ…") : tr("أضيفوه وشاركوا المجلد")}
          </button>
        </div>
      </Dialog>
      <Dialog open={roleOpen} onClose={() => setRoleOpen(false)} title={tr("صلاحية {0}", supName)}>
        <div className="flex flex-col gap-2">
          {(
            [
              ["commenter", tr("تشوف وتعلّق (الافتراضي)"), tr("تشوف كل الملفات وتعلّق، بس ما تعدّل")],
              ["reader", tr("تقرا بس"), tr("تشوف الملفات بدون تعليقات")],
              ["writer", tr("تعدّل"), tr("تعدّل على ملفات الفريق مثلكم")],
            ] as const
          ).map(([id, title, sub]) => {
            const on = (people.find((p) => p.supervisor)?.row?.role ?? "commenter") === id;
            return (
              <button key={id} type="button" className={clsx("dv-opt", on && "on")} onClick={() => void changeRole(id)} disabled={busy}>
                <b className="block text-base">{title}</b>
                <span className="block text-sm text-ws-muted">{sub}</span>
              </button>
            );
          })}
        </div>
      </Dialog>
    </div>
  );
}
