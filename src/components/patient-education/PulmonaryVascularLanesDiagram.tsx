import { laneSummary, type CirculationSnapshot, type VesselLane } from "@/lib/patient-education";

const FONT = "Epilogue, sans-serif";
const MONO = "IBM Plex Mono, monospace";

const LANE_X0 = 122;
const LANE_X1 = 278;
const STATUS_X = 346;
const LANE_YS = [92, 124, 156, 188, 220] as const;

const LEFT_LUNG =
  "M168 48 C118 42, 78 82, 72 136 C66 188, 72 240, 98 264 C120 284, 154 284, 172 262 C180 246, 182 214, 180 182 C184 142, 184 96, 176 70 C174 56, 172 50, 168 48 Z";
const RIGHT_LUNG =
  "M212 48 C262 42, 302 82, 308 136 C314 188, 308 240, 282 264 C260 284, 226 284, 208 262 C200 246, 198 214, 200 182 C196 142, 196 96, 204 70 C206 56, 208 50, 212 48 Z";

const SEPTUM_X = 230;
const RA = { cx: 148, cy: 338, rx: 23, ry: 16 };
const LA = { cx: 312, cy: 338, rx: 23, ry: 16 };
const LV = { cx: 312, cy: 400, rx: 25, ry: 22 };
const RV_CX = 148;

type Point = { x: number; y: number };
type PathCmd =
  | { t: "M"; x: number; y: number }
  | { t: "L"; x: number; y: number }
  | { t: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number };

function cubicPoint(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const uu = u * u;
  const tt = t * t;
  return {
    x: uu * u * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + tt * t * p3.x,
    y: uu * u * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + tt * t * p3.y,
  };
}

function pathFromCommands(commands: PathCmd[]) {
  const d = commands
    .map((cmd) => {
      if (cmd.t === "M") return `M ${cmd.x} ${cmd.y}`;
      if (cmd.t === "L") return `L ${cmd.x} ${cmd.y}`;
      return `C ${cmd.x1} ${cmd.y1}, ${cmd.x2} ${cmd.y2}, ${cmd.x} ${cmd.y}`;
    })
    .join(" ");

  const samples: Point[] = [];
  let cursor: Point = { x: 0, y: 0 };
  for (const cmd of commands) {
    if (cmd.t === "M") {
      cursor = { x: cmd.x, y: cmd.y };
      samples.push(cursor);
      continue;
    }
    const end = { x: cmd.x, y: cmd.y };
    const c1 = cmd.t === "C" ? { x: cmd.x1, y: cmd.y1 } : cursor;
    const c2 = cmd.t === "C" ? { x: cmd.x2, y: cmd.y2 } : end;
    const steps = cmd.t === "C" ? 28 : 8;
    for (let i = 1; i <= steps; i += 1) {
      samples.push(cubicPoint(cursor, c1, c2, end, i / steps));
    }
    cursor = end;
  }

  const lengths = [0];
  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1]!;
    const next = samples[i]!;
    lengths.push(lengths[i - 1]! + Math.hypot(next.x - prev.x, next.y - prev.y));
  }
  const total = lengths[lengths.length - 1] ?? 1;

  return {
    d,
    pointAt(progress: number): Point {
      const target = (((progress % 1) + 1) % 1) * total;
      let index = 1;
      while (index < lengths.length && lengths[index]! < target) index += 1;
      const startLen = lengths[index - 1] ?? 0;
      const endLen = lengths[index] ?? startLen;
      const span = endLen - startLen || 1;
      const local = (target - startLen) / span;
      const a = samples[index - 1] ?? samples[0]!;
      const b = samples[index] ?? a;
      return { x: a.x + (b.x - a.x) * local, y: a.y + (b.y - a.y) * local };
    },
  };
}

const ARTERIAL_MANIFOLD = pathFromCommands([
  { t: "M", x: 114, y: 92 },
  { t: "L", x: 114, y: 228 },
]);

const VENOUS_MANIFOLD = pathFromCommands([
  { t: "M", x: 286, y: 92 },
  { t: "L", x: 286, y: 228 },
]);

