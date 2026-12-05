import {
  demoCtx,
  fvLoopPath,
  pvLoopPath,
  rangeFor,
  sampleBreaths,
  toPath,
  waveCaption,
  type WaveKind,
} from "@/lib/vent";

const PAW = "#f87171";
const FLOW = "#4ade80";
const VOL = "#57a0be";

export function WaveCard({
  id,
  title,
  kind,
  loops,
}: {
  id?: string;
  title: string;
  kind: WaveKind;
  loops?: boolean;
}) {
  const ctx = demoCtx(kind);
  const samples = sampleBreaths(ctx, 2.2, 200);
  const pawR = rangeFor(samples, "paw");
  const flowR = rangeFor(samples, "flow");
  const volR = rangeFor(samples, "vol");

  return (
    <figure id={id} className="mt-5 overflow-hidden rounded-2xl border border-console-border bg-console">
      <figcaption className="border-b border-console-border px-4 py-2.5">
        <p className="font-mono text-2xs uppercase tracking-widest text-console-subtle">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-console-muted">{waveCaption(kind)}</p>
      </figcaption>
      {loops ? (
        <div className="grid gap-2 p-3 sm:grid-cols-2">
          <svg viewBox="0 0 280 140" className="h-32 w-full" aria-hidden>
            <path d="M10 130 H270 M10 10 V130" stroke="#2a3340" strokeWidth="0.8" />
            <path
              d={pvLoopPath(ctx, 280, 140)}
              fill="none"
              stroke={PAW}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <text x="16" y="18" fill="#8b97a8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
              P–V
            </text>
          </svg>
          <svg viewBox="0 0 280 140" className="h-32 w-full" aria-hidden>
            <path d="M10 70 H270 M10 10 V130" stroke="#2a3340" strokeWidth="0.8" />
            <path
              d={fvLoopPath(ctx, 280, 140)}
              fill="none"
              stroke={FLOW}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
            <text x="16" y="18" fill="#8b97a8" fontSize="10" fontFamily="IBM Plex Mono, monospace">
              F–V
            </text>
          </svg>
        </div>
      ) : (
        <div className="space-y-0 px-2 py-2">
          <Mini label="Paw" color={PAW} path={toPath(samples, "paw", 640, 56, pawR.min, pawR.max)} />
          <Mini
            label="Flow"
            color={FLOW}
            path={toPath(samples, "flow", 640, 56, flowR.min, flowR.max)}
            mid
          />
          <Mini label="Vol" color={VOL} path={toPath(samples, "vol", 640, 56, volR.min, volR.max)} />
        </div>
      )}
    </figure>
  );
}

function Mini({
  label,
  color,
  path,
  mid,
}: {
  label: string;
  color: string;
  path: string;
  mid?: boolean;
}) {
  return (
    <div className="grid grid-cols-[2.6rem_1fr] items-center">
      <div className="text-right font-mono text-2xs uppercase tracking-widest text-console-subtle">
        {label}
      </div>
      <div className="monitor-sweep-host h-12 w-full">
        <svg viewBox="0 0 640 56" className="h-12 w-full" aria-hidden>
          <path
            d={mid ? "M0 28 H640" : "M0 50 H640"}
            stroke="#2a3340"
            strokeWidth="0.7"
          />
          <path d={path} fill="none" stroke={color} strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" />
        </svg>
        <span className="monitor-sweep" aria-hidden />
      </div>
    </div>
  );
}
