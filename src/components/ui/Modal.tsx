"use client";
import { ReactNode, useEffect } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/cn";

export function Modal({
  open,
  onClose,
  title,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open, onClose]);

  if (!open) return null;
  // Rendered in a portal on document.body so `fixed` is always
  // viewport-relative. (An animated/transformed ancestor would otherwise
  // hijack fixed positioning and push the dialog off-screen.)
  // Centering uses flex + m-auto inside a scrolling container: the dialog
  // sits in the middle of the screen when it fits, and top-aligns with
  // scrolling when it's taller than the viewport — never cut off.
  return createPortal(
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-black/45"
      onClick={onClose}
      role="presentation"
    >
      <div className="flex min-h-full justify-center p-4 sm:p-6">
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "m-auto w-full animate-modal-in rounded-[14px] bg-card p-6 shadow-[var(--shadow-pop)]",
            wide ? "max-w-2xl" : "max-w-md",
          )}
        >
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold tracking-tight">{title}</h2>
            <button
              onClick={onClose}
              aria-label="Close dialog"
              className="grid size-9 place-items-center rounded-full text-muted hover:bg-black/5 hover:text-ink"
            >
              ✕
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>,
    document.body,
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = "Confirm",
  danger,
  loading,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title}>
      <p className="text-[15px] leading-relaxed text-muted">{message}</p>
      <div className="mt-6 flex justify-end gap-3">
        <button
          onClick={onClose}
          className="rounded-[10px] border border-line px-5 py-2.5 text-sm font-semibold hover:border-ink/30"
        >
          Cancel
        </button>
        <button
          onClick={onConfirm}
          disabled={loading}
          className={cn(
            "rounded-[10px] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60",
            danger ? "bg-danger hover:brightness-95" : "bg-primary hover:bg-primary-deep",
          )}
        >
          {loading ? "Working…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
