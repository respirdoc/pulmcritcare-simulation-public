import { cn } from "@/lib/utils";
import { EffectNote } from "@/components/EffectNote";

export interface ChangeDelta {
  label: string;
  from: string;
  to: string;
  dir?: "up" | "down" | "flat";
  warn?: boolean;
}

export interface ChangeNote {
  title: string;
  body: string;
  watch: string;
  deltas: ChangeDelta[];
}

export function ChangeScreen({
  note,
  idle,
}: {
  note: ChangeNote | null;
  idle: string;
}) {
  const summary = note
    ? [note.title, note.body].filter(Boolean).join(" ")
    : idle;

  return (
    <EffectNote
      text={summary}
      detail={
        note ? (
          <div className="space-y-2">
            <p className="font-medium">{note.title}</p>
            <p>{note.body}</p>
            {note.deltas.length > 0 ? (
              <ul className="grid grid-cols-2 gap-1.5">
                {note.deltas.map((delta) => (
                  <li key={delta.label} className="rounded-lg bg-surface px-2 py-1.5">
                    <div className="font-mono text-2xs uppercase tracking-wider text-muted">
                      {delta.label}
                    </div>
                    <div className={cn("font-mono text-xs tabular", delta.warn ? "text-crit" : "text-ink")}>
                      {delta.from}
                      <span className="text-muted"> → </span>
                      {delta.to}
                    </div>
                  </li>
                ))}
              </ul>
            ) : null}
            {note.watch ? <p className="font-mono text-2xs leading-relaxed text-muted">{note.watch}</p> : null}
          </div>
        ) : undefined
      }
    />
  );
}
