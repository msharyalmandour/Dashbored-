import { useState } from "react";

/** شي يطلع مرة وحدة لكل مفتاح على هالجهاز: [يطلع الحين؟، علّمه إنه انشاف] */
export function useOnce(key: string): [boolean, () => void] {
  const [show, setShow] = useState(() => {
    try {
      return localStorage.getItem(key) !== "1";
    } catch {
      return false;
    }
  });
  const done = () => {
    try {
      localStorage.setItem(key, "1");
    } catch {
      /* تخزين غير متاح */
    }
    setShow(false);
  };
  return [show, done];
}
