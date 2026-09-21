import { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Spinner({ className }: { className?: string }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      className={cn(
        "inline-block size-5 animate-spin rounded-full border-2 border-primary border-t-transparent",
        className,
      )}
    />
  );
}

export function LoadingState({ label = "Loading…" }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted">
      <Spinner className="size-8" />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function EmptyState({
  title,
  hint,
  action,
  icon,
}: {
  title: string;
  hint?: string;
  action?: React.ReactNode;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-14 text-center">
      {icon ?? (
        <span className="mb-1 grid size-14 place-items-center rounded-[14px] bg-primary-soft text-2xl">
          🍽️
        </span>
      )}
      <p className="text-[15px] font-bold">{title}</p>
      {hint && <p className="max-w-xs text-sm text-muted">{hint}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "Something went wrong",
  hint,
  onRetry,
}: {
  title?: string;
  hint?: string;
  onRetry?: () => void;
}) {
  return (
    <EmptyState
      title={title}
      hint={hint ?? "Please try again. If it keeps happening, let the staff know."}
      icon={
        <span className="mb-1 grid size-14 place-items-center rounded-[14px] bg-danger-soft text-2xl">
          ⚠️
        </span>
      }
      action={
        onRetry ? (
          <button
            onClick={onRetry}
            className="rounded-[10px] border border-line bg-card px-5 py-2 text-sm font-semibold hover:border-primary"
          >
            Try again
          </button>
        ) : undefined
      }
    />
  );
}
