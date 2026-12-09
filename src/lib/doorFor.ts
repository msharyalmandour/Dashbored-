/** يحدّد «الباب» الذي تنتمي له الصفحة الحالية — منه يُشتق لون هويتها. */
export type Door =
  | "home" | "project" | "search" | "write" | "collect" | "team" | "sup" | "more" | "auth";

const MAP: [RegExp, Door][] = [
  [/^\/(login|welcome|s\/|survey|celebration|brand|legal)/, "auth"],
  [/^\/project/, "project"],
  [/^\/(research-search|glossary)/, "search"],
  [/^\/(evidence|literature-review)/, "more"],
  [/^\/(proposal|methodology|ethical-approval|story|desk)/, "write"],
  [/^\/(fieldwork|collect|study-kit|surveys|stats|tools-library)/, "collect"],
  [/^\/(team|tasks|chat|planner|timeline)/, "team"],
  [/^\/(supervisor|meet|meeting-minutes|feedback|requests)/, "sup"],
  [/^\/(calendar|files|viva|receipts|ambassador|admin|guide|learn)/, "more"],
];

export function doorFor(pathname: string): Door {
  const p = pathname.toLowerCase();
  for (const [re, door] of MAP) if (re.test(p)) return door;
  return "home";
}
