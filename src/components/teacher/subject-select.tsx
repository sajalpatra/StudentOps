import type { SubjectOption } from "@/components/teacher/types";
import { Select } from "@/components/ui/field";

export default function SubjectSelect({
  subjects,
  value,
  onChange,
  allLabel,
}: {
  subjects: SubjectOption[];
  value: string;
  onChange: (subjectId: string) => void;
  /** Adds a first option with an empty value. */
  allLabel?: string;
}) {
  return (
    <Select
      label="Subject"
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {allLabel && <option value="">{allLabel}</option>}
      {subjects.map((subject) => (
        <option key={subject.id} value={subject.id}>
          {subject.code} - {subject.name}
        </option>
      ))}
    </Select>
  );
}
