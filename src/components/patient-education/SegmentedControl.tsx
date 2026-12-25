import { cn } from "@/lib/utils";

export type SegmentedOption<T extends string> = {
  value: T;
  label: string;
  attrs?: Record<`data-${string}`, string>;
};

const COLUMN_CLASS = {
  2: "grid-cols-2",
  4: "grid-cols-2 lg:grid-cols-4",
} as const;

export function SegmentedControl<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  columns = 2,
  className,
}: {
  value: T | null;
  onChange: (next: T) => void;
  options: readonly SegmentedOption<T>[];
  ariaLabel: string;
  columns?: 2 | 4;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "grid items-stretch gap-1 rounded-2xl border border-border bg-wash p-1",
        COLUMN_CLASS[columns],
        className,
      )}
      role="group"
      aria-label={ariaLabel}
    >
      {options.map((option) => {
        const selected = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            className={cn(
              "inline-flex min-h-11 items-center justify-center rounded-xl px-2 py-2 text-center text-sm font-semibold leading-tight transition-colors",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
              selected ? "bg-primary text-primary-fg" : "bg-transparent text-ink hover:bg-white",
            )}
            aria-pressed={selected}
            data-active={selected ? "true" : "false"}
            {...option.attrs}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
