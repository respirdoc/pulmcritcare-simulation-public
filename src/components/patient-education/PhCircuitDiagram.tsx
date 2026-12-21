import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";
import {
  SEGMENT_LABELS,
  formatHemo,
  modeVisual,
  MODE_HEMODYNAMICS,
  type CircuitSegment,
  type PhMode,
} from "@/lib/patient-education";

const FONT = "Epilogue, sans-serif";
const BLUE = "#4396b5";
const RED = "#dc2626";
const AMBER = "#b45309";

type VesselId =
  | "pulmonary-artery"
  | "lung-arterioles"
  | "lung-capillaries"
  | "pulmonary-veins"
  | "aorta"
  | "body"
  | "vena-cava";

const VESSEL_PATHS: Record<VesselId, string> = {
  "pulmonary-artery": "M 150 470 C 108 470, 74 400, 72 268",
  "lung-arterioles": "M 72 268 C 48 222, 78 168, 138 148",
  "lung-capillaries": "M 138 148 C 168 132, 232 132, 262 148",
  "pulmonary-veins": "M 262 148 C 322 168, 352 222, 328 268",
  aorta: "M 250 470 C 292 470, 326 400, 328 598",
  body: "M 328 598 C 356 658, 292 718, 200 732 C 108 718, 44 658, 72 598",
  "vena-cava": "M 72 598 C 42 530, 58 440, 84 396",
};

const VEINS_TO_LA = "M 328 268 C 332 322, 318 358, 292 392";
const LA_TO_LV = "M 292 416 C 278 432, 262 444, 250 456";
const RA_TO_RV = "M 108 416 C 122 432, 138 444, 150 456";

const CLOSED_LOOP = [
  "M 150 456",
  "L 150 470",
  "C 108 470, 74 400, 72 268",
  "C 48 222, 78 168, 138 148",
  "C 168 132, 232 132, 262 148",
  "C 322 168, 352 222, 328 268",
  "C 332 322, 318 358, 292 392",
  "L 292 416",
  "C 278 432, 262 444, 250 456",
  "L 250 470",
  "C 292 470, 326 400, 328 598",
  "C 356 658, 292 718, 200 732",
  "C 108 718, 44 658, 72 598",
  "C 42 530, 58 440, 84 396",
  "L 108 396",
  "L 108 416",
  "C 122 432, 138 444, 150 456",
  "Z",
].join(" ");

const STATIC_ARROWS: { x: number; y: number; rotate: number }[] = [
  { x: 86, y: 400, rotate: 8 },
  { x: 128, y: 434, rotate: 48 },
  { x: 92, y: 360, rotate: -78 },
  { x: 78, y: 200, rotate: -22 },
  { x: 200, y: 136, rotate: 0 },
  { x: 322, y: 200, rotate: 24 },
  { x: 312, y: 340, rotate: 82 },
  { x: 270, y: 436, rotate: 140 },
  { x: 318, y: 520, rotate: 78 },
  { x: 200, y: 728, rotate: 180 },
  { x: 78, y: 520, rotate: -102 },
];

function lumenWidth(segment: VesselId, visual: ReturnType<typeof modeVisual>) {
  if (segment === "lung-arterioles") return Math.max(7, 18 * visual.arterioleLumen);
  if (segment === "pulmonary-veins") return 15 * visual.veinLumen;
  if (segment === "lung-capillaries") return 10 + visual.capillaryCongestion * 8;
  if (segment === "body") return 14;
  return 16;
}

function wallWidth(segment: VesselId, visual: ReturnType<typeof modeVisual>) {
  if (segment === "lung-arterioles") return 4 + 5 * visual.arterioleWall;
  if (segment === "pulmonary-veins") return 5 + (visual.veinLumen - 1) * 4;
  return 5;
}

function bloodStroke(segment: VesselId, lungGrad: string, bodyGrad: string) {
  if (segment === "lung-capillaries") return `url(#${lungGrad})`;
  if (segment === "body") return `url(#${bodyGrad})`;
  if (segment === "pulmonary-veins" || segment === "aorta") return RED;
  return BLUE;
}

function highPressure(pressure: number) {
  return pressure >= 0.45;
}

