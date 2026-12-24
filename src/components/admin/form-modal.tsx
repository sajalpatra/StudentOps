"use client";

// A modal form. The fields are uncontrolled: give them `name` and
// `defaultValue`, and read them from FormData in onSubmit. The form is
// unmounted on close, so it always starts fresh.

import { useState, type FormEvent, type ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { ClientApiError, errorMessage } from "@/lib/client-api";

type Errors = Record<string, string[] | undefined>;

type Props = {
  title: string;
  submitLabel?: string;
  onClose: () => void;
  /** Throw to keep the form open and show the message. */
  onSubmit: (form: FormData) => Promise<void>;
  children: (errors: Errors) => ReactNode;
};

/** A text field of the form, as a string. */
export function text(form: FormData, name: string) {
  return String(form.get(name) ?? "");
}

function Form({
  submitLabel = "Save",
  onClose,
  onSubmit,
  children,
}: Omit<Props, "title">) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Errors>({});

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setErrors({});

    try {
      await onSubmit(new FormData(event.currentTarget));
    } catch (error) {
      setMessage(errorMessage(error));
      if (error instanceof ClientApiError) setErrors(error.details ?? {});
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {message && <Alert tone="error">{message}</Alert>}
      {children(errors)}
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

export default function FormModal({ title, ...props }: Props) {
  return (
    <Modal open onClose={props.onClose} title={title}>
      <Form {...props} />
    </Modal>
  );
}
