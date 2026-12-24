import { useId } from "react";
import {
  FRC_L,
  TLC_L,
  type AirwayMode,
  type BreathSnapshot,
  type InhalerSupport,
} from "@/lib/patient-education";

const FONT = "Epilogue, sans-serif";
const MONO = "IBM Plex Mono, monospace";

/** Patient's right lung, drawn on the viewer's left. */
const RIGHT_LUNG =
  "M186 92 C186 80, 170 74, 154 80 C128 90, 106 114, 92 150 C76 194, 70 242, 76 292 C82 332, 100 360, 128 372 C150 382, 174 374, 184 352 C190 338, 192 308, 190 274 C188 228, 186 176, 186 132 C186 112, 188 100, 186 92 Z";

/** Patient's left lung, drawn on the viewer's right, with a cardiac notch on the lower medial border. */
const LEFT_LUNG =
  "M234 92 C234 80, 250 74, 266 80 C292 90, 314 114, 328 150 C344 194, 350 242, 344 292 C338 332, 320 360, 292 372 C270 382, 246 374, 236 352 C230 338, 228 322, 234 308 C242 294, 256 290, 252 274 C248 258, 234 246, 234 220 C234 176, 232 132, 234 92 Z";

const LUNG_TOP = 77.65;
const LUNG_BOTTOM = 376.26;

function yForVolume(volumeL: number) {
  const frac = Math.min(1, Math.max(0, volumeL / TLC_L));
  return LUNG_BOTTOM - frac * (LUNG_BOTTOM - LUNG_TOP);
}

function leftoverLabel(airway: AirwayMode, eelvL: number) {
  if (airway === "healthy" && eelvL <= FRC_L + 0.12) return "Resting air";
  return "Trapped air";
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
  const baselineY = yForVolume(FRC_L);
  const flat = snapshot.diaphragmFlatness;
  const inhaleDrop =
    snapshot.phase === "inspire" ? 6 * snapshot.phaseProgress : 6 * (1 - snapshot.phaseProgress);
  const diaphragmAttachY = 400 + flat * 18 + inhaleDrop;
  const domeHeight = 30 * (1 - flat);
  const diaphragmPeakY = diaphragmAttachY - domeHeight;
  const open = snapshot.airwayOpen;
  const pinch = airway === "narrowed" && snapshot.phase === "expire" && inhaler === "none";
  const roomH = breathTop - ceiling;
  const breathH = trappedTop - breathTop;
  const trappedH = floor - trappedTop;
  const roomLabelY = Math.min(breathTop - 8, ceiling + 18);
  const leftover = leftoverLabel(airway, snapshot.eelvL);
  const showNormalBaseline = Math.abs(snapshot.eelvL - FRC_L) > 0.12;
  const breathCrossesBaseline =
    snapshot.eelvL < FRC_L - 0.08 && snapshot.volumeL > FRC_L + 0.08;
  const freshLabelY = breathCrossesBaseline
    ? (breathTop + baselineY) / 2 + 4
    : (breathTop + trappedTop) / 2 + 4;
  const baselineLabelY = snapshot.eelvL < FRC_L - 0.08 ? baselineY + 16 : baselineY - 10;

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
        aria-label="Animated lungs showing leftover air, a fresh breath, remaining room to inhale, small-airway caliber, and diaphragm shape"
        className="mx-auto h-auto w-full flex-1"
        data-lung-diagram="true"
        data-eelv={snapshot.eelvL.toFixed(2)}
        data-ic={snapshot.icL.toFixed(2)}
        data-fill={(snapshot.eelvL / TLC_L).toFixed(3)}
        data-flatness={flat.toFixed(2)}
        data-inhaler={inhaler}
        data-airway-open={open.toFixed(2)}
        data-leftover-label={leftover}
        data-dome-peak={diaphragmPeakY.toFixed(1)}
        data-dome-attach={diaphragmAttachY.toFixed(1)}
      >
        <title>Lungs filling and emptying with leftover air, tidal breath, and breathing room</title>
        <rect x="0" y="0" width="420" height="572" fill="#f8fafb" />

        <text x="210" y="24" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="13" fontWeight="700">
          Full lung ceiling
        </text>
        <text x="210" y="40" textAnchor="middle" fill="#6b7280" fontFamily={MONO} fontSize="10">
          TLC
        </text>

        <defs>
          <clipPath id={clipId}>
            <path d={RIGHT_LUNG} />
            <path d={LEFT_LUNG} />
          </clipPath>
        </defs>

        <path d={RIGHT_LUNG} fill="#eef6f9" stroke="#8fc5d8" strokeWidth="2.2" />
        <path d={LEFT_LUNG} fill="#eef6f9" stroke="#8fc5d8" strokeWidth="2.2" />

        <g clipPath={`url(#${clipId})`}>
          <rect x="60" y={trappedTop} width="300" height={Math.max(0, trappedH)} fill="#f3e0c4" />
          <rect
            x="60"
            y={Math.min(breathTop, trappedTop)}
            width="300"
            height={Math.max(0, breathH)}
            fill="#4396b5"
            opacity="0.9"
          />
          <rect x="60" y={ceiling} width="300" height={Math.max(0, roomH)} fill="#eef6f9" />
          <BronchialTree />
          <line x1="78" y1={ceiling} x2="342" y2={ceiling} stroke="#357a94" strokeDasharray="5 4" strokeWidth="1.4" />
          {showNormalBaseline ? (
            <line
              x1="78"
              y1={baselineY}
              x2="342"
              y2={baselineY}
              stroke="#8aa4b0"
              strokeDasharray="3 4"
              strokeWidth="1.2"
            />
          ) : null}
          <line
            x1="78"
            y1={trappedTop}
            x2="342"
            y2={trappedTop}
            stroke="#b45309"
            strokeDasharray="4 4"
            strokeWidth="1.3"
          />
        </g>

        <Trachea />
        <path d={RIGHT_LUNG} fill="none" stroke="#4396b5" strokeWidth="2.6" />
        <path d={LEFT_LUNG} fill="none" stroke="#4396b5" strokeWidth="2.6" />

        {showNormalBaseline ? (
          <HaloLabel x={318} y={baselineLabelY} text="Normal baseline" fill="#5b7380" size={10} />
        ) : null}

        {roomH > 32 ? (
          <HaloLabel x={210} y={(ceiling + breathTop) / 2 + 4} text="Room left to breathe in" fill="#357a94" />
        ) : (
          <g data-room-label="almost-none">
            <HaloLabel x={210} y={roomLabelY} text="Almost no room left" fill="#357a94" size={11} />
          </g>
        )}
        {breathH > 14 ? (
          <HaloLabel
            x={breathCrossesBaseline ? 168 : 210}
            y={freshLabelY}
            text="Fresh breath"
            fill="#1f6f8c"
            size={11}
          />
        ) : null}
        {trappedH > 40 ? (
          <HaloLabel x={210} y={(trappedTop + floor) / 2 + 4} text={leftover} fill="#b45309" />
        ) : null}

        <path
          d={`M88 ${diaphragmAttachY} Q 210 ${diaphragmPeakY} 332 ${diaphragmAttachY}`}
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
        <LegendSwatch className="bg-[#f3e0c4] ring-1 ring-warn/40" label={leftover} />
        <LegendSwatch className="bg-primary" label="Fresh breath" />
        <LegendSwatch className="bg-primary-25 ring-1 ring-primary-100" label="Room left to breathe in" />
      </div>
    </div>
  );
}

