import type { HTMLAttributes, ReactNode } from "react";

/* كرت نظام التصميم: سطح رمادي محايد وحدّ خفيف. «مو كل شي كرت» (A7): للعناصر القليلة المهمة بس.
   onClick يخليه قابل للضغط (زر حقيقي للوحة المفاتيح والقارئ الصوتي). */
export default function Card({
  children,
  onClick,
  className,
  label,
  ...rest
}: { children: ReactNode; onClick?: () => void; label?: string } & Omit<HTMLAttributes<HTMLElement>, "onClick">) {
  const cls = ["ds-card", onClick && "ds-card--press", className].filter(Boolean).join(" ");
  if (onClick)
    return (
      <button type="button" className={cls} onClick={onClick} aria-label={label} {...(rest as HTMLAttributes<HTMLButtonElement>)}>
        {children}
      </button>
    );
  return (
    <div className={cls} {...(rest as HTMLAttributes<HTMLDivElement>)}>
      {children}
    </div>
  );
}
