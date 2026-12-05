import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { pathFor, shapeFor, type PacChannel, type PacKind } from "@/lib/rhc/waves";

const MONO = "IBM Plex Mono, ui-monospace, monospace";
const W = 640;
const H = 92;
const CYCLES = 2.2;

const STROKE: Record<PacChannel, string> = {
  ra: "#57a0be",
  rv: "#4396b5",
  pa: "#f87171",
  pcwp: "#fbbf24",
};

const LABEL: Record<PacChannel, string> = {
  ra: "RA / CVP",
  rv: "RV",
  pa: "PA",
  pcwp: "PCWP",
};

type Mark = { text: string; phase: number; align: "peak" | "trough" };

function marksFor(channel: PacChannel, kind: PacKind): Mark[] {
  if (channel === "rv") {
    return [
      { text: "sys", phase: 0.34, align: "peak" },
      { text: "EDP", phase: 0.06, align: "trough" },
    ];
  }
  if (channel === "pa" || kind === "stillPa") {
    return [
      { text: "sys", phase: 0.36, align: "peak" },
      { text: "notch", phase: 0.5, align: "peak" },
      { text: "dias", phase: 0.88, align: "trough" },
    ];
  }
  if (kind === "overwedge") return [];
  if (kind === "afib") {
    return [
      { text: "v", phase: 0.62, align: "peak" },
      { text: "y", phase: 0.8, align: "trough" },
    ];
  }
  if (kind === "largeV") {
    return [
      { text: "a", phase: 0.2, align: "peak" },
      { text: "v", phase: 0.66, align: "peak" },
      { text: "y", phase: 0.84, align: "trough" },
    ];
  }
  if (kind === "tamponade") {
    return [
      { text: "a", phase: 0.2, align: "peak" },
      { text: "x", phase: 0.42, align: "trough" },
      { text: "v", phase: 0.66, align: "peak" },
      { text: "y∅", phase: 0.82, align: "trough" },
    ];
  }
  if (kind === "constrict") {
    return [
      { text: "a", phase: 0.2, align: "peak" },
      { text: "v", phase: 0.64, align: "peak" },
      { text: "y", phase: 0.82, align: "trough" },
    ];
  }
  const aPhase = channel === "pcwp" ? 0.2 : 0.16;
  const vPhase = channel === "pcwp" ? 0.66 : 0.62;
  return [
    { text: "a", phase: aPhase, align: "peak" },
    { text: "x", phase: 0.42, align: "trough" },
    { text: "v", phase: vPhase, align: "peak" },
    { text: "y", phase: 0.8, align: "trough" },
  ];
}

function Strip({
  channel,
  kind,
  readout,
}: {
  channel: PacChannel;
  kind: PacKind;
  readout?: string;
}) {
  const d = pathFor(channel, kind, CYCLES, W, H);
  const marks = marksFor(channel, kind);
  const fn = shapeFor(channel);
  const color = STROKE[channel];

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
      <div className="monitor-sweep-host min-w-0 border-t border-console-border sm:border-l sm:border-t-0">
        <svg viewBox={`0 0 ${W} ${H}`} className="block h-24 w-full" role="img" aria-label={`${LABEL[channel]} waveform`}>
          <path d={`M0 ${H / 2} H${W}`} className="stroke-console-border" strokeWidth="0.7" />
          <path
            d={d}
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {marks.map((m) => {
            const x = Math.round((m.phase / CYCLES) * W);
            const yNorm = fn(m.phase, kind);
            const y = H - yNorm * (H - 8) - 4;
            const ty = Math.round(m.align === "peak" ? Math.max(12, y - 10) : Math.min(H - 6, y + 14));
            return (
              <text
                key={`${m.text}-${m.phase}`}
                x={x}
                y={ty}
                fill="#8b97a8"
                fontSize="11"
                fontFamily={MONO}
                textAnchor="middle"
              >
                {m.text}
              </text>
            );
          })}
        </svg>
        <span className="monitor-sweep" aria-hidden />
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
