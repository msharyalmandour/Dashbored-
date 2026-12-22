import { savePdf } from "./docs/html";
import type { Block, Doc } from "./docs/model";
import { isEn, tr } from "./i18n";
import { isSupabaseConfigured, supabase } from "./supabaseClient";

/* المحضر الرسمي PDF. مكان شعار الجامعة فاضي لين الفريق يرفع شعاره (ما نخترع شعار). */

export interface PdfData {
  number: string;
  title: string;
  dateLabel: string;
  timeRange: string;
  projectTitle: string;
  supervisorName: string;
  attendees: string[];
  came: number;
  total: number;
  room: string;
  discussion: string[];
  decisions: string[];
  actions: { text: string; owner: string; due: string }[];
  open: string[];
  writer: string;
  approvedOn: string | null;
  logoDataUrl: string | null;
}

/** أرقام غربية 0–9 بكل مكان (قاعدة الهوية) */
export const arNum = (n: number | string) => String(n);

export function minutesPdfDoc(d: PdfData): Doc {
  const list = (items: string[], mark: (i: number) => string): Block[] => (items.length ? items.map((text, i) => ({ k: "li", mark: mark(i), text })) : [{ k: "miss", text: tr("لا يوجد.") }]);
  const h = (text: string): Block => ({ k: "h", level: 1, text });
  return {
    title: d.title,
    kicker: tr("محضر اجتماع"),
    sub: [d.dateLabel, d.timeRange].filter(Boolean).join(" · "),
    head: "band",
    rtl: !isEn,
    logo: d.logoDataUrl,
    stamp: d.approvedOn ? [tr("معتمد"), d.approvedOn] : null,
    meta: [
      [tr("رقم المحضر"), d.number],
      [tr("عنوان البحث"), d.projectTitle],
      [tr("المشرف/ة"), d.supervisorName],
      [tr("الحضور"), `${d.attendees.join(tr("، ")) || "—"} (${tr("{0} من {1}", d.came, d.total)})`],
      [tr("المكان"), d.room],
    ],
    blocks: [
      h(`1. ${tr("ملخص النقاش")}`), ...list(d.discussion, () => "•"),
      h(`2. ${tr("القرارات")}`), ...list(d.decisions, (i) => `${i + 1}.`),
      h(`3. ${tr("بنود العمل")}`),
      ...(d.actions.length ? [{ k: "table", cols: [tr("البند"), tr("المسؤول"), tr("الموعد")], w: [58, 22, 20], rows: d.actions.map((a) => [a.text, a.owner, a.due]) } as Block] : list([], () => "")),
      ...(d.open.length ? [h(`4. ${tr("مفتوح للاجتماع الجاي")}`), ...list(d.open, () => "•")] : []),
      { k: "sign", cols: [tr("الصفة"), tr("الاسم"), tr("التوقيع")], rows: [[tr("كاتب المحضر"), d.writer || "—", ""], [tr("اعتماد المشرف/ة"), d.supervisorName || "—", ""]] },
    ],
  };
}

export const downloadMinutesPdf = (d: PdfData, fileName: string) => savePdf(minutesPdfDoc(d), fileName);

// ── شعار الجامعة (يرفعه الفريق — ما نخترع شعار) ──
export async function uploadLogo(teamId: string, file: File): Promise<string | null> {
  if (!isSupabaseConfigured || file.size > 2 * 1024 * 1024 || !/^image\//.test(file.type)) return null;
  const ext = (file.name.split(".").pop() || "png").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "png";
  const path = `${teamId}/brand/logo-${Date.now().toString(36)}.${ext}`;
  const { error } = await supabase!.storage.from("drops").upload(path, file, { contentType: file.type, upsert: false });
  return error ? null : path;
}
export async function logoDataUrl(teamId: string): Promise<string | null> {
  if (!isSupabaseConfigured) return null;
  const { data } = await supabase!.storage.from("drops").list(`${teamId}/brand`, { limit: 20, sortBy: { column: "created_at", order: "desc" } });
  const f = (data ?? []).find((x) => x.name.startsWith("logo-"));
  if (!f) return null;
  const { data: blob } = await supabase!.storage.from("drops").download(`${teamId}/brand/${f.name}`);
  if (!blob) return null;
  return await new Promise((res) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = () => res(null);
    r.readAsDataURL(blob);
  });
}
