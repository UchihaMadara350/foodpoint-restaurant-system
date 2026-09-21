"use client";
import { InputHTMLAttributes, useState } from "react";
import { cn } from "@/lib/cn";

// Image with graceful fallback — never show a broken-image icon.
const FALLBACK =
  "data:image/svg+xml," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300" viewBox="0 0 400 300"><rect width="400" height="300" fill="#F0E9DC"/><text x="200" y="155" font-family="sans-serif" font-size="64" text-anchor="middle" fill="#C9BFAE">🍽️</text></svg>`,
  );

export function FoodImage({
  src,
  alt,
  className,
}: {
  src?: string;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  return (
    <img
      src={!src || failed ? FALLBACK : src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={cn("object-cover", className)}
      draggable={false}
    />
  );
}

export function QuantityStepper({
  value,
  onChange,
  min = 0,
  max = 50,
  small,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  small?: boolean;
}) {
  const btn = cn(
    "grid place-items-center rounded-full border border-line bg-card font-bold text-ink transition-all hover:border-primary hover:text-primary active:scale-95 disabled:opacity-40",
    small ? "size-8 text-base" : "size-10 text-lg",
  );
  return (
    <div className="flex items-center gap-2" role="group" aria-label="Quantity">
      <button
        type="button"
        aria-label="Decrease quantity"
        className={btn}
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
      >
        −
      </button>
      <span
        aria-live="polite"
        className={cn("min-w-7 text-center font-bold tabular-nums", small ? "text-sm" : "text-base")}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        className={btn}
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
      >
        +
      </button>
    </div>
  );
}

export function SearchInput({
  value,
  onChange,
  placeholder = "Search…",
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, "onChange" | "value">) {
  return (
    <div className={cn("relative", className)}>
      <span aria-hidden className="absolute left-4 top-1/2 -translate-y-1/2 text-muted">
        ⌕
      </span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        role="searchbox"
        aria-label={placeholder}
        className="h-12 w-full rounded-[13px] border border-line bg-card pl-11 pr-4 text-[15px] placeholder:text-muted/70 transition-all focus:border-primary focus:shadow-[0_0_0_3px_var(--color-primary-soft)]"
      />
    </div>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  ariaLabel?: string;
}) {
  return (
    <div role="tablist" aria-label={ariaLabel} className="flex flex-wrap gap-2">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-all",
              active
                ? "border-primary bg-primary-soft text-primary-deep shadow-sm"
                : "border-line bg-card text-muted hover:border-primary/50 hover:text-ink",
            )}
          >
            {o.label}
            {o.count != null && (
              <span
                className={cn(
                  "grid min-w-5 place-items-center rounded-full px-1 text-[11px] font-bold",
                  active ? "bg-primary/20 text-primary-deep" : "bg-primary-soft text-primary-deep",
                )}
              >
                {o.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
