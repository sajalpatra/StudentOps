"use client";

import { useState } from "react";
import FormModal, { text } from "@/components/admin/form-modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { apiFetch } from "@/lib/client-api";

/** Join a course with the code the teacher shared. */
export default function JoinCourse({
  onJoined,
}: {
  onJoined: (courseName: string) => void;
}) {
  const [open, setOpen] = useState(false);

  async function join(form: FormData) {
    const { subject } = await apiFetch<{ subject: { name: string } }>(
      "/api/student/subjects/join",
      { method: "POST", body: { code: text(form, "code") } },
    );
    setOpen(false);
    onJoined(subject.name);
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>Join a course</Button>
      {open && (
        <FormModal
          title="Join a course"
          submitLabel="Join"
          onClose={() => setOpen(false)}
          onSubmit={join}
        >
          {(errors) => (
            <Input
              label="Course code"
              name="code"
              required
              maxLength={40}
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              hint="Ask your teacher for it. Your teacher will see your name, roll number and email."
              error={errors.code?.[0]}
            />
          )}
        </FormModal>
      )}
    </>
  );
}
