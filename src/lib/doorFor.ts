/** يحدّد «الباب» الذي تنتمي له الصفحة الحالية — منه يُشتق لون هويتها.
    نفس أبواب التنقّل السبعة، بلا أي تغيير في المسارات. */
export type Door =
  | "home" | "search" | "write" | "collect" | "team" | "sup" | "more" | "auth";

const MAP: [RegExp, Door][] = [
  [/^\/(login|signup|reset-password|onboard)/, "auth"],
  [/^\/(research-search|evidence-library|literature-review|glossary)/, "search"],
  [/^\/(write|proposal|methodology|ethical-approval|chapter|full-document)/, "write"],
  [/^\/(fieldwork|study-kit|survey|surveys|survey-builder|stats-studio|tools-library)/, "collect"],
  [/^\/(team|tasks|chat|planner)/, "team"],
  [/^\/(supervisor|meeting|minutes|feedback)/, "sup"],
  [/^\/(calendar|files|timeline|viva|pricing|story|guide|legal|celebration|admin)/, "more"],
];

export function doorFor(pathname: string): Door {
  const p = pathname.toLowerCase();
  for (const [re, door] of MAP) if (re.test(p)) return door;
  return "home";
}
