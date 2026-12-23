import { formatDateFullEn } from "./date";
import { textBlocks, type Block, type Doc } from "./docs/model";

export interface MeetingMinutesExportInput {
  meetingDate: string;
  agenda?: string;
  attendees: string[];
  discussion: string;
  decisions: string;
  actionItems: string;
}

const lines = (text: string) => text.split(/\n+/).map((l) => l.replace(/^(?:[-•*]|\d{1,2}[.)])\s*/, "").trim()).filter(Boolean);
const numbered = (items: string[]): Block[] => (items.length ? items.map((text, i) => ({ k: "li", mark: `${i + 1}.`, text })) : [{ k: "miss", text: "None." }]);

export const minutesDoc = (input: MeetingMinutesExportInput): Doc => ({
  title: "Meeting Minutes",
  sub: formatDateFullEn(input.meetingDate),
  rtl: false,
  meta: [["Attendees:", input.attendees.join("\n")]],
  blocks: [
    ...(input.agenda?.trim() ? [{ k: "h", level: 1, text: "Agenda" } as Block, ...textBlocks(input.agenda)] : []),
    { k: "h", level: 1, text: "Discussion" },
    ...(input.discussion.trim() ? textBlocks(input.discussion) : numbered([])),
    { k: "h", level: 1, text: "Decisions" },
    ...numbered(lines(input.decisions)),
    { k: "h", level: 1, text: "Action Items" },
    ...numbered(lines(input.actionItems)),
  ],
});

export async function buildMeetingMinutesDoc(input: MeetingMinutesExportInput): Promise<Blob> {
  return (await import("./docs/word")).docToWord(minutesDoc(input));
}
