import type { EthicalApproval, EthicalPrincipleAnswer } from "../data/types";
import { formatDateLong } from "./date";
import type { Doc } from "./docs/model";
import { isEn, tr } from "./i18n";

export interface EthicalApprovalExportInput {
  projectTitle: string;
  aim: string;
  design: string;
  setting: string;
  ethicalApproval: EthicalApproval;
}

const answerLabel: Record<Exclude<EthicalPrincipleAnswer, null>, string> = {
  yes: tr("نعم"),
  no: tr("لا"),
  na: tr("لا ينطبق"),
};

const principleLabels: { key: keyof EthicalApproval["principles"]; text: string }[] = [
  { key: "writtenExplanation", text: tr("شرح مكتوب عن البحث") },
  { key: "oralExplanation", text: tr("شرح شفهي عن البحث") },
  { key: "writtenConsent", text: tr("توقيع نموذج موافقة") },
  { key: "oralConsent", text: tr("موافقة شفهية") },
  { key: "voluntaryInformed", text: tr("إبلاغهم أن المشاركة اختيارية") },
  { key: "withdrawOption", text: tr("فرصة الانسحاب بأي وقت دون سبب") },
  { key: "harmInformed", text: tr("إبلاغهم بأي ضرر محتمل") },
  { key: "confidentialityGuaranteed", text: tr("ضمان السرية") },
  { key: "anonymityGuaranteed", text: tr("ضمان إخفاء الهوية") },
  { key: "vulnerableGroupsInformed", text: tr("إبلاغ الفئات المستضعفة بإمكانية تجاوز الأسئلة") },
  { key: "interviewNoExplanationNeeded", text: tr("عدم إلزام المشاركين بتفسير عدم الإجابة بالمقابلات") },
  { key: "safeDataStorage", text: tr("تأمين تخزين آمن للبيانات") },
  { key: "willPublish", text: tr("نشر نتائج البحث") },
];

const attachmentLabels: { key: keyof EthicalApproval["attachments"]; text: string }[] = [
  { key: "protocolOrProposal", text: tr("المقترح البحثي (Protocol)") },
  { key: "participantInfoSheet", text: tr("ورقة معلومات المشارك") },
  { key: "consentForm", text: tr("نموذج الموافقة") },
  { key: "studyTools", text: tr("أداة الدراسة") },
  { key: "otherSupportiveDocs", text: tr("مستندات داعمة أخرى") },
];

/** طلب الموافقة الأخلاقية بنفس ترتيب وحقول نموذج KAU الرسمي */
export function ethicsDoc(input: EthicalApprovalExportInput): Doc {
  const { ethicalApproval: ea } = input;
  const date = (d: string | null | undefined) => (d ? formatDateLong(d) : "");
  const piType = ea.piType === "faculty" ? tr("عضو هيئة تدريس") : ea.piType === "graduate" ? tr("طالب دراسات عليا") : tr("طالب بكالوريوس");
  return {
    title: tr("طلب الموافقة الأخلاقية"),
    sub: "Application for Nursing Research Ethical Approval",
    kicker: "King Abdulaziz University · Faculty of Nursing",
    head: "band",
    rtl: !isEn,
    blocks: [
      { k: "h", level: 1, text: tr("بيانات الطلب — Section One") },
      {
        k: "kv",
        rows: [
          [tr("تاريخ الطلب"), date(ea.applicationDate)],
          [tr("عنوان الدراسة"), input.projectTitle],
          [tr("هدف الدراسة"), input.aim],
          [tr("اسم الباحث الرئيسي"), ea.piName],
          [tr("جهة الباحث الرئيسي"), ea.piAffiliation],
          [tr("بريد الباحث الرئيسي"), ea.piEmail],
          [tr("نوع الباحث الرئيسي"), piType],
          [tr("باحثون آخرون"), ea.otherResearchers ?? ""],
          [tr("المشرف الأكاديمي"), ea.supervisorNames],
          [tr("الرقم الجامعي"), ea.registrationNo],
          [tr("تاريخ البدء المتوقع"), date(ea.expectedStartDate)],
          [tr("تاريخ الانتهاء المتوقع"), date(ea.expectedEndDate)],
          [tr("التصميم"), input.design],
          [tr("مكان الدراسة"), input.setting],
          [tr("الأشخاص المشاركون بإجراء الدراسة"), ea.personsInvolved],
          [tr("إدارة البيانات وسريتها"), ea.dataManagementConfidentiality],
          [tr("تفاصيل التمويل"), ea.fundingDetails],
        ],
      },
      { k: "h", level: 1, text: tr("المبادئ الأخلاقية — Section Two") },
      { k: "kv", wide: true, rows: principleLabels.map((p) => [p.text, ea.principles[p.key] ? answerLabel[ea.principles[p.key] as Exclude<EthicalPrincipleAnswer, null>] : tr("لم يُحدد")]) },
      { k: "h", level: 1, text: tr("المرفقات — Section Three") },
      { k: "kv", wide: true, rows: attachmentLabels.map((a) => [a.text, ea.attachments[a.key] ? tr("مرفق") : tr("غير مرفق")]) },
    ],
  };
}

export async function buildEthicalApprovalDoc(input: EthicalApprovalExportInput): Promise<Blob> {
  return (await import("./docs/word")).docToWord(ethicsDoc(input));
}
