import type { Door } from "./doorFor";

/** صور الكانفس الـ٢٤ في public/ph — أربع صور لكل باب، بلون الباب نفسه.
    شكل فقط: ما تدخل في أي منطق أو بيانات. */
const BY_DOOR: Record<Door, string[]> = {
  home: ["t1", "o1", "s1", "w1"],
  project: ["w1", "s1", "c1", "t1"],
  search: ["s1", "s2", "s3", "s4"],
  write: ["w1", "w2", "w3", "w4"],
  collect: ["c1", "c2", "c3", "c4"],
  team: ["t1", "t2", "t3", "t4"],
  sup: ["m1", "m2", "m3", "m4"],
  more: ["o1", "o2", "o3", "o4"],
  auth: ["t4", "s1", "w1", "o3"],
};

/** صورة ثابتة لكل عنصر حسب ترتيبه — نفس العنصر ياخذ نفس الصورة كل مرة */
export function photoFor(door: Door, index: number): string {
  const list = BY_DOOR[door] ?? BY_DOOR.more;
  return list[index % list.length];
}

export function photosOf(door: Door): string[] {
  return BY_DOOR[door] ?? BY_DOOR.more;
}
