import { useId } from "react";
import { TLC_L, type AirwayMode, type BreathSnapshot, type InhalerSupport } from "@/lib/patient-education";

const FONT = "Epilogue, sans-serif";
const MONO = "IBM Plex Mono, monospace";

const LEFT_LUNG =
  "M196 74 C150 68, 108 98, 96 150 C84 206, 78 268, 92 322 C104 364, 138 392, 176 386 C198 382, 214 360, 216 328 C218 286, 214 236, 206 196 C214 168, 214 132, 206 108 C204 90, 202 80, 196 74 Z";
const RIGHT_LUNG =
  "M224 74 C270 68, 312 98, 324 150 C336 206, 342 268, 328 322 C316 364, 282 392, 244 386 C222 382, 206 360, 204 328 C202 286, 206 236, 214 196 C206 168, 206 132, 214 108 C216 90, 218 80, 224 74 Z";

const LUNG_TOP = 96;
const LUNG_BOTTOM = 372;

function yForVolume(volumeL: number) {
  const frac = Math.min(1, Math.max(0, volumeL / TLC_L));
  return LUNG_BOTTOM - frac * (LUNG_BOTTOM - LUNG_TOP);
}

export function HyperinflationLungDiagram({
  snapshot,
  airway,
  inhaler = "none",
}: {
  snapshot: BreathSnapshot;
  airway: AirwayMode;
  inhaler?: InhalerSupport;
}) {
  const clipId = useId();
  const trappedTop = yForVolume(snapshot.eelvL);
  const breathTop = yForVolume(snapshot.volumeL);
  const ceiling = yForVolume(TLC_L);
  const floor = yForVolume(0);
  const flat = snapshot.diaphragmFlatness;
  const inhaleDrop =
    snapshot.phase === "inspire" ? 6 * snapshot.phaseProgress : 6 * (1 - snapshot.phaseProgress);
  const diaphragmAttachY = 418 + flat * 16 + inhaleDrop;
  const domeHeight = 22 * (1 - flat);
  const diaphragmPeakY = diaphragmAttachY - domeHeight;
  const open = snapshot.airwayOpen;
  const pinch = airway === "narrowed" && snapshot.phase === "expire" && inhaler === "none";
  const roomH = breathTop - ceiling;
  const breathH = trappedTop - breathTop;
  const trappedH = floor - trappedTop;
  const roomLabelY = Math.min(breathTop - 6, ceiling + 16);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="border-b border-border px-4 py-3">
        <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
          Lungs, small airways, and diaphragm
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          Watch the leftover air, the fresh breath, and the room still left at the top.
        </p>
      </div>
      <svg
        viewBox="0 0 420 572"
        role="img"
        aria-label="Animated lungs showing trapped air, a fresh breath, remaining room to inhale, small-airway caliber, and diaphragm shape"
        className="mx-auto h-auto w-full flex-1"
        data-lung-diagram="true"
        data-eelv={snapshot.eelvL.toFixed(2)}
        data-ic={snapshot.icL.toFixed(2)}
        data-flatness={flat.toFixed(2)}
        data-inhaler={inhaler}
        data-airway-open={open.toFixed(2)}
        data-dome-peak={diaphragmPeakY.toFixed(1)}
        data-dome-attach={diaphragmAttachY.toFixed(1)}
      >
        <title>Lungs filling and emptying with trapped air, tidal breath, and breathing room</title>
        <rect x="0" y="0" width="420" height="572" fill="#f8fafb" />

        <text x="210" y="26" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="13" fontWeight="700">
          Full lung ceiling
        </text>
        <text x="210" y="42" textAnchor="middle" fill="#6b7280" fontFamily={MONO} fontSize="10">
          TLC
        </text>

        <defs>
          <clipPath id={clipId}>
            <path d={LEFT_LUNG} />
            <path d={RIGHT_LUNG} />
          </clipPath>
        </defs>

        <path d={LEFT_LUNG} fill="#eef6f9" stroke="#8fc5d8" strokeWidth="2.2" />
        <path d={RIGHT_LUNG} fill="#eef6f9" stroke="#8fc5d8" strokeWidth="2.2" />

        <g clipPath={`url(#${clipId})`}>
          <rect x="70" y={trappedTop} width="280" height={Math.max(0, trappedH)} fill="#f3e0c4" />
          <rect
            x="70"
            y={Math.min(breathTop, trappedTop)}
            width="280"
            height={Math.max(2, breathH)}
            fill="#4396b5"
            opacity="0.9"
          />
          <rect x="70" y={ceiling} width="280" height={Math.max(0, roomH)} fill="#eef6f9" />
          <line x1="86" y1={ceiling} x2="334" y2={ceiling} stroke="#357a94" strokeDasharray="5 4" strokeWidth="1.4" />
          <line
            x1="86"
            y1={trappedTop}
            x2="334"
            y2={trappedTop}
            stroke="#b45309"
            strokeDasharray="4 4"
            strokeWidth="1.3"
          />
        </g>

        <path d="M210 48 L210 86" stroke="#7eb4c8" strokeWidth="11" strokeLinecap="round" />
        <path d="M210 86 C196 104, 176 112, 164 128" fill="none" stroke="#7eb4c8" strokeWidth="7" strokeLinecap="round" />
        <path d="M210 86 C224 104, 244 112, 256 128" fill="none" stroke="#7eb4c8" strokeWidth="7" strokeLinecap="round" />
        <path d={LEFT_LUNG} fill="none" stroke="#4396b5" strokeWidth="2.6" />
        <path d={RIGHT_LUNG} fill="none" stroke="#4396b5" strokeWidth="2.6" />

        {roomH > 34 ? (
          <text x="210" y={(ceiling + breathTop) / 2 + 4} textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="12" fontWeight="700">
            Room left to breathe in
          </text>
        ) : (
          <g data-room-label="almost-none">
            <rect
              x="132"
              y={roomLabelY - 13}
              width="156"
              height="20"
              rx="10"
              fill="#ffffff"
              stroke="#b9dce8"
            />
            <text
              x="210"
              y={roomLabelY + 2}
              textAnchor="middle"
              fill="#357a94"
              fontFamily={FONT}
              fontSize="11"
              fontWeight="700"
            >
              Almost no room left
            </text>
          </g>
        )}
        {breathH > 16 ? (
          <text
            x="210"
            y={(breathTop + trappedTop) / 2 + 4}
            textAnchor="middle"
            fill="#ffffff"
            fontFamily={FONT}
            fontSize="11"
            fontWeight="700"
          >
            Fresh breath
          </text>
        ) : null}
        {trappedH > 40 ? (
          <text
            x="210"
            y={(trappedTop + floor) / 2 + 4}
            textAnchor="middle"
            fill="#b45309"
            fontFamily={FONT}
            fontSize="12"
            fontWeight="700"
          >
            Trapped air
          </text>
        ) : null}

        <path
          d={`M98 ${diaphragmAttachY} Q 210 ${diaphragmPeakY} 322 ${diaphragmAttachY}`}
          fill="none"
          stroke="#b45309"
          strokeWidth={flat > 0.55 ? 5.5 : 4}
          strokeLinecap="round"
          data-diaphragm="true"
        />
        <text
          x="210"
          y={diaphragmAttachY + 18}
          textAnchor="middle"
          fill="#4b5563"
          fontFamily={FONT}
          fontSize="12"
          fontWeight="600"
        >
          {flat > 0.55 ? "Diaphragm pushed down and flattened" : "Diaphragm relaxed and domed"}
        </text>

        <AirwayInset
          open={open}
          pinch={pinch}
          phase={snapshot.phase}
          narrowed={airway === "narrowed"}
          inhaler={inhaler}
        />
      </svg>
      <div className="mt-auto flex flex-wrap gap-3 border-t border-border px-4 py-3 text-xs text-ink-muted">
        <LegendSwatch className="bg-[#f3e0c4] ring-1 ring-warn/40" label="Trapped air" />
        <LegendSwatch className="bg-primary" label="Fresh breath" />
        <LegendSwatch className="bg-primary-25 ring-1 ring-primary-100" label="Room left to breathe in" />
      </div>
    </div>
  );
}

