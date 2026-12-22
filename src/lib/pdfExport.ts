import { docToHtml, savePdf } from "./docs/html";
import { proposalDoc } from "./docs/proposal";
import { safeExportFilename, type WordExportInput } from "./wordExport";

/** HTML البحث الكامل — من نفس وصف المستند اللي يبني Word، فالملفين متطابقين */
export const fullExportPdfHtml = (input: WordExportInput): string => docToHtml(proposalDoc(input));

/** ينزّل PDF البحث. يرمي خطأ لو فشل السيرفر والنافذة، عشان الواجهة تعرضه بدل الصمت */
export async function downloadFullPdf(input: WordExportInput, filename: string): Promise<"server" | "print"> {
  const how = await savePdf(proposalDoc(input), safeExportFilename(filename, "pdf"));
  if (how === "failed") throw new Error("pdf_failed");
  return how;
}
