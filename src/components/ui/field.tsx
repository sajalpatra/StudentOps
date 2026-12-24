// Form fields with a label, hint and error already wired up for screen readers.

import { useId, type ComponentProps, type ReactNode } from "react";

type FieldProps = {
  label: string;
  error?: string;
  hint?: string;
};

const CONTROL_CLASSES =
  "w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:ring-4 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-500";

function controlClasses(error: string | undefined, className: string) {
  const state = error
    ? "border-rose-400 focus:border-rose-500 focus:ring-rose-100"
    : "border-slate-200 focus:border-indigo-500 focus:ring-indigo-100";

  return `${CONTROL_CLASSES} ${state} ${className}`;
}

// Gives each control its id and ARIA attributes, then draws the text around it.
function useField(id: string | undefined, error?: string, hint?: string) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const messageId = `${fieldId}-message`;

  return {
    id: fieldId,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": error || hint ? messageId : undefined,
  };
}

function FieldWrapper({
  id,
  label,
  error,
  hint,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div>
      <label
        htmlFor={id}
        className="mb-1.5 block text-sm font-semibold text-slate-700"
      >
        {label}
      </label>
      {children}
      {(error || hint) && (
        <p
          id={`${id}-message`}
          className={`mt-1.5 text-xs ${error ? "text-rose-600" : "text-slate-500"}`}
        >
          {error || hint}
        </p>
      )}
    </div>
  );
}

export function Input({
  label,
  error,
  hint,
  id,
  className = "",
  ...props
}: ComponentProps<"input"> & FieldProps) {
  const field = useField(id, error, hint);

  return (
    <FieldWrapper id={field.id} label={label} error={error} hint={hint}>
      <input {...props} {...field} className={controlClasses(error, className)} />
    </FieldWrapper>
  );
}

export function Select({
  label,
  error,
  hint,
  id,
  className = "",
  children,
  ...props
}: ComponentProps<"select"> & FieldProps) {
  const field = useField(id, error, hint);

  return (
    <FieldWrapper id={field.id} label={label} error={error} hint={hint}>
      <select {...props} {...field} className={controlClasses(error, className)}>
        {children}
      </select>
    </FieldWrapper>
  );
}

export function Textarea({
  label,
  error,
  hint,
  id,
  className = "",
  rows = 4,
  ...props
}: ComponentProps<"textarea"> & FieldProps) {
  const field = useField(id, error, hint);

  return (
    <FieldWrapper id={field.id} label={label} error={error} hint={hint}>
      <textarea
        {...props}
        {...field}
        rows={rows}
        className={controlClasses(error, className)}
      />
    </FieldWrapper>
  );
}

export function Checkbox({
  label,
  className = "",
  ...props
}: Omit<ComponentProps<"input">, "type"> & { label: ReactNode }) {
  return (
    <label
      className={`flex items-center gap-2.5 text-sm text-slate-700 ${className}`}
    >
      <input {...props} type="checkbox" className="h-4 w-4 accent-indigo-600" />
      {label}
    </label>
  );
}
