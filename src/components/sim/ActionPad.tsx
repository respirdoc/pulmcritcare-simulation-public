import { actions, type ActionDef, type SimCase } from "@/lib/sim";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function ActionPad({
  mode,
  config,
  hybrid,
  disabled,
  onAction,
}: {
  mode: SimCase["mode"];
  config?: SimCase["config"];
  hybrid?: boolean;
  disabled: boolean;
  onAction: (id: string) => void;
}) {
  const isHybrid = !!(hybrid || config === "vav" || config === "vva");
  const visible = actions.filter((a) => {
    if (a.id === "vav_config") return mode === "VA" && !isHybrid;
    if (a.id === "vva_config") return mode === "VV" && !isHybrid && config !== "avalon";
    if (a.id === "gate_tighten" || a.id === "gate_ease") return isHybrid;
    if (a.id === "lv_unload" || a.id === "distal_perfusion") return mode === "VA" || isHybrid;
    return true;
  });
  const groups = groupOf(visible);

  return (
    <div className="space-y-4">
      {groups.map(([name, list]) => (
        <div key={name}>
          <h3 className="mb-2 font-mono text-2xs uppercase tracking-widest text-subtle">
            {name}
          </h3>
          <div className="grid grid-cols-2 gap-1.5">
            {list.map((a) => (
              <Button
                key={a.id}
                type="button"
                size="sm"
                variant={a.emergency ? "danger" : "secondary"}
                disabled={disabled}
                title={a.hint}
                className={cn("h-11 justify-start rounded-xl px-3 text-left font-medium")}
                onClick={() => onAction(a.id)}
              >
                {a.label}
              </Button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function groupOf(list: ActionDef[]) {
  const map = new Map<string, ActionDef[]>();
  for (const a of list) {
    const arr = map.get(a.group) ?? [];
    arr.push(a);
    map.set(a.group, arr);
  }
  return [...map.entries()];
}
