import type { Mood } from "../components/sky/Sky";

/** سما الرئيسية حسب ساعة جهازهم: صباح ونهار ٥–٣، غروب ٤–٦ المغرب، وبعدها ليل */
export const skyMood = (hour: number): Mood => (hour >= 5 && hour < 16 ? "day" : hour >= 16 && hour < 19 ? "dusk" : "night");