const PULMONARY_ARTERY = pathFromCommands([
  { t: "M", x: 170, y: 392 },
  { t: "C", x1: 184, y1: 392, x2: 196, y2: 384, x: 196, y: 368 },
  { t: "L", x: 196, y: 252 },
  { t: "C", x1: 196, y1: 236, x2: 152, y2: 228, x: 114, y: 228 },
]);

const PULMONARY_VEINS = pathFromCommands([
  { t: "M", x: 286, y: 228 },
  { t: "C", x1: 328, y1: 232, x2: 356, y2: 266, x: 356, y: 304 },
  { t: "C", x1: 356, y1: 326, x2: 348, y2: 336, x: 335, y: 338 },
]);

const SYSTEMIC_CIRCUIT = pathFromCommands([
  { t: "M", x: 312, y: 422 },
  { t: "C", x1: 312, y1: 456, x2: 352, y2: 484, x: 374, y: 522 },
  { t: "C", x1: 392, y1: 552, x2: 376, y2: 598, x: 330, y: 620 },
  { t: "C", x1: 274, y1: 646, x2: 166, y2: 646, x: 114, y: 620 },
  { t: "C", x1: 70, y1: 598, x2: 54, y2: 552, x: 80, y: 522 },
  { t: "C", x1: 72, y1: 476, x2: 78, y2: 408, x: 100, y: 370 },
  { t: "C", x1: 110, y1: 350, x2: 118, y2: 342, x: 125, y: 338 },
]);

function laneStroke(lane: VesselLane) {
  if (lane.state === "closed") return "#94a3b8";
  if (lane.state === "narrowed") return "#b45309";
  if (lane.congestion > 0.45) return "#b45309";
  return "#4396b5";
}

function laneFill(lane: VesselLane) {
  if (lane.state === "closed") return "#e5e7eb";
  if (lane.congestion > 0.45) return "#f3e0c4";
  if (lane.state === "narrowed") return "#f8efe3";
  return "#dceef4";
}

function statusLabel(lane: VesselLane) {
  if (lane.state === "closed") return "Closed";
  if (lane.state === "narrowed") return "Narrowed";
  if (lane.congestion > 0.45) return "Backed up";
  return "Open";
}

function particleX(lane: VesselLane, t: number) {
  const eased = lane.congestion > 0.4 ? 1 - (1 - t) ** (1.15 + lane.congestion) : t;
  return LANE_X0 + 8 + eased * (LANE_X1 - LANE_X0 - 16);
}

function VesselTube({
  d,
  stroke,
  width = 7,
}: {
  d: string;
  stroke: string;
  width?: number;
}) {
  return (
    <g>
      <path d={d} fill="none" stroke="#e5e7eb" strokeWidth={width + 8} strokeLinecap="round" strokeLinejoin="round" />
      <path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function FlowDots({
  path,
  timeS,
  speed,
  count,
  stroke,
  testId,
}: {
  path: ReturnType<typeof pathFromCommands>;
  timeS: number;
  speed: number;
  count: number;
  stroke: string;
  testId: string;
}) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => {
        const point = path.pointAt(timeS * speed + i / count);
        return (
          <circle
            key={`${testId}-${i}`}
            cx={point.x}
            cy={point.y}
            r="3.1"
            fill="#ffffff"
            stroke={stroke}
            strokeWidth="1.1"
            data-flow-particle={testId}
          />
        );
      })}
    </>
  );
}