export function PhCircuitDiagram({
  mode,
  selected,
  onSelect,
  playing,
  clinician,
}: {
  mode: PhMode;
  selected: CircuitSegment | null;
  onSelect: (segment: CircuitSegment) => void;
  playing: boolean;
  clinician: boolean;
}) {
  const visual = modeVisual(mode);
  const hemo = formatHemo(MODE_HEMODYNAMICS[mode]);
  const loopId = useId();
  const lungGrad = useId();
  const bodyGrad = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const arrows = useMemo(() => (mode === "normal" ? 10 : 13), [mode]);
  const [staticMarks, setStaticMarks] = useState(STATIC_ARROWS);

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    if (playing) svg.unpauseAnimations();
    else svg.pauseAnimations();
  }, [playing, mode]);

  useEffect(() => {
    const path = svgRef.current?.querySelector("[data-flow-path='true']") as SVGPathElement | null;
    if (!path) return;
    const len = path.getTotalLength();
    const marks = Array.from({ length: 11 }, (_, i) => {
      const dist = (len * (i + 0.45)) / 11;
      const point = path.getPointAtLength(dist);
      const next = path.getPointAtLength(Math.min(len - 0.1, dist + 1.2));
      return {
        x: point.x,
        y: point.y,
        rotate: (Math.atan2(next.y - point.y, next.x - point.x) * 180) / Math.PI,
      };
    });
    setStaticMarks(marks);
  }, [loopId]);

  const dur =
    mode === "normal" ? 10 : mode === "precapillary" ? 15 : mode === "postcapillary" ? 14.5 : 17;

  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <svg
        ref={svgRef}
        viewBox="0 0 400 820"
        role="img"
        aria-label="Closed cardiopulmonary and systemic circuit with the heart in the center"
        className="mx-auto h-auto w-full max-w-xl"
      >
        <title>Closed heart, lung, and body circuit</title>
        <defs>
          <linearGradient id={lungGrad} x1="138" y1="148" x2="262" y2="148" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={BLUE} />
            <stop offset="100%" stopColor={RED} />
          </linearGradient>
          <linearGradient id={bodyGrad} x1="328" y1="640" x2="72" y2="640" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={RED} />
            <stop offset="100%" stopColor={BLUE} />
          </linearGradient>
        </defs>
        <rect x="0" y="0" width="400" height="820" fill="#f8fafb" />

        <ellipse cx="200" cy="168" rx="168" ry="78" fill="#eef6f9" stroke="#b9dce8" />
        <text x="200" y="78" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="13" fontWeight="700">
          Lungs · pulmonary loop
        </text>
        <text x="78" y="96" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="10" fontWeight="700">
          Pre-capillary
        </text>
        <text x="78" y="109" textAnchor="middle" fill="#4b5563" fontFamily={FONT} fontSize="9">
          before capillaries
        </text>
        <text x="322" y="96" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="10" fontWeight="700">
          Post-capillary
        </text>
        <text x="322" y="109" textAnchor="middle" fill="#4b5563" fontFamily={FONT} fontSize="9">
          after capillaries
        </text>
        <line x1="200" y1="108" x2="200" y2="214" stroke="#4396b5" strokeDasharray="4 5" />

        <ellipse cx="200" cy="668" rx="168" ry="78" fill="#eef6f9" stroke="#b9dce8" />
        <text x="200" y="792" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="13" fontWeight="700">
          Body · systemic loop
        </text>

        {(Object.keys(VESSEL_PATHS) as VesselId[]).map((segment) => (
          <Vessel
            key={segment}
            segment={segment}
            d={VESSEL_PATHS[segment]}
            visual={visual}
            selected={selected === segment}
            onSelect={onSelect}
            clinician={clinician}
            hemo={hemo}
            lungGrad={lungGrad}
            bodyGrad={bodyGrad}
          />
        ))}

        <Connector d={VEINS_TO_LA} color={RED} pressure={visual.segments["pulmonary-veins"].pressure} />
        <Connector d={LA_TO_LV} color={RED} pressure={visual.segments["left-heart"].pressure} />
        <Connector d={RA_TO_RV} color={BLUE} pressure={visual.segments["right-heart"].pressure} />

        <Heart visual={visual} selected={selected} onSelect={onSelect} />

        <polygon points="76,392 90,396 76,400" fill="#2a6175" aria-hidden="true" />

        <path id={loopId} d={CLOSED_LOOP} fill="none" stroke="none" data-flow-path="true" />

        {playing
          ? Array.from({ length: arrows }, (_, i) => {
              const begin = `${-((i * dur) / arrows)}s`;
              const slow = mode !== "normal";
              return (
                <polygon
                  key={`${mode}-${i}`}
                  points="-5,-3.4 6,0 -5,3.4"
                  fill="#ffffff"
                  stroke="#111827"
                  strokeWidth="0.8"
                  data-flow-particle="true"
                >
                  <animateMotion
                    dur={`${dur}s`}
                    begin={begin}
                    repeatCount="indefinite"
                    rotate="auto"
                    keyPoints={slow ? "0;0.18;0.28;0.42;1" : "0;1"}
                    keyTimes={
                      slow
                        ? mode === "precapillary"
                          ? "0;0.16;0.38;0.52;1"
                          : mode === "postcapillary"
                            ? "0;0.22;0.34;0.5;1"
                            : "0;0.14;0.32;0.52;1"
                        : "0;1"
                    }
                    calcMode="linear"
                  >
                    <mpath href={`#${loopId}`} />
                  </animateMotion>
                </polygon>
              );
            })
          : staticMarks.map((mark) => (
              <polygon
                key={`paused-${mark.x}-${mark.y}`}
                points="-5,-3.4 6,0 -5,3.4"
                fill="#ffffff"
                stroke="#111827"
                strokeWidth="0.8"
                transform={`translate(${mark.x} ${mark.y}) rotate(${mark.rotate})`}
                data-flow-particle="true"
              />
            ))}
      </svg>
      <div className="flex flex-wrap gap-3 border-t border-border px-4 py-3 text-xs text-ink-muted">
        <LegendChip color={BLUE} label="Blue = oxygen-poor" />
        <LegendChip color={RED} label="Red = oxygen-rich" />
        <LegendChip color={AMBER} label="Amber glow = elevated pressure" ring />
      </div>
    </div>
  );
}

