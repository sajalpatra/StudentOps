"use client";

// Asks before running an action, and shows its error inside the dialog.
// Render it only while there is something to confirm.

import { useState, type ReactNode } from "react";
import { ConfirmDialog } from "@/components/ui/modal";
import { errorMessage } from "@/lib/client-api";

export default function ConfirmAction({
  title,
  message,
  confirmLabel,
  danger = true,
  onConfirm,
  onClose,
}: {
  title: string;
  message: ReactNode;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setLoading(true);
    setError("");

    try {
      await onConfirm();
      onClose();
    } catch (err) {
      setError(errorMessage(err));
      setLoading(false);
    }
  }

  return (
    <ConfirmDialog
      open
      title={title}
      message={message}
      confirmLabel={confirmLabel}
      danger={danger}
      loading={loading}
      error={error}
      onConfirm={confirm}
      onCancel={onClose}
    />
  );
}
