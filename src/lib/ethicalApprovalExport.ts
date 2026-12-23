import type { EthicalApproval, Methodology } from "../data/types";
import { formatDateLongEn } from "./date";
import type { Block, Doc } from "./docs/model";

export interface EthicalApprovalExportInput {
  projectTitle: string;
  aim: string;
  design: string;
  setting: string;
  /** يعبّي خانات العينة والأدوات وطريقة الجمع بالنموذج */
  methodology?: Methodology;
  ethicalApproval: EthicalApproval;
}

/* نصوص نموذج KAU الرسمي بالإنجليزي، بنفس ترتيبه: خانة اللجنة، ثم Section one / two / three والتواقيع */
const PRINCIPLES: [keyof EthicalApproval["principles"], string][] = [
  ["writtenExplanation", "Will participants be offered a written explanation of the research?"],
  ["oralExplanation", "Will participants be offered an oral explanation of the research?"],
  ["writtenConsent", "Will participants sign a consent form?"],
  ["oralConsent", "Will oral consent be obtained from participants?"],
  ["voluntaryInformed", "Will participants be informed that participation is voluntary?"],
  ["withdrawOption", "Will participants be offered the opportunity to withdraw at any time without giving a reason?"],
  ["harmInformed", "Will participants be informed about any potential harm to them from taking part?"],
  ["confidentialityGuaranteed", "Will participants be guaranteed confidentiality?"],
  ["anonymityGuaranteed", "Will participants be guaranteed anonymity?"],
  ["vulnerableGroupsInformed", "If the research involves vulnerable groups, will they be informed they may omit items?"],
  ["interviewNoExplanationNeeded", "If the research involves interviews, will participants be informed that they do not have to answer questions or explain why?"],
  ["safeDataStorage", "Has safe data storage been secured?"],
  ["willPublish", "Will the researcher(s) publish or present the findings of the research?"],
];

const ATTACHMENTS: [keyof EthicalApproval["attachments"], string][] = [
  ["protocolOrProposal", "Research protocol or proposal"],
  ["participantInfoSheet", "Participant Information Sheet"],
  ["consentForm", "Participant consent form"],
  ["studyTools", "Study tools"],
  ["otherSupportiveDocs", "Other supportive documents"],
];

const TYPES: Record<string, string> = { faculty: "Faculty Member", graduate: "Graduate Student" };

export function ethicsBlocks(input: EthicalApprovalExportInput): Block[] {
  const { ethicalApproval: ea, methodology: m } = input;
  const date = (d: string | null | undefined) => (d ? formatDateLongEn(d) : "");
  const join = (...v: (string | undefined)[]) => v.filter((x) => x?.trim()).join("\n");
  const box = (on: boolean, text: string) => `${on ? "✓" : "☐"} ${text}`;
  return [
    { k: "p", text: "This section for ethical committee uses only.", tone: "strong" },
    { k: "kv", rows: [["Ref. Number:", ea.refNumber ?? ""], ["Meeting date:", date(ea.meetingDate)], ["Outcome:", [box(ea.outcome === "granted", "Granted"), box(ea.outcome === "amendments", "Amendments"), box(ea.outcome === "rejected", "Rejected")].join("\u00a0".repeat(6))]] },
    { k: "h", level: 3, text: "Section one:" },
    {
      k: "kv",
      rows: [
        ["Application date:", date(ea.applicationDate)],
        ["Principal investigator:\nName / Affiliation / Email", join(ea.piName, ea.piAffiliation, ea.piEmail)],
        ["Principal investigator type:", TYPES[ea.piType] ?? "Undergraduate Student"],
        ["Registration No.:", ea.registrationNo],
        ["Other researchers:", ea.otherResearchers ?? ""],
        ["Name of supervisor/s:", ea.supervisorNames],
        ["Expected start date:", date(ea.expectedStartDate)],
        ["Expected end date:", date(ea.expectedEndDate)],
        ["Title of study:", input.projectTitle],
        ["Aim:", input.aim],
        ["Design:", input.design],
        ...(m ? ([["Sample and participants details:", join(m.population, m.sampling.samplingTechnique, m.sampling.sampleSize)]] as [string, string][]) : []),
        ["Setting:", input.setting],
        ...(m ? ([["Data collection questionnaires/tools:", join(...m.dataCollectionMethods)], ["Explain data collection procedure:", m.dataCollectionProcedure]] as [string, string][]) : []),
        ["Persons involved in conducting the study:", ea.personsInvolved],
        ["Explain how the data will be managed to maintain study protection and confidentiality:", ea.dataManagementConfidentiality],
        ["Details of any grants/funding/financial support:", ea.fundingDetails],
      ],
    },
    { k: "h", level: 3, text: "Section two: Principles incorporated into the study" },
    { k: "table", mid: true, cols: ["Ethical principles", "Yes", "No", "Not Applicable"], w: [58, 12, 12, 18], rows: PRINCIPLES.map(([key, text]) => { const a = ea.principles[key]; return [text, a === "yes" ? "✓" : "", a === "no" ? "✓" : "", a === "na" ? "✓" : ""]; }) },
    { k: "h", level: 3, text: "Section three: Attachment" },
    { k: "table", mid: true, cols: ["Attachment", "Yes", "No"], w: [64, 18, 18], rows: ATTACHMENTS.map(([key, text]) => [text, ea.attachments[key] ? "✓" : "", ea.attachments[key] ? "" : "✓"]) },
    { k: "sign", cols: ["", "Signature", "Date"], rows: [["Applicant", "", ""], ["Supervisor (if the applicant is a student)", "", ""]] },
  ];
}

/** طلب الموافقة الأخلاقية بنفس ترتيب وحقول نموذج KAU الرسمي */
export const ethicsDoc = (input: EthicalApprovalExportInput): Doc => ({
  title: "Application for Nursing Research Ethical Approval",
  org: ["Ministry of Education", "King Abdulaziz University", "Faculty of Nursing"],
  rtl: false,
  blocks: ethicsBlocks(input),
});

export async function buildEthicalApprovalDoc(input: EthicalApprovalExportInput): Promise<Blob> {
  return (await import("./docs/word")).docToWord(ethicsDoc(input));
}
