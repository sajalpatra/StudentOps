"use client";

// Built on the native <dialog>: the browser traps focus inside it and makes
// the rest of the page inert.

import * as m from "motion/react-m";
import {
  useEffect,
  useId,
  useRef,
  type MouseEvent,
  type ReactNode,
  type SyntheticEvent,
} from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

/** Opens the dialog while `open` is true. Spread the result onto <dialog>. */
export function useDialog(open: boolean, onClose: () => void) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;

    const opener = document.activeElement;

    dialog.showModal();
    (
      dialog.querySelector<HTMLElement>("[data-autofocus]") ??
      dialog.querySelector<HTMLElement>("input, select, textarea")
    )?.focus();

    return () => {
      dialog.close();
      // No scrolling: the action may have moved the page on purpose.
      if (opener instanceof HTMLElement) opener.focus({ preventScroll: true });
    };
  }, [open]);

  return {
    ref,
    // Escape key: let React state close it.
    onCancel(event: SyntheticEvent) {
      if (event.target !== event.currentTarget) return;
      event.preventDefault();
      onClose();
    },
    // The browser can close a dialog by itself on a repeated Escape.
    onClose(event: SyntheticEvent) {
      if (event.target !== event.currentTarget) return;
      if (ref.current && !ref.current.open) onClose();
    },
    // Close on a backdrop click, but not when a text selection ends there.
    onPointerDown(event: MouseEvent) {
      pressedBackdrop.current = event.target === event.currentTarget;
    },
    onClick(event: MouseEvent) {
      if (pressedBackdrop.current && event.target === event.currentTarget) {
        onClose();
      }
    },
  };
}

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
};

export function Modal({ open, onClose, title, children }: ModalProps) {
  const dialogProps = useDialog(open, onClose);
  const titleId = useId();

  if (!open) return null;

  return (
    <m.dialog
      {...dialogProps}
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      aria-labelledby={titleId}
      className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100%-2rem))] rounded-2xl bg-white p-0 text-slate-800 shadow-xl backdrop:bg-slate-950/60"
    >
      <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-3">
          <h2 id={titleId} className="text-lg font-semibold text-slate-900">
            {title}
          </h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            aria-label="Close dialog"
          >
            ×
          </Button>
        </div>
        {children}
      </div>
    </m.dialog>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  danger = true,
  loading = false,
  error,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  /** While true the dialog cannot be dismissed. */
  loading?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  function cancel() {
    if (!loading) onCancel();
  }

  return (
    <Modal open={open} onClose={cancel} title={title}>
      <div className="text-sm text-slate-600">{message}</div>
      {error && (
        <div className="mt-4">
          <Alert tone="error">{error}</Alert>
        </div>
      )}
      <div className="mt-6 flex justify-end gap-2">
        {/* Focus starts on the safe choice. */}
        <Button
          variant="secondary"
          onClick={cancel}
          disabled={loading}
          data-autofocus
        >
          Cancel
        </Button>
        <Button
          variant={danger ? "danger" : "primary"}
          onClick={onConfirm}
          loading={loading}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
