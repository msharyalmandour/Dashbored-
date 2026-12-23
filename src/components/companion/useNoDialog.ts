import { useEffect, useState } from "react";

/** ما نزاحم نافذة مفتوحة: ننتظر لين تتسكّر */
export function useNoDialog(active: boolean): boolean {
  const [clear, setClear] = useState(false);
  useEffect(() => {
    if (!active) return;
    const look = () => setClear(!document.querySelector('[aria-modal="true"]'));
    const t = setInterval(look, 700);
    return () => clearInterval(t);
  }, [active]);
  return clear;
}