export function PulmonaryVascularLanesDiagram({ snapshot }: { snapshot: CirculationSnapshot }) {
  const strained = snapshot.rvStrain > 0.42;
  const backedUp = snapshot.leftExitOpen < 0.5;
  const lungWash = backedUp ? "#f8efe3" : "#eef6f9";
  const lungStroke = backedUp ? "#d6b48a" : "#8fc5d8";
  const arterialStroke = strained ? "#d6b48a" : "#7eb4c8";
  const venousStroke = backedUp ? "#d6b48a" : "#94a3b8";
  const systemicStroke = backedUp || strained ? "#d6b48a" : "#8fc5d8";
  const systemicSpeed = Math.max(0.05, snapshot.flowSpeed * 0.72);
  const systemicCount = snapshot.demand > 0.55 ? 8 : 6;
  const vesselSpeed = Math.max(0.05, snapshot.flowSpeed * 0.9);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
      <div className="border-b border-border px-4 py-3">
        <p className="text-2xs font-semibold uppercase tracking-wider text-primary-700">
          Heart, lungs, and vessel lanes
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          Follow the closed circuit: right heart, lung vessel lanes, left heart, then the body.
        </p>
      </div>
      <svg
        viewBox="0 0 460 710"
        role="img"
        aria-label="Closed circuit schematic with right and left heart chambers, lungs enclosing five pulmonary vessel lanes, and a systemic body loop"
        className="mx-auto h-auto w-full flex-1"
        data-lanes-diagram="true"
        data-open-lanes={snapshot.openLaneCount}
        data-closed-lanes={snapshot.closedLaneCount}
        data-exit-open={backedUp ? "false" : "true"}
        data-mpap={snapshot.hemo.mPap.toFixed(1)}
      >
        <title>Heart chambers, lung vessel lanes, and systemic circuit</title>
        <rect x="0" y="0" width="460" height="710" fill="#f8fafb" />

        <text x="190" y="24" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="13" fontWeight="700">
          Lungs
        </text>
        <text x="190" y="40" textAnchor="middle" fill="#6b7280" fontFamily={FONT} fontSize="11">
          Five vessel lanes inside the lungs
        </text>

        <path d={LEFT_LUNG} fill={lungWash} stroke={lungStroke} strokeWidth="2.2" />
        <path d={RIGHT_LUNG} fill={lungWash} stroke={lungStroke} strokeWidth="2.2" />

        <path d={ARTERIAL_MANIFOLD.d} fill="none" stroke={arterialStroke} strokeWidth="6" strokeLinecap="round" data-vessel="arterial-manifold" />
        <path d={VENOUS_MANIFOLD.d} fill="none" stroke={venousStroke} strokeWidth="6" strokeLinecap="round" data-vessel="venous-manifold" />
        {LANE_YS.map((y) => (
          <g key={`manifold-${y}`}>
            <path d={`M114 ${y} L${LANE_X0} ${y}`} fill="none" stroke={arterialStroke} strokeWidth="4" strokeLinecap="round" />
            <path d={`M${LANE_X1} ${y} L286 ${y}`} fill="none" stroke={venousStroke} strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}

        {snapshot.lanes.map((lane, index) => {
          const y = LANE_YS[index]!;
          const wall = 5.5 + lane.lumen * 8;
          const lumen = Math.max(2.2, 3.2 + lane.lumen * 9);
          const particles = lane.state === "closed" ? 0 : snapshot.demand > 0.55 ? 4 : 3;
          return (
            <g key={lane.id} data-lane={lane.id} data-lane-state={lane.state}>
              <path
                d={`M ${LANE_X0} ${y} L ${LANE_X1} ${y}`}
                fill="none"
                stroke="#e5e7eb"
                strokeWidth={wall + 5}
                strokeLinecap="round"
              />
              <path
                d={`M ${LANE_X0} ${y} L ${LANE_X1} ${y}`}
                fill="none"
                stroke={laneStroke(lane)}
                strokeWidth={wall}
                strokeLinecap="round"
              />
              <path
                d={`M ${LANE_X0} ${y} L ${LANE_X1} ${y}`}
                fill="none"
                stroke={laneFill(lane)}
                strokeWidth={lumen}
                strokeLinecap="round"
              />
              {lane.state === "closed" ? (
                <path
                  d={`M ${LANE_X0 + 14} ${y} L ${LANE_X1 - 14} ${y}`}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="2"
                  strokeDasharray="3 6"
                  strokeLinecap="round"
                />
              ) : (
                Array.from({ length: particles }, (_, particle) => {
                  const cycle =
                    (snapshot.timeS * snapshot.flowSpeed * (lane.state === "narrowed" ? 0.72 : 1) +
                      particle / particles +
                      lane.id * 0.13) %
                    1;
                  return (
                    <circle
                      key={`${lane.id}-${particle}`}
                      cx={particleX(lane, cycle)}
                      cy={y}
                      r={lane.state === "narrowed" ? 2.7 : 3.1}
                      fill="#ffffff"
                      stroke={lane.congestion > 0.45 ? "#b45309" : "#2a6175"}
                      strokeWidth="1.1"
                      data-flow-particle="lane"
                    />
                  );
                })
              )}
              <text
                x={STATUS_X}
                y={y + 4}
                fill={lane.state === "open" && lane.congestion <= 0.45 ? "#357a94" : "#b45309"}
                fontFamily={FONT}
                fontSize="11"
                fontWeight="700"
              >
                {statusLabel(lane)}
              </text>
            </g>
          );
        })}

        <HeartSchematic strained={strained} backedUp={backedUp} pulse={snapshot.pulse} />

        <g data-vessel="pulmonary-artery">
          <VesselTube d={PULMONARY_ARTERY.d} stroke={arterialStroke} />
        </g>
        <g data-vessel="pulmonary-veins">
          <VesselTube d={PULMONARY_VEINS.d} stroke={venousStroke} />
        </g>
        <g data-vessel="systemic">
          <VesselTube d={SYSTEMIC_CIRCUIT.d} stroke={systemicStroke} width={8} />
        </g>
        <HeartLabels strained={strained} backedUp={backedUp} pulse={snapshot.pulse} co={snapshot.hemo.co} />

        <FlowDots
          path={PULMONARY_ARTERY}
          timeS={snapshot.timeS}
          speed={vesselSpeed}
          count={3}
          stroke="#2a6175"
          testId="pulmonary-artery"
        />
        <FlowDots
          path={PULMONARY_VEINS}
          timeS={snapshot.timeS}
          speed={vesselSpeed}
          count={3}
          stroke="#2a6175"
          testId="pulmonary-veins"
        />
        <FlowDots
          path={SYSTEMIC_CIRCUIT}
          timeS={snapshot.timeS}
          speed={systemicSpeed}
          count={systemicCount}
          stroke="#2a6175"
          testId="systemic"
        />

        <rect x="168" y="548" width="124" height="36" rx="18" fill="#ffffff" stroke="#e5e7eb" />
        <text x="230" y="571" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="12" fontWeight="700">
          Body
        </text>
        <text x="230" y="682" textAnchor="middle" fill="#6b7280" fontFamily={FONT} fontSize="11">
          Systemic circuit returns blood to the right heart
        </text>
      </svg>
      <div className="mt-auto flex flex-wrap gap-3 border-t border-border px-4 py-3 text-xs text-ink-muted">
        <LegendSwatch className="bg-primary" label="Open lane" />
        <LegendSwatch className="bg-[#f3e0c4] ring-1 ring-warn/40" label="Narrowed or backed up" />
        <LegendSwatch className="bg-[#e5e7eb] ring-1 ring-border" label="Closed lane" />
        <span className="w-full text-ink-muted sm:ml-auto sm:w-auto">{laneSummary(snapshot.lanes)}</span>
      </div>
    </div>
  );
}

function HeartSchematic({
  strained,
  backedUp,
  pulse,
}: {
  strained: boolean;
  backedUp: boolean;
  pulse: number;
}) {
  const chambers = chamberGeometry(strained, backedUp, pulse);

  return (
    <g>
      <path
        d="M142 308 C116 308, 106 330, 110 356 C114 392, 146 432, 230 450 C314 432, 346 392, 350 356 C354 330, 344 308, 318 308 C294 290, 260 298, 230 316 C200 298, 166 290, 142 308 Z"
        fill="#f8fafb"
        stroke="#94a3b8"
        strokeWidth="2.2"
      />
      <line x1={SEPTUM_X} y1="318" x2={SEPTUM_X} y2="436" stroke="#cbd5e1" strokeWidth="2.4" />

      <ellipse cx={RA.cx} cy={RA.cy} rx={RA.rx} ry={RA.ry} fill={chambers.rightFill} stroke={chambers.rightStroke} strokeWidth={strained ? 2.6 : 1.8} />
      <ellipse cx={chambers.rv.cx} cy={chambers.rv.cy} rx={chambers.rv.rx} ry={chambers.rv.ry} fill={chambers.rightFill} stroke={chambers.rightStroke} strokeWidth={strained ? 3 : 1.8} />
      <ellipse cx={LA.cx} cy={LA.cy} rx={LA.rx} ry={LA.ry} fill={chambers.leftFill} stroke={chambers.leftStroke} strokeWidth={backedUp ? 2.6 : 1.8} />
      <ellipse
        cx={LV.cx}
        cy={LV.cy}
        rx={LV.rx + pulse * 0.5}
        ry={LV.ry + pulse * 0.4}
        fill={chambers.leftFill}
        stroke={chambers.leftStroke}
        strokeWidth={backedUp ? 3 : 1.8}
      />

      <path d={`M${RA.cx} 354 L${RA.cx} 376`} fill="none" stroke={chambers.rightStroke} strokeWidth="2.2" strokeLinecap="round" />
      <path d={`M${RA.cx - 5} 370 L${RA.cx} 378 L${RA.cx + 5} 370`} fill="none" stroke={chambers.rightStroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d={`M${LA.cx} 354 L${LA.cx} 376`} fill="none" stroke={chambers.leftStroke} strokeWidth="2.2" strokeLinecap="round" />
      <path d={`M${LA.cx - 5} 370 L${LA.cx} 378 L${LA.cx + 5} 370`} fill="none" stroke={chambers.leftStroke} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </g>
  );
}

function chamberGeometry(strained: boolean, backedUp: boolean, pulse: number) {
  return {
    rv: {
      cx: RV_CX,
      cy: 400,
      rx: 24 + (strained ? 2 : 0),
      ry: 21 + (strained ? 3 : 0) + pulse * 0.7,
    },
    rightFill: strained ? "#f3e0c4" : "#dceef4",
    rightStroke: strained ? "#b45309" : "#4396b5",
    leftFill: backedUp ? "#f3e0c4" : "#e8eef2",
    leftStroke: backedUp ? "#b45309" : "#64748b",
  };
}

function HeartLabels({
  strained,
  backedUp,
  pulse,
  co,
}: {
  strained: boolean;
  backedUp: boolean;
  pulse: number;
  co: number;
}) {
  const chambers = chamberGeometry(strained, backedUp, pulse);

  return (
    <g>
      <text x={RA.cx} y={RA.cy + 4} textAnchor="middle" fill="#111827" fontFamily={FONT} fontSize="11" fontWeight="700">
        RA
      </text>
      <text x={chambers.rv.cx} y={chambers.rv.cy + 4} textAnchor="middle" fill="#111827" fontFamily={FONT} fontSize="11" fontWeight="700">
        RV
      </text>
      <text x={LA.cx} y={LA.cy + 4} textAnchor="middle" fill="#111827" fontFamily={FONT} fontSize="11" fontWeight="700">
        LA
      </text>
      <text x={LV.cx} y={LV.cy + 4} textAnchor="middle" fill="#111827" fontFamily={FONT} fontSize="11" fontWeight="700">
        LV
      </text>

      <text x={RA.cx} y="296" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="12" fontWeight="700">
        Right heart
      </text>
      <text x="292" y="296" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="12" fontWeight="700">
        Left heart
      </text>

      <text x="168" y="458" textAnchor="middle" fill={strained ? "#b45309" : "#4b5563"} fontFamily={FONT} fontSize="11" fontWeight="600">
        {strained ? "Working harder" : "Pumping gently"}
      </text>
      <text x="268" y="458" textAnchor="middle" fill={backedUp ? "#b45309" : "#4b5563"} fontFamily={FONT} fontSize="11" fontWeight="600">
        {backedUp ? "Backed up" : "Exit open"}
      </text>
      <text x="230" y="476" textAnchor="middle" fill="#6b7280" fontFamily={MONO} fontSize="10">
        {co.toFixed(1)} L/min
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
