import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { demoCtx, type PacChannel, type PacKind } from "@/lib/rhc/waves";
import { LiveRhCWaves } from "./LiveWaves";

const LABEL: Record<PacChannel, string> = {
  ra: "RA / CVP",
  rv: "RV",
  pa: "PA",
  pcwp: "PCWP",
};

function Strip({
  channel,
  kind,
  readout,
}: {
  channel: PacChannel;
  kind: PacKind;
  readout?: string;
}) {
  const ctx = demoCtx(kind);
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[4.6rem_minmax(0,1fr)]">
      <div className="flex items-center justify-between gap-2 px-2 py-1.5 sm:flex-col sm:items-end sm:justify-center sm:px-2">
        <div className="text-right font-mono text-2xs uppercase tracking-widest text-console-subtle">
          {LABEL[channel]}
        </div>
        {readout ? (
          <div className="font-mono text-xs tabular text-console-fg">{readout}</div>
        ) : null}
      </div>
      <div className="min-w-0 border-t border-console-border sm:border-l sm:border-t-0">
        <LiveRhCWaves
          ctx={ctx}
          channels={["ecg", channel]}
          theme="console"
          showMarks
          ariaLabel={`${LABEL[channel]} waveform`}
        />
      </div>
    </div>
  );
}

export function WaveCard({
  id,
  title,
  kind,
  channels,
  readouts,
  children,
}: {
  id: string;
  title: string;
  kind: PacKind;
  channels: PacChannel[];
  readouts?: Partial<Record<PacChannel, string>>;
  children: ReactNode;
}) {
  return (
    <figure id={id} className="scroll-mt-24 overflow-hidden rounded-xl border border-rule bg-bg">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule px-4 py-3">
        <span className="font-semibold text-ink">{title}</span>
        <span className="font-mono text-2xs uppercase tracking-wider text-subtle">
          {kind === "normal" ? "sinus · end-expiration" : kind.replaceAll("_", " ")}
        </span>
      </figcaption>
      <div className="console-grid divide-y divide-console-border">
        {channels.map((ch) => (
          <Strip key={ch} channel={ch} kind={kind} readout={readouts?.[ch]} />
        ))}
      </div>
      <div className="px-4 py-3 text-sm leading-relaxed text-ink-muted">{children}</div>
    </figure>
  );
}

export function WaveNav({ items }: { items: [string, string][] }) {
  return (
    <nav aria-label="Waveform atlas" className="mt-4 flex flex-wrap gap-x-3 gap-y-1.5 text-sm">
      {items.map(([id, label]) => (
        <a key={id} href={`#${id}`} className="text-primary-700 underline-offset-2 hover:underline">
          {label}
        </a>
      ))}
    </nav>
  );
}

export function ChannelKey() {
  return (
    <ul className="mt-4 flex flex-wrap gap-3 text-2xs">
      {(
        [
          ["ra", "RA / CVP", "bg-venous"],
          ["rv", "RV", "bg-primary"],
          ["pa", "PA", "bg-art"],
          ["pcwp", "PCWP", "bg-vital-warn"],
        ] as const
      ).map(([id, label, dot]) => (
        <li key={id} className="inline-flex items-center gap-1.5 text-ink-muted">
          <span className={cn("size-2 rounded-full", dot)} aria-hidden />
          {label}
        </li>
      ))}
    </ul>
  );
}
