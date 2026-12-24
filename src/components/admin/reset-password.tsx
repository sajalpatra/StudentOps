"use client";

import FormModal, { text } from "@/components/admin/form-modal";
import { Input } from "@/components/ui/field";
import { apiFetch } from "@/lib/client-api";

export default function ResetPassword({
  name,
  url,
  onDone,
  onClose,
}: {
  name: string;
  /** The password API of this student or teacher. */
  url: string;
  onDone: (message: string) => void;
  onClose: () => void;
}) {
  async function reset(form: FormData) {
    const password = text(form, "password");

    if (password !== text(form, "confirm")) {
      throw new Error("The passwords do not match.");
    }

    await apiFetch(url, { method: "PUT", body: { password } });
    onDone(
      `The password of ${name} was reset. Share it with them privately and ask them to change it.`,
    );
  }

  return (
    <FormModal
      title={`Reset password: ${name}`}
      submitLabel="Reset password"
      onClose={onClose}
      onSubmit={reset}
    >
      {(errors) => (
        <>
          <p className="text-sm text-slate-600">
            They will be signed out everywhere.
          </p>
          <Input
            label="Temporary password"
            name="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            hint="At least 8 characters."
            error={errors.password?.[0]}
          />
          <Input
            label="Confirm temporary password"
            name="confirm"
            type="password"
            autoComplete="new-password"
            required
          />
        </>
      )}
    </FormModal>
  );
}
