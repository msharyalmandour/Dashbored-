import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

type ToastTone = "brand" | "amber" | "rose";

interface ToastInput {
  title: string;
  desc?: string;
  icon: LucideIcon;
  tone?: ToastTone;
}

interface ToastItem extends ToastInput {
  id: number;
}

interface ToastContextValue {
  showToast: (t: ToastInput) => void;
}

import { wesyDo } from "../lib/agentBus";
import PixelWesy from "../components/brand/PixelWesy";

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

let idCounter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const showToast = useCallback((t: ToastInput) => {
    const id = idCounter++;
    if (t.tone !== "rose") wesyDo("cheer");
    setToasts((prev) => [...prev, { ...t, id }]);
    setTimeout(() => setToasts((prev) => prev.filter((x) => x.id !== id)), 4600);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="tt-w print:hidden" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="tt" data-tone={t.tone ?? "brand"}>
            <span className="tt-s"><PixelWesy act={t.tone === "rose" || t.tone === "amber" ? "think" : "cheer"} size={64} /></span>
            <div><b>{t.title}</b>{t.desc && <p>{t.desc}</p>}</div>
            <i aria-hidden><t.icon size={20} /></i>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
