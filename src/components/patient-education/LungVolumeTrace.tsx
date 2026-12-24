import { FRC_L, TLC_L, type AirwayMode, type BreathSnapshot, type VolumeSample } from "@/lib/patient-education";

const FONT = "Epilogue, sans-serif";
const MONO = "IBM Plex Mono, monospace";

const WIDTH = 640;
const HEIGHT = 360;
const PAD = { l: 54, r: 18, t: 28, b: 36 };
const WINDOW_S = 12;

function xForTime(t: number, now: number) {
  const plotW = WIDTH - PAD.l - PAD.r;
  return PAD.l + ((t - (now - WINDOW_S)) / WINDOW_S) * plotW;
}

function yForVolume(volumeL: number) {
  const plotH = HEIGHT - PAD.t - PAD.b;
  const frac = Math.min(1, Math.max(0, volumeL / TLC_L));
  return PAD.t + (1 - frac) * plotH;
}

export function LungVolumeTrace({
  history,
  snapshot,
  airway = "narrowed",
}: {
  history: VolumeSample[];
  snapshot: BreathSnapshot;
  airway?: AirwayMode;
}) {
  const leftoverLabel = airway === "healthy" && snapshot.eelvL <= FRC_L + 0.12 ? "Resting air" : "Trapped air";
  const baselineLabel = leftoverLabel === "Resting air" ? "Resting baseline" : "Trapped-air baseline";
  const showNormalBaseline = Math.abs(snapshot.eelvL - FRC_L) > 0.12;
  const now = snapshot.timeS;
  const visible = history.filter((sample) => sample.t >= now - WINDOW_S - 0.05);
  const points = visible
    .map((sample) => `${xForTime(sample.t, now).toFixed(1)},${yForVolume(sample.volumeL).toFixed(1)}`)
    .join(" ");
  const eelvPoints = visible
    .map((sample) => `${xForTime(sample.t, now).toFixed(1)},${yForVolume(sample.eelvL).toFixed(1)}`)
    .join(" ");

  const tlcY = yForVolume(TLC_L);
  const frcY = yForVolume(FRC_L);
  const eelvY = yForVolume(snapshot.eelvL);
  const volY = yForVolume(snapshot.volumeL);
  const floorY = yForVolume(0);
  const lastX = visible.length ? xForTime(visible[visible.length - 1]!.t, now) : WIDTH - PAD.r;

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="border-b border-border px-4 py-3">
        <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
          Live lung-volume trace
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          Each breath is a wave. The space under the full-lung ceiling is the room to breathe.
        </p>
      </div>
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label="Rolling volume-time tracing of lung volume between the floor and the full lung ceiling"
        className="h-auto w-full flex-1"
        data-volume-trace="true"
        data-eelv={snapshot.eelvL.toFixed(2)}
      >
        <title>Breath-by-breath lung volume trace</title>
        <rect x="0" y="0" width={WIDTH} height={HEIGHT} fill="#f8fafb" />

        <rect
          x={PAD.l}
          y={tlcY}
          width={WIDTH - PAD.l - PAD.r}
          height={Math.max(0, eelvY - tlcY)}
          fill="#eef6f9"
        />
        <rect
          x={PAD.l}
          y={eelvY}
          width={WIDTH - PAD.l - PAD.r}
          height={Math.max(0, floorY - eelvY)}
          fill="#f8efe3"
        />

        {[0, 1.5, 3, 4.5, 6].map((mark) => (
          <g key={mark}>
            <line
              x1={PAD.l}
              x2={WIDTH - PAD.r}
              y1={yForVolume(mark)}
              y2={yForVolume(mark)}
              stroke="#e5e7eb"
              strokeWidth="1"
            />
            <text
              x={PAD.l - 8}
              y={yForVolume(mark) + 3}
              textAnchor="end"
              fill="#6b7280"
              fontFamily={MONO}
              fontSize="10"
            >
              {mark.toFixed(1)}
            </text>
          </g>
        ))}

        <line x1={PAD.l} x2={WIDTH - PAD.r} y1={tlcY} y2={tlcY} stroke="#357a94" strokeDasharray="6 4" strokeWidth="1.6" />
        <text x={PAD.l + 6} y={tlcY - 8} fill="#357a94" fontFamily={FONT} fontSize="11" fontWeight="700">
          Full lung ceiling
        </text>
        {eelvY - tlcY > 42 ? (
          <text
            x={PAD.l + 6}
            y={(tlcY + eelvY) / 2 + 4}
            fill="#357a94"
            fontFamily={FONT}
            fontSize="11"
            fontWeight="700"
          >
            Room to breathe
          </text>
        ) : null}
        <text x={WIDTH - PAD.r - 4} y={tlcY - 8} textAnchor="end" fill="#6b7280" fontFamily={MONO} fontSize="10">
          TLC
        </text>

        <line x1={PAD.l} x2={WIDTH - PAD.r} y1={frcY} y2={frcY} stroke="#8aa4b0" strokeDasharray="3 4" strokeWidth="1.3" />
        {showNormalBaseline ? (
          <text
            x={WIDTH - PAD.r - 4}
            y={snapshot.eelvL < FRC_L ? frcY - 6 : frcY + 14}
            textAnchor="end"
            fill="#5b7380"
            fontFamily={FONT}
            fontSize="11"
            fontWeight="700"
          >
            Normal baseline
          </text>
        ) : null}
        <line x1={PAD.l} x2={WIDTH - PAD.r} y1={eelvY} y2={eelvY} stroke="#b45309" strokeDasharray="5 4" strokeWidth="1.5" />
        <text
          x={PAD.l + 6}
          y={
            snapshot.eelvL < FRC_L - 0.12
              ? eelvY + 16
              : eelvY > floorY - 28
                ? eelvY - 8
                : eelvY + 16
          }
          fill="#b45309"
          fontFamily={FONT}
          fontSize="11"
          fontWeight="700"
        >
          {baselineLabel}
        </text>
        <text
          x={WIDTH - PAD.r - 4}
          y={
            snapshot.eelvL < FRC_L - 0.12
              ? eelvY + 16
              : eelvY > floorY - 28
                ? eelvY - 8
                : eelvY + 16
          }
          textAnchor="end"
          fill="#6b7280"
          fontFamily={MONO}
          fontSize="10"
        >
          EELV
        </text>

        {eelvPoints ? (
          <polyline points={eelvPoints} fill="none" stroke="#b45309" strokeWidth="1.4" opacity="0.7" />
        ) : null}
        {points ? <polyline points={points} fill="none" stroke="#4396b5" strokeWidth="2.4" strokeLinejoin="round" /> : null}

        <circle cx={lastX} cy={volY} r="4.5" fill="#4396b5" stroke="#ffffff" strokeWidth="1.5" />

        <text x={WIDTH / 2} y={HEIGHT - 12} textAnchor="middle" fill="#6b7280" fontFamily={FONT} fontSize="11">
          Time · liters of air in the lungs
        </text>
        <text x={16} y={HEIGHT / 2} fill="#6b7280" fontFamily={FONT} fontSize="11" transform={`rotate(-90 16 ${HEIGHT / 2})`}>
          Lung volume
        </text>
      </svg>
      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-border px-3 py-3 text-xs sm:px-4">
        <TraceStat label={leftoverLabel} hint="EELV" value={`${snapshot.eelvL.toFixed(1)} L`} />
        <TraceStat label="Fresh breath" hint="VT" value={`${snapshot.vtL.toFixed(1)} L`} />
        <TraceStat label="Room to breathe" hint="IC" value={`${snapshot.icL.toFixed(1)} L`} />
      </div>
    </div>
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
