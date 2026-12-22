import { formatDateFull, formatHijri } from "./date";
import { textBlocks, type Block, type Doc } from "./docs/model";
import { isEn, tr } from "./i18n";

export interface MeetingMinutesExportInput {
  meetingDate: string;
  agenda?: string;
  attendees: string[];
  discussion: string;
  decisions: string;
  actionItems: string;
}

const lines = (text: string) => text.split(/\n+/).map((l) => l.replace(/^(?:[-•*]|\d{1,2}[.)])\s*/, "").trim()).filter(Boolean);
const numbered = (items: string[]): Block[] => (items.length ? items.map((text, i) => ({ k: "li", mark: `${i + 1}.`, text })) : [{ k: "miss", text: tr("لا يوجد.") }]);

export function minutesDoc(input: MeetingMinutesExportInput): Doc {
  return {
    title: formatDateFull(input.meetingDate),
    kicker: tr("محضر اجتماع"),
    sub: formatHijri(input.meetingDate) || undefined,
    head: "band",
    rtl: !isEn,
    meta: [[tr("الحاضرون"), input.attendees.join("\n") || tr("لم يُحدد أحد.")]],
    blocks: [
      ...(input.agenda?.trim() ? [{ k: "h", level: 1, text: tr("جدول الأعمال") } as Block, ...textBlocks(input.agenda)] : []),
      { k: "h", level: 1, text: tr("ماذا ناقشنا") },
      ...(input.discussion.trim() ? textBlocks(input.discussion) : numbered([])),
      { k: "h", level: 1, text: tr("القرارات") },
      ...numbered(lines(input.decisions)),
      { k: "h", level: 1, text: tr("المهام المطلوبة") },
      ...numbered(lines(input.actionItems)),
    ],
  };
}

export async function buildMeetingMinutesDoc(input: MeetingMinutesExportInput): Promise<Blob> {
  return (await import("./docs/word")).docToWord(minutesDoc(input));
}
