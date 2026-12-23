import type { ReactNode } from "react";
import PopForm from "../ui/PopForm";

/* Sheet / Modal (A2.2: التفاصيل تفتح بورقة، مو بالصفحة):
   - شكلها شكل الكرت المنبثق (PopCard): صورة تذوب بكسلات، وويسي، وعنوان كبير.
   - Escape يقفل، والتركيز يدخلها ويرجع للزر اللي فتحها، وTab يدور داخلها.
   - زر أساسي واحد (footer) وخيار هادي. */
export default function Sheet({ open, onClose, title, children, footer, size = "m" }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode; size?: "m" | "l" }) {
  if (!open || typeof document === "undefined") return null;
  return <PopForm onClose={onClose} title={title} footer={footer} size={size}>{children}</PopForm>;
}
