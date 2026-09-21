import { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

type Tone = "primary" | "success" | "warning" | "danger" | "info" | "neutral";

const tones: Record<Tone, string> = {
  primary: "bg-primary-soft text-primary-deep",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  info: "bg-info-soft text-info",
  neutral: "bg-black/5 text-muted",
};

export function Badge({
  tone = "neutral",
  className,
  ...rest
}: HTMLAttributes<HTMLSpanElement> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-1 text-[11px] font-extrabold",
        tones[tone],
        className,
      )}
      {...rest}
    />
  );
}

const statusTone: Record<string, Tone> = {
  AVAILABLE: "success",
  ACTIVE: "success",
  CONFIRMED: "success",
  SERVED: "success",
  SUCCESS: "success",
  PAID: "success",
  CASH_CONFIRMED: "success",
  COMPLETED: "success",
  OCCUPIED: "primary",
  BILL_REQUESTED: "warning",
  PAYMENT_PENDING: "warning",
  PENDING: "warning",
  CASH_PENDING: "warning",
  RESERVED: "info",
  RECEIVED: "info",
  UNPAID: "warning",
  MAINTENANCE: "neutral",
  CANCELLED: "danger",
  FAILED: "danger",
  CLEARED: "neutral",
  CLOSED: "neutral",
  OPEN: "neutral",
  FINAL_REQUESTED: "warning",
};

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge tone={statusTone[status] ?? "neutral"} className={className}>
      {status.replace(/_/g, " ")}
    </Badge>
  );
}
