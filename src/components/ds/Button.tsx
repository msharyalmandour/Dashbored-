import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { WSpin } from "../brand/WLogo";

/* زر نظام التصميم (A7). ثلاث أنواع بس:
   - primary: الزر الأساسي، واحد بس بكل شاشة. كريمي ونصّه أسود على الأسود، أو أسود على التدرّج (onGradient).
   - secondary: حدّ خفيف.
   - quiet: نص بس.
   أقل ارتفاع ٤٤ بكسل (هدف اللمس). loading يعرض WE / SYNC يتحركون ويمنع الضغط مرتين. */

export type ButtonVariant = "primary" | "secondary" | "quiet";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  /** الزر الأساسي فوق تدرّج ويسنك: أسود ونصّه أبيض */
  onGradient?: boolean;
  loading?: boolean;
  /** أيقونة قبل النص (lucide) */
  icon?: ReactNode;
  block?: boolean;
  size?: "m" | "s";
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", onGradient, loading, icon, block, size = "m", className, children, disabled, type = "button", ...rest },
  ref,
) {
  const cls = [
    "ds-btn",
    `ds-btn--${variant}`,
    onGradient && variant === "primary" && "ds-btn--on-grad",
    block && "ds-btn--block",
    size === "s" && "ds-btn--s",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <button ref={ref} type={type} className={cls} disabled={disabled || loading} aria-busy={loading || undefined} {...rest}>
      {loading ? <WSpin size={14} /> : icon}
      <span>{children}</span>
    </button>
  );
});

export default Button;