function LegendChip({ color, label, ring = false }: { color: string; label: string; ring?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={
          ring
            ? "inline-block size-3 rounded-full border-2 border-warn bg-transparent"
            : color === "#4396b5"
              ? "inline-block size-3 rounded-full bg-primary"
              : "inline-block size-3 rounded-full bg-crit"
        }
      />
      {label}
    </span>
  );
}

function Connector({ d, color, pressure }: { d: string; color: string; pressure: number }) {
  return (
    <g>
      {highPressure(pressure) ? (
        <path
          d={d}
          fill="none"
          stroke={AMBER}
          strokeWidth="20"
          strokeLinecap="round"
          opacity="0.45"
          className="ph-pressure-halo"
        />
      ) : null}
      <path d={d} fill="none" stroke="#d1d5db" strokeWidth="16" strokeLinecap="round" />
      <path d={d} fill="none" stroke={color} strokeWidth="10" strokeLinecap="round" />
    </g>
  );
}

function Vessel({
  segment,
  d,
  visual,
  selected,
  onSelect,
  clinician,
  hemo,
  lungGrad,
  bodyGrad,
}: {
  segment: VesselId;
  d: string;
  visual: ReturnType<typeof modeVisual>;
  selected: boolean;
  onSelect: (segment: CircuitSegment) => void;
  clinician: boolean;
  hemo: ReturnType<typeof formatHemo>;
  lungGrad: string;
  bodyGrad: string;
}) {
  const pressure = visual.segments[segment].pressure;
  const lumen = lumenWidth(segment, visual);
  const wall = wallWidth(segment, visual);
  const color = bloodStroke(segment, lungGrad, bodyGrad);
  const label = SEGMENT_LABELS[segment];
  const strained = highPressure(pressure);

  function onKey(event: KeyboardEvent<SVGGElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(segment);
    }
  }

  const labelPos =
    segment === "pulmonary-artery"
      ? { x: 36, y: 348 }
      : segment === "lung-arterioles"
        ? { x: 34, y: 214 }
        : segment === "lung-capillaries"
          ? { x: 200, y: 196 }
          : segment === "pulmonary-veins"
            ? { x: 366, y: 214 }
            : segment === "aorta"
              ? { x: 368, y: 548 }
              : segment === "body"
                ? { x: 200, y: 678 }
                : { x: 28, y: 520 };

  const clinicianText =
    segment === "pulmonary-artery"
      ? `mPAP ${hemo.mPap}`
      : segment === "lung-capillaries"
        ? `PAWP ${hemo.pawp}`
        : segment === "lung-arterioles"
          ? `PVR ${hemo.pvr}`
          : null;

  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={label.title}
      className="cursor-pointer outline-none"
      onClick={() => onSelect(segment)}
      onKeyDown={onKey}
    >
      <path d={d} fill="none" stroke="transparent" strokeWidth="28" strokeLinecap="round" />
      {strained ? (
        <path
          d={d}
          fill="none"
          stroke={AMBER}
          strokeWidth={lumen + wall * 2 + 10}
          strokeLinecap="round"
          opacity="0.5"
          className="ph-pressure-halo"
        />
      ) : null}
      <path
        d={d}
        fill="none"
        stroke={selected ? "#4396b5" : "#d1d5db"}
        strokeWidth={lumen + wall * 2}
        strokeLinecap="round"
      />
      <path d={d} fill="none" stroke={color} strokeWidth={lumen} strokeLinecap="round" data-vessel-lumen={segment} />
      <text
        x={labelPos.x}
        y={labelPos.y}
        textAnchor="middle"
        fill="#111827"
        fontFamily={FONT}
        fontSize="11"
        fontWeight="700"
      >
        {label.short}
      </text>
      {clinician && clinicianText ? (
        <text
          x={labelPos.x}
          y={labelPos.y + 13}
          textAnchor="middle"
          fill="#4b5563"
          fontFamily="IBM Plex Mono, monospace"
          fontSize="9"
        >
          {clinicianText}
        </text>
      ) : null}
    </g>
  );
}