function Trachea() {
  return (
    <g>
      <path d="M210 46 L210 108" stroke="#7eb4c8" strokeWidth="12" strokeLinecap="round" />
      {[58, 68, 78, 88, 98].map((y) => (
        <line key={y} x1="204" y1={y} x2="216" y2={y} stroke="#5f9bb0" strokeWidth="1.3" />
      ))}
      <path d="M210 108 C198 118, 186 124, 176 136" fill="none" stroke="#7eb4c8" strokeWidth="7" strokeLinecap="round" />
      <path d="M210 108 C222 118, 234 124, 244 136" fill="none" stroke="#7eb4c8" strokeWidth="7" strokeLinecap="round" />
    </g>
  );
}

function BronchialTree() {
  return (
    <g fill="none" stroke="#6aa8bc" strokeLinecap="round" opacity="0.55">
      <path d="M176 136 C164 148, 150 162, 138 184" strokeWidth="3.2" />
      <path d="M176 136 C168 154, 164 176, 162 204" strokeWidth="2.6" />
      <path d="M138 184 C124 196, 114 214, 110 236" strokeWidth="2.1" />
      <path d="M138 184 C142 204, 140 226, 136 248" strokeWidth="2.1" />
      <path d="M162 204 C154 222, 150 244, 148 268" strokeWidth="1.8" />
      <path d="M244 136 C256 148, 270 162, 282 184" strokeWidth="3.2" />
      <path d="M244 136 C252 154, 256 176, 258 204" strokeWidth="2.6" />
      <path d="M282 184 C296 196, 306 214, 310 236" strokeWidth="2.1" />
      <path d="M282 184 C278 204, 280 226, 284 248" strokeWidth="2.1" />
      <path d="M258 204 C266 222, 270 244, 272 268" strokeWidth="1.8" />
    </g>
  );
}

function HaloLabel({
  x,
  y,
  text,
  fill,
  size = 12,
}: {
  x: number;
  y: number;
  text: string;
  fill: string;
  size?: number;
}) {
  const width = Math.max(78, text.length * (size * 0.62) + 18);
  return (
    <g>
      <rect x={x - width / 2} y={y - 14} width={width} height="20" rx="10" fill="#ffffff" opacity="0.92" />
      <text x={x} y={y + 1} textAnchor="middle" fill={fill} fontFamily={FONT} fontSize={size} fontWeight="700">
        {text}
      </text>
    </g>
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
  const caption = pinch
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
