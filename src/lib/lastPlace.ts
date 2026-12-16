import { FILES_TOOLS, JOURNEY_STAGES, TEAM_TOOLS } from "./places";

/* «كمّل من وين وقفت» (A8.2): آخر أداة فتحها الطالب (من أدوات الأماكن)، لهالجهاز. */
const KEY = "wesync.lastPlace";
const TOOLS = [...JOURNEY_STAGES.flatMap((s) => s.tools), ...TEAM_TOOLS, ...FILES_TOOLS];

export function rememberPlace(pathname: string): void {
  const tool = TOOLS.find((t) => pathname === t.to || pathname.startsWith(t.to + "/"));
  if (!tool) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ path: pathname, label: tool.label }));
  } catch {
    /* تصفح خاص */
  }
}

export function lastPlace(): { path: string; label: string } | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null") as { path?: string; label?: string } | null;
    return v?.path && v.label ? { path: v.path, label: v.label } : null;
  } catch {
    return null;
  }
}