function AirwayInset({
  open,
  pinch,
  phase,
  narrowed,
  inhaler,
}: {
  open: number;
  pinch: boolean;
  phase: BreathSnapshot["phase"];
  narrowed: boolean;
  inhaler: InhalerSupport;
}) {
  const wallGap = 8 + open * 16;
  const top = 490;
  const caption =
    pinch
      ? "Pinches on the way out — air leaves slowly"
      : phase === "inspire"
        ? "Opens on the way in — air enters easily"
        : inhaler === "inhaler"
          ? "Opens wider — leftover air leaves faster"
          : narrowed
            ? "Stays open enough for air to leave"
            : "Stays open — air leaves before the next breath";
  return (
    <g>
      <rect x="70" y="468" width="280" height="90" rx="16" fill="#ffffff" stroke="#e5e7eb" />
      <text x="210" y="488" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="11" fontWeight="700">
        Small airway · {phase === "inspire" ? "breathing in" : "breathing out"}
      </text>
      <path
        d={`M108 ${top + 16} C 150 ${top + 16 - wallGap / 6}, 270 ${top + 16 - wallGap / 6}, 312 ${top + 16}`}
        fill="none"
        stroke={pinch ? "#b45309" : "#4396b5"}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        d={`M108 ${top + 16 + wallGap} C 150 ${top + 16 + wallGap + wallGap / 6}, 270 ${top + 16 + wallGap + wallGap / 6}, 312 ${top + 16 + wallGap}`}
        fill="none"
        stroke={pinch ? "#b45309" : "#4396b5"}
        strokeWidth="5"
        strokeLinecap="round"
      />
      <text x="210" y="546" textAnchor="middle" fill="#4b5563" fontFamily={FONT} fontSize="10">
        {caption}
      </text>
    </g>
  );
}

function LegendSwatch({ className, label }: { className: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`inline-block size-3 rounded-sm ${className}`} />
      {label}
    </span>
  );
}
