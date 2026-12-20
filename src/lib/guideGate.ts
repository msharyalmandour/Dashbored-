import type { QuestState } from "./quest";

/** بوابة عرض واحد: الجولة تُعرض بس لما ما فيه إرشاد ثاني شغّال — تجهيز
    المساحة (/quest) ما خلص ولا تخطّى = هو الإرشاد الوحيد الحين. */
export function shouldOfferTour(input: {
  uid: string;
  dismissed: boolean;
  explainSeen: boolean;
  tourFinished: boolean;
  tourActive: boolean;
  quest: QuestState | null;
}): boolean {
  if (!input.uid || input.dismissed || input.explainSeen) return false;
  if (input.tourFinished || input.tourActive) return false;
  if (input.quest && !input.quest.finished && !input.quest.skipped) return false;
  return true;
}
