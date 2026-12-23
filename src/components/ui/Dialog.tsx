import type { ReactNode } from "react";
import PopForm from "./PopForm";

/** نافذة فيها نموذج أو تفاصيل: بشكل الكرت المنبثق */
export default function Dialog({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  if (!open) return null;
  return <PopForm onClose={onClose} title={title}>{children}</PopForm>;
}