function Heart({
  visual,
  selected,
  onSelect,
}: {
  visual: ReturnType<typeof modeVisual>;
  selected: CircuitSegment | null;
  onSelect: (segment: CircuitSegment) => void;
}) {
  const rv = visual.rvScale;
  const stiff = visual.leftHeartStiffness;
  const rightPressure = visual.segments["right-heart"].pressure;
  const leftPressure = visual.segments["left-heart"].pressure;

  return (
    <g>
      <rect x="78" y="368" width="244" height="132" rx="28" fill="none" stroke="#e5e7eb" />
      <line x1="200" y1="376" x2="200" y2="492" stroke="#9ca3af" strokeWidth="3" />
      <text x="200" y="364" textAnchor="middle" fill="#6b7280" fontFamily={FONT} fontSize="10" fontWeight="600">
        Septum
      </text>

      <HeartSide
        segment="right-heart"
        selected={selected === "right-heart"}
        onSelect={onSelect}
        atrium={{ x: 108, y: 396, label: "RA" }}
        ventricle={{ x: 150, y: 462, label: "RV", scale: rv }}
        color={BLUE}
        title="Right Heart"
        pressure={rightPressure}
      />
      <HeartSide
        segment="left-heart"
        selected={selected === "left-heart"}
        onSelect={onSelect}
        atrium={{ x: 292, y: 396, label: "LA" }}
        ventricle={{ x: 250, y: 462, label: "LV", scale: 1 }}
        color={RED}
        title="Left Heart"
        stiff={stiff > 0.4}
        pressure={leftPressure}
      />
    </g>
  );
}

function HeartSide({
  segment,
  selected,
  onSelect,
  atrium,
  ventricle,
  color,
  title,
  stiff = false,
  pressure,
}: {
  segment: CircuitSegment;
  selected: boolean;
  onSelect: (segment: CircuitSegment) => void;
  atrium: { x: number; y: number; label: string };
  ventricle: { x: number; y: number; label: string; scale: number };
  color: string;
  title: string;
  stiff?: boolean;
  pressure: number;
}) {
  function onKey(event: KeyboardEvent<SVGGElement>) {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onSelect(segment);
    }
  }

  const strained = highPressure(pressure);

  return (
    <g
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      aria-label={SEGMENT_LABELS[segment].title}
      className="cursor-pointer outline-none"
      onClick={() => onSelect(segment)}
      onKeyDown={onKey}
    >
      <rect
        x={segment === "right-heart" ? 86 : 208}
        y={376}
        width={106}
        height={116}
        rx="18"
        fill={selected ? "#eef6f9" : "transparent"}
        stroke={selected ? "#4396b5" : "transparent"}
      />
      {strained ? (
        <>
          <ellipse
            cx={atrium.x}
            cy={atrium.y}
            rx="34"
            ry="28"
            fill="none"
            stroke={AMBER}
            strokeWidth="4"
            className="ph-pressure-halo"
          />
          <ellipse
            cx={ventricle.x}
            cy={ventricle.y}
            rx={38 * ventricle.scale}
            ry={34 * ventricle.scale}
            fill="none"
            stroke={AMBER}
            strokeWidth="4"
            className="ph-pressure-halo"
          />
        </>
      ) : null}
      <ellipse cx={atrium.x} cy={atrium.y} rx="26" ry="20" fill={color} />
      <ellipse
        cx={ventricle.x}
        cy={ventricle.y}
        rx={30 * ventricle.scale}
        ry={26 * ventricle.scale}
        fill={color}
        stroke={stiff ? "#7f1d1d" : strained ? AMBER : "none"}
        strokeWidth={stiff || strained ? 3 : 0}
      />
      <text x={atrium.x} y={atrium.y + 4} textAnchor="middle" fill="#ffffff" fontFamily={FONT} fontSize="12" fontWeight="700">
        {atrium.label}
      </text>
      <text
        x={ventricle.x}
        y={ventricle.y + 4}
        textAnchor="middle"
        fill="#ffffff"
        fontFamily={FONT}
        fontSize="12"
        fontWeight="700"
      >
        {ventricle.label}
      </text>
      <text
        x={segment === "right-heart" ? 118 : 282}
        y={492}
        textAnchor="middle"
        fill="#111827"
        fontFamily={FONT}
        fontSize="11"
        fontWeight="700"
      >
        {title}
      </text>
    </g>
  );
}
