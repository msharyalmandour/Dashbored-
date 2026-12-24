import { guessFromName, precheck, type DocType } from "./reqDocs";

/* كرت «ارموا ملفات بحثكم هنا» بالرئيسية. الملفات تنفرز لطريقين موجودين أصلًا:
   الروبريك والتكليف والأدلة → تحليل المتطلبات (doc-process ثم rubric-analyze)، والباقي → «ارموا أي شي» (drop-read). */

/** ملفات ينطلع منها متطلبات ومواعيد. ملاحظات المشرف تروح لـ«ارموا» لأنه يعرف يحطها بمكانها */
const REQ: DocType[] = ["rubric", "assignment_brief", "research_guidelines", "thesis_guidelines", "university_regulations"];

export function splitFiles(files: File[]): { req: { file: File; type: DocType }[]; rest: File[] } {
  const req: { file: File; type: DocType }[] = [];
  const rest: File[] = [];
  for (const file of files) {
    const type = guessFromName(file.name);
    if (REQ.includes(type) && !precheck(file)) req.push({ file, type });
    else rest.push(file);
  }
  return { req, rest };
}

/** الفريق رفع أساسياته؟ أي واحد من هذي يكفي عشان الرئيسية تبقى هادية */
export const hasBasics = (x: { reqDocs: number; papers: number; written: boolean; filedDrops: number }) => x.reqDocs > 0 || x.papers > 0 || x.written || x.filedDrops > 0;

const WEEK = 7 * 864e5;
const laterKey = (uid: string, teamId: string) => `wesync.homeDrop.later.${uid}.${teamId}`;
const doneKey = (teamId: string) => `wesync.homeDrop.done.${teamId}`;
const get = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const set = (k: string, v: string) => {
  try {
    localStorage.setItem(k, v);
  } catch {
    // بدون تخزين: يختفي لهالجلسة بس
  }
};
/** «مو الحين» = أسبوع، مو للأبد */
export const isLater = (uid: string, teamId: string, now = Date.now()) => now - Number(get(laterKey(uid, teamId)) ?? 0) < WEEK;
export const putLater = (uid: string, teamId: string, now = Date.now()) => set(laterKey(uid, teamId), String(now));
export const isDone = (teamId: string) => get(doneKey(teamId)) === "1";
export const putDone = (teamId: string) => set(doneKey(teamId), "1");

/** الرئيسية تستلم الملفات المسحوبة عليها وهي تعرض الكرت، عشان الروبريك ينحلّل كمان */
let taker: ((files: File[]) => void) | null = null;
export const setHomeTaker = (fn: typeof taker) => void (taker = fn);
export function homeTake(files: File[]): boolean {
  if (!taker) return false;
  taker(files);
  return true;
}
/** شاشة «ارموا» انقفلت (انحطت الملفات أو تركوها) */
export const DROP_CLOSED = "wesync:drop-closed";
