import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EffectNote({
  text,
  detail,
}: {
  text: string;
  detail?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const long = text.length > 120;

  useEffect(() => {
    setOpen(false);
  }, [text]);

  return (
    <section
      className={cn(
        "overflow-hidden rounded-2xl border border-primary-200 bg-primary-50 text-ink shadow-sm",
        open ? "max-h-80" : "h-28",
      )}
      aria-live="polite"
      aria-label="Event log"
    >
      <header className="flex h-8 items-center justify-between gap-3 border-b border-primary-200 px-4">
        <h2 className="text-2xs font-semibold uppercase tracking-widest text-primary-800">
          Event log
        </h2>
        {long ? (
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="font-mono text-2xs uppercase tracking-wide text-muted"
            aria-expanded={open}
          >
            {open ? "Hide" : "Read"}
          </button>
        ) : null}
      </header>
      {open ? (
        <div className="max-h-72 overflow-y-auto px-4 py-2 text-sm leading-snug text-ink">
          {detail ?? <p>{text}</p>}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => long && setOpen(true)}
          className="block h-20 w-full px-4 py-2 text-left"
          disabled={!long}
        >
          <p className="line-clamp-3 text-sm leading-snug text-ink">{text}</p>
        </button>
      )}
    </section>
  );
}
