import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { EffectNote } from "@/components/EffectNote";

export function EventLog({ log, latest = false }: { log: string[]; latest?: boolean }) {
  if (latest) return <LatestEffect lines={log} />;
  return <HistoryLog log={log} />;
}

function LatestEffect({ lines }: { lines: string[] }) {
  const text = lines.filter(Boolean).join(" ") || "The effect of your last intervention will appear here.";
  return <EffectNote text={text} />;
}

function HistoryLog({ log }: { log: string[] }) {
  const scroller = useRef<HTMLDivElement>(null);
  const prevLen = useRef(log.length);

  useEffect(() => {
    if (log.length !== prevLen.current) {
      prevLen.current = log.length;
      scroller.current?.scrollTo({ top: 0 });
    }
  }, [log.length]);

  const newest = log.length > 0 ? log[log.length - 1] : null;
  const older = log.length > 1 ? log.slice(0, -1).reverse() : [];

  return (
    <section
      className="overflow-hidden rounded-2xl border border-primary-200 bg-primary-50 text-ink shadow-sm"
      aria-live="polite"
      aria-label="Event log"
    >
      <header className="flex items-center justify-between gap-3 border-b border-primary-200 px-4 py-2">
        <h2 className="text-2xs font-semibold uppercase tracking-widest text-primary-800">
          Event log
        </h2>
        <span className="font-mono text-2xs tabular text-muted">
          {log.length === 0 ? "no events yet" : `${log.length} event${log.length === 1 ? "" : "s"}`}
        </span>
      </header>
      <div ref={scroller} className="max-h-52 overflow-y-auto px-4 py-3 sm:max-h-64">
        {newest == null ? (
          <p className="text-sm leading-relaxed text-muted">
            Interventions and physiology changes will appear here.
          </p>
        ) : (
          <ul className="space-y-2">
            <li className="rounded-lg bg-surface px-3 py-2 text-sm leading-snug text-ink">
              {newest}
            </li>
            {older.map((line, i) => (
              <li
                key={`${log.length - 2 - i}-${line.slice(0, 40)}`}
                className={cn("px-3 font-mono text-xs leading-snug text-muted")}
              >
                {line}
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
