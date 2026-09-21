import { ButtonHTMLAttributes, forwardRef } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "success";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary:
    "bg-primary text-white shadow-sm hover:bg-primary-deep active:scale-[0.98] disabled:bg-primary/50",
  secondary:
    "bg-card text-ink border border-line hover:border-primary hover:text-primary active:scale-[0.98] disabled:opacity-50",
  ghost: "text-muted hover:text-ink hover:bg-black/5 active:scale-[0.98]",
  danger:
    "bg-danger text-white hover:brightness-95 active:scale-[0.98] disabled:opacity-50",
  success:
    "bg-success text-white hover:brightness-95 active:scale-[0.98] disabled:opacity-50",
};

const sizes: Record<Size, string> = {
  sm: "min-h-8 px-3 text-[13px]",
  md: "min-h-10 px-4 text-sm",
  lg: "min-h-12 px-6 text-[15px]",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = "primary", size = "md", loading, className, children, disabled, ...rest }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 rounded-[10px] font-bold transition-all duration-150",
        "disabled:cursor-not-allowed",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    >
      {loading && <span className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent" aria-hidden />}
      {children}
    </button>
  ),
);
Button.displayName = "Button";
