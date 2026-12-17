import type { CalendarEvent } from "../data/types";
import { tr } from "./i18n";

export const RIYADH_ZONE_LABEL = () => tr("توقيت الرياض · Asia/Riyadh · UTC+3");

/** حجوزات الدكتورة المؤكدة والمعلّقة تصير مواعيد بالتقويم، بدون ما نكرر الملغى */
export function bookingsAsEvents(
  bookings: { id: string; date: string; time: string; status: string; note?: string }[],
  supervisorName: string,
): CalendarEvent[] {
  const who = supervisorName.trim() || tr("الدكتورة");
  const zone = RIYADH_ZONE_LABEL();
  return bookings
    .filter((b) => b.status === "pending" || b.status === "confirmed")
    .map((b) => ({
      id: `booking-${b.id}`,
      date: b.date,
      time: (b.time || "09:00").slice(0, 5),
      title: b.status === "pending" ? tr("موعد مع {0} · بانتظار التأكيد", who) : tr("موعد مع {0}", who),
      type: "meeting",
      location: [b.note?.trim(), zone].filter(Boolean).join(" · "),
    }));
}
