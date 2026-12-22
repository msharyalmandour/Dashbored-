import type { Task } from "../../data/types";
import { isEn, tr } from "../../lib/i18n";

export interface DayItem {
  id: string;
  kind: "meet" | "task";
  /** اليوم اللي يطلع فيه: المتأخر يطلع باليوم الحالي عشان ما يضيع */
  day: string;
  title: string;
  who: string;
  when: string;
  late: boolean;
  to: string;
  href?: string;
}
interface Meet { id: string; date: string; time: string; title: string; where: string; link: string | null }

export function dayItems(tasks: Task[], meets: Meet[], today: string, nameOf: (id: string) => string): DayItem[] {
  const m: DayItem[] = meets
    .map((x) => ({ id: x.id, kind: "meet" as const, day: x.date.slice(0, 10), title: x.title, who: x.link ? "" : x.where, when: x.time, late: false, to: "/meeting-minutes", href: x.link ?? undefined }))
    .sort((a, b) => a.when.localeCompare(b.when));
  const t: DayItem[] = tasks
    .filter((x) => x.status !== "done" && x.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
    .map((x) => {
      const due = x.dueDate.slice(0, 10);
      const late = due < today;
      return { id: x.id, kind: "task" as const, day: late ? today : due, title: x.title, who: nameOf(x.assigneeId), when: late ? tr("متأخرة") : "", late, to: `/tasks?task=${x.id}` };
    });
  return [...m, ...t];
}

/** «مهمة وحدة»، «مهمتين»، «5 مهام»، «12 مهمة» */
export function tasksWord(n: number): string {
  if (n === 1) return tr("مهمة وحدة");
  if (n === 2) return tr("مهمتين");
  if (isEn || n <= 10) return tr("{0} مهام", n);
  return tr("{0} مهمة", n);
}
