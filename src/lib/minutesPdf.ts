import { savePdf } from "./docs/html";
import type { Block, Doc } from "./docs/model";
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
  const list = (items: string[], mark: (i: number) => string): Block[] => (items.length ? items.map((text, i) => ({ k: "li", mark: mark(i), text })) : [{ k: "miss", text: "None." }]);
  const h = (text: string): Block => ({ k: "h", level: 1, text });
  return {
    title: d.title,
    sub: [d.dateLabel, d.timeRange].filter(Boolean).join(" · "),
    rtl: false,
    logo: d.logoDataUrl,
    stamp: d.approvedOn ? ["Approved by the supervisor", d.approvedOn] : null,
    meta: [
      ["Minutes No.:", d.number],
      ["Research title:", d.projectTitle],
      ["Supervisor:", d.supervisorName],
      [`Attendees (${d.came} of ${d.total}):`, d.attendees.join("\n")],
      ["Place:", d.room],
    ],
    blocks: [
      h("1. Discussion"), ...list(d.discussion, () => "•"),
      h("2. Decisions"), ...list(d.decisions, (i) => `${i + 1}.`),
      h("3. Action Items"),
      ...(d.actions.length ? [{ k: "table", cols: ["Task", "Owner", "Due date"], w: [54, 22, 24], rows: d.actions.map((a) => [a.text, a.owner, a.due]) } as Block] : list([], () => "")),
      ...(d.open.length ? [h("4. Open for the next meeting"), ...list(d.open, () => "•")] : []),
      { k: "sign", cols: ["Role", "Full Name", "Signature"], rows: [["Minutes taken by", d.writer, ""], ["Supervisor", d.supervisorName, ""]] },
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
