// "I am a..." choice on the sign-in and registration forms. The server decides
// what an account may do; this only says which kind the person means.

import { ROLE_LABELS, type Role } from "@/lib/roles";

export default function RolePicker({
  roles,
  value,
  onChange,
}: {
  roles: Role[];
  value: Role;
  onChange: (role: Role) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-semibold text-slate-700">
        I am a
      </legend>
      <div
        className={`grid gap-2 ${roles.length === 3 ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-4"}`}
      >
        {roles.map((role) => (
          <label
            key={role}
            className={`cursor-pointer rounded-xl border px-3 py-2.5 text-center text-sm font-semibold transition has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand-100 ${
              value === role
                ? "border-brand-600 bg-brand-50 text-brand-700"
                : "border-slate-200 text-slate-600 hover:border-slate-300"
            }`}
          >
            <input
              type="radio"
              name="role"
              value={role}
              checked={value === role}
              onChange={() => onChange(role)}
              className="sr-only"
            />
            {ROLE_LABELS[role]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
