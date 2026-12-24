import { Button } from "@/components/ui/button";

/** A row of filter buttons, each with its number of items. */
export default function FilterTabs<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  /** Read by screen readers only. */
  label: string;
  options: { value: T; label: string; count: number }[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Button
          key={option.value}
          size="sm"
          variant={option.value === value ? "primary" : "secondary"}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label} ({option.count})
        </Button>
      ))}
    </div>
  );
}
