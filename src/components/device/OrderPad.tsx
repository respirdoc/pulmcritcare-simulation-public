import { cn } from "@/lib/utils";

export type OrderAction = {
  id: string;
  label: string;
  group: string;
  hint?: string;
  emergency?: boolean;
};

export function OrderPad({
  actions,
  disabled,
  onAction,
  hide = [],
}: {
  actions: OrderAction[];
  disabled: boolean;
  onAction: (id: string) => void;
  hide?: string[];
}) {
  const hidden = new Set(hide);
  const groups = new Map<string, OrderAction[]>();
  for (const action of actions) {
    if (hidden.has(action.id)) continue;
    const list = groups.get(action.group) ?? [];
    list.push(action);
    groups.set(action.group, list);
  }

  return (
    <div className="max-h-[70vh] space-y-3 overflow-y-auto overscroll-contain rounded-2xl border border-border bg-surface p-3 shadow-sm">
      <h2 className="text-2xs font-semibold uppercase tracking-widest text-primary-700">Interventions</h2>
      {[...groups.entries()].map(([name, list]) => (
        <div key={name}>
          <h3 className="mb-1 font-mono text-2xs uppercase tracking-widest text-subtle">{name}</h3>
          <div className="grid grid-cols-2 gap-1.5">
            {list.map((action) => (
              <button
                key={action.id}
                type="button"
                disabled={disabled}
                title={action.hint}
                onClick={() => onAction(action.id)}
                className={cn(
                  "min-h-9 rounded-lg border px-2.5 py-1 text-left text-xs font-medium leading-snug disabled:opacity-40",
                  action.emergency
                    ? "border-crit/40 bg-crit/10 text-crit"
                    : "border-border bg-bg text-ink hover:border-primary-200 hover:bg-primary-25",
                )}
              >
                {action.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
