import { blobFileName } from "./docs/english";
import type { CoverInfo } from "./coverInfo";
import type { EthicalApproval, EvidencePaper, Methodology, ProposalSectionRow, ResearchGap, ResearchQuestion, StudyAim } from "../data/types";
import type { CitationStyle } from "./citation";
import type { AppendixBlock, TimelineRow, WritingSectionsInput } from "./fullExport";

export interface WordExportInput {
  /** بيانات الغلاف (الجهة والمقرر والأرقام الجامعية) */
  cover?: CoverInfo;
  /** لو تعبّى نموذج الأخلاقيات ينزل ملحق */
  ethicalApproval?: EthicalApproval;
  projectTitle: string;
  abstract: string;
  /** حقول KAU اختيارية — اللي ما يمررها ما يتغير تصديره (توافق مع مسارات تصدير متوازية) */
  titleAr?: string;
  titleEn?: string;
  abstractAr?: string;
  abstractEn?: string;
  significance?: string;
  limitations?: string;
  noveltyContribution?: string;
  supervisorName: string;
  teamNames: string[];
  sections: ProposalSectionRow[];
  researchGap: ResearchGap;
  studyAim: StudyAim;
  researchQuestions: ResearchQuestion[];
  methodology: Methodology;
  evidenceLibrary: EvidencePaper[];
  /** أسلوب التوثيق بالتصدير — الافتراضي APA كما كان؛ Vancouver مرقّم حسب الظهور */
  citationStyle?: CitationStyle;
  /** أقسام ما بعد المنهجية من الكتابة (نتائج/مناقشة/قيود/خاتمة/توصيات) — الفارغ يُعلَّم ناقصًا */
  writingSections?: WritingSectionsInput;
  /** معرّفات المراجع بترتيب أول استشهاد داخل النص (لترقيم Vancouver) */
  citedPaperIds?: string[];
  /** أبندكس جاهز من appendixBlocks (أداة/معلومات مشارك/موافقة) — غيابه = أقسام مُعلَّمة ناقصة */
  appendix?: AppendixBlock[];
  /** جدول زمني جاهز من timelineRows — غيابه = قسم مُعلَّم ناقص */
  timeline?: TimelineRow[];
}

/** Word للبحث الكامل. الشكل كله من docs/ (نفس مصدر PDF) */
export async function buildProposalWordDoc(input: WordExportInput): Promise<Blob> {
  const [{ proposalDoc }, { docToWord }] = await Promise.all([import("./docs/proposal"), import("./docs/word")]);
  return docToWord(proposalDoc(input));
}

/** اسم ملف آمن للتنزيل: يشيل رموز المسارات والتحكم اللي تفسد الاسم
    أو تخلي المتصفح/النظام يرفضه، ويضمن الامتداد، ويقص الطول.
    العنوان العربي يبقى كما هو (مسموح ومقروء). */
export function safeExportFilename(name: string, ext: string): string {
  const cleanExt = ext.replace(/^\./, "").toLowerCase();
  const base = (name || "")
    .replace(new RegExp(`\\.${cleanExt}$`, "i"), "")
    .replace(/[\\/:*?"<>|]/g, " ")
    .split("")
    .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? " " : ch))
    .join("")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+|[.\s]+$/g, "")
    .slice(0, 100)
    .replace(/[.\s]+$/g, "");
  return `${base || "wesync-research"}.${cleanExt}`;
}

/** تنزيل Blob كملف. إلغاء الـObjectURL يتأخر: إلغاؤه فورًا بعد click
    (السلوك القديم) يقطع التنزيل ببعض المتصفحات فينزل ملف ناقص/غير
    مقروء — وهذا ما صار باختبار الفريق. */
export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export function downloadWordDoc(blob: Blob, filename = "wesync-proposal.docx") {
  downloadBlob(blob, safeExportFilename(blobFileName(blob, filename), "docx"));
}
