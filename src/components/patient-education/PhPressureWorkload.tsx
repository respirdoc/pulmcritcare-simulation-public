import {
  ESC_ERS_2022,
  workloadLabel,
  type CirculationSnapshot,
} from "@/lib/patient-education";

const FONT = "Epilogue, sans-serif";
const MONO = "IBM Plex Mono, monospace";

const WIDTH = 640;
const HEIGHT = 520;
const PAD = { l: 54, r: 22, t: 36, b: 48 };
const MAX_MMHG = 70;

function xForShare(share: number) {
  const plotW = WIDTH - PAD.l - PAD.r;
  return PAD.l + share * plotW;
}

function yForPressure(mmHg: number) {
  const plotH = HEIGHT - PAD.t - PAD.b;
  const frac = Math.min(1, Math.max(0, mmHg / MAX_MMHG));
  return PAD.t + (1 - frac) * plotH;
}

export function PhPressureWorkload({ snapshot }: { snapshot: CirculationSnapshot }) {
  const profile = snapshot.profile;
  const points = profile
    .map((point) => `${xForShare(point.x).toFixed(1)},${yForPressure(point.pressure).toFixed(1)}`)
    .join(" ");
  const area = [
    `${xForShare(0).toFixed(1)},${yForPressure(0).toFixed(1)}`,
    ...profile.map((point) => `${xForShare(point.x).toFixed(1)},${yForPressure(point.pressure).toFixed(1)}`),
    `${xForShare(1).toFixed(1)},${yForPressure(0).toFixed(1)}`,
  ].join(" ");
  const limitY = yForPressure(ESC_ERS_2022.mPapPhMmHg);
  const pawpY = yForPressure(snapshot.hemo.pawp);
  const floorY = yForPressure(0);
  const workload = snapshot.rvWorkload;
  const highPressure = snapshot.hemo.mPap > ESC_ERS_2022.mPapPhMmHg;
  const highExit = snapshot.hemo.pawp > ESC_ERS_2022.pawpPostMmHg;
  const backupChipY = pawpY > PAD.t + 34 ? pawpY - 28 : Math.min(floorY - 28, pawpY + 10);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="border-b border-border px-4 py-3">
        <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
          Pressure and right-heart workload
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          Pressure in the lung vessels is compared with backup from the left-heart exit.
        </p>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Pressure tracing from the right heart through the lung vessels to the left-heart exit, with a usual upper-limit line"
        className="h-auto w-full flex-1"
        data-pressure-trace="true"
        data-mpap={snapshot.hemo.mPap.toFixed(1)}
        data-pawp={snapshot.hemo.pawp.toFixed(1)}
        data-workload={workload.toFixed(2)}
      >
        <title>Pressure across the lung vessels and left-heart exit</title>
        <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="#f8fafb" />

        <rect
          x={PAD.l}
          y={PAD.t}
          width={WIDTH - PAD.l - PAD.r}
          height={Math.max(0, limitY - PAD.t)}
          fill="#f8efe3"
        />
        <rect
          x={PAD.l}
          y={limitY}
          width={WIDTH - PAD.l - PAD.r}
          height={Math.max(0, floorY - limitY)}
          fill="#eef6f9"
        />

        {[0, 20, 40, 60].map((mark) => (
          <g key={mark}>
            <line
              x1={PAD.l}
              x2={WIDTH - PAD.r}
              y1={yForPressure(mark)}
              y2={yForPressure(mark)}
              stroke="#e5e7eb"
              strokeWidth="1"
            />
            <text
              x={PAD.l - 8}
              y={yForPressure(mark) + 3}
              textAnchor="end"
              fill="#6b7280"
              fontFamily={MONO}
              fontSize="10"
            >
              {mark}
            </text>
          </g>
        ))}

        <line
          x1={PAD.l}
          x2={WIDTH - PAD.r}
          y1={limitY}
          y2={limitY}
          stroke="#357a94"
          strokeDasharray="6 4"
          strokeWidth="1.6"
        />
        <LabelChip
          x={PAD.l + 8}
          y={PAD.t + 8}
          text="Usual upper limit · 20 mmHg"
          fill="#357a94"
        />

        <polygon points={area} fill={highPressure ? "#f3e0c4" : "#dceef4"} opacity="0.85" />
        <polyline
          points={points}
          fill="none"
          stroke={highPressure ? "#b45309" : "#4396b5"}
          strokeWidth="2.6"
          strokeLinejoin="round"
        />

        <line
          x1={PAD.l}
          x2={WIDTH - PAD.r}
          y1={pawpY}
          y2={pawpY}
          stroke={highExit ? "#b45309" : "#8fc5d8"}
          strokeDasharray="5 4"
          strokeWidth="1.5"
        />
        <LabelChip
          x={WIDTH - PAD.r - 8}
          y={backupChipY}
          text="Backup from left heart"
          fill={highExit ? "#b45309" : "#357a94"}
          anchor="end"
        />

        {profile.map((point) => (
          <circle
            key={point.label}
            cx={xForShare(point.x)}
            cy={yForPressure(point.pressure)}
            r="4.5"
            fill={highPressure ? "#b45309" : "#4396b5"}
            stroke="#ffffff"
            strokeWidth="1.5"
          />
        ))}

        <text x={xForShare(0)} y={HEIGHT - 18} textAnchor="start" fill="#6b7280" fontFamily={FONT} fontSize="12">
          Right heart
        </text>
        <text x={xForShare(0.45)} y={HEIGHT - 18} textAnchor="middle" fill="#6b7280" fontFamily={FONT} fontSize="12">
          Lung vessels
        </text>
        <text x={xForShare(1)} y={HEIGHT - 18} textAnchor="end" fill="#6b7280" fontFamily={FONT} fontSize="12">
          Left-heart exit
        </text>
        <text x={16} y={HEIGHT / 2} fill="#6b7280" fontFamily={FONT} fontSize="12" transform={`rotate(-90 16 ${HEIGHT / 2})`}>
          Pressure
        </text>
      </svg>
      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-border px-3 py-3 text-xs sm:px-4">
        <TraceStat
          label="Lung vessels"
          hint="Pressure"
          value={`${Math.round(snapshot.hemo.mPap)} mmHg`}
        />
        <TraceStat
          label="Left heart"
          hint="Backup"
          value={`${Math.round(snapshot.hemo.pawp)} mmHg`}
        />
        <TraceStat label="Right heart" hint="Workload" value={workloadLabel(workload)} />
      </div>
    </div>
  );
}

function LabelChip({
  x,
  y,
  text,
  fill,
  anchor = "start",
}: {
  x: number;
  y: number;
  text: string;
  fill: string;
  anchor?: "start" | "end";
}) {
  const width = text.length * 6.4 + 16;
  const left = anchor === "end" ? x - width : x;
  return (
    <g>
      <rect x={left} y={y} width={width} height="20" rx="10" fill="#ffffff" stroke="#e5e7eb" />
      <text
        x={anchor === "end" ? x - 8 : x + 8}
        y={y + 14}
        textAnchor={anchor}
        fill={fill}
        fontFamily={FONT}
        fontSize="11"
        fontWeight="700"
      >
        {text}
      </text>
    </g>
  );
}

function TraceStat({ label, hint, value }: { label: string; hint: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl bg-wash px-2 py-2 sm:px-3">
      <p className="font-semibold leading-tight text-ink">{label}</p>
      <p className="font-mono text-sm text-ink">{value}</p>
      <p className="text-2xs uppercase tracking-wider text-subtle">{hint}</p>
    </div>
  );
}
