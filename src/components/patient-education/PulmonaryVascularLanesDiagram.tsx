import { useEffect, useRef, useState } from "react";
import {
  laneSummary,
  type ChamberRemodel,
  type CirculationSnapshot,
  type LaneMorphology,
  type VesselLane,
} from "@/lib/patient-education";

const FONT = "Epilogue, sans-serif";
const MONO = "IBM Plex Mono, monospace";
const REMODEL_MS = 460;

const LANE_X0 = 122;
const LANE_X1 = 278;
const STATUS_X = 346;
const LANE_YS = [92, 124, 156, 188, 220] as const;

const LEFT_LUNG =
  "M168 48 C118 42, 78 82, 72 136 C66 188, 72 240, 98 264 C120 284, 154 284, 172 262 C180 246, 182 214, 180 182 C184 142, 184 96, 176 70 C174 56, 172 50, 168 48 Z";
const RIGHT_LUNG =
  "M212 48 C262 42, 302 82, 308 136 C314 188, 308 240, 282 264 C260 284, 226 284, 208 262 C200 246, 198 214, 200 182 C196 142, 196 96, 204 70 C206 56, 208 50, 212 48 Z";

const SEPTUM_X = 230;
const BASE_CHAMBERS = {
  ra: { cx: 148, cy: 338, rx: 23, ry: 16 },
  rv: { cx: 148, cy: 400, rx: 24, ry: 21 },
  la: { cx: 312, cy: 338, rx: 23, ry: 16 },
  lv: { cx: 312, cy: 400, rx: 25, ry: 22 },
} as const;

type Point = { x: number; y: number };
type PathCmd =
  | { t: "M"; x: number; y: number }
  | { t: "L"; x: number; y: number }
  | { t: "C"; x1: number; y1: number; x2: number; y2: number; x: number; y: number };

type ChamberGeom = {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  wall: number;
};

type HeartGeom = {
  ra: ChamberGeom;
  rv: ChamberGeom;
  la: ChamberGeom;
  lv: ChamberGeom;
  septumBow: number;
  cue: string;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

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

function lerpChamberSize(
  from: ChamberRemodel["ra"],
  to: ChamberRemodel["ra"],
  t: number,
) {
  return { scale: lerp(from.scale, to.scale, t), wall: lerp(from.wall, to.wall, t) };
}

function lerpRemodel(from: ChamberRemodel, to: ChamberRemodel, t: number): ChamberRemodel {
  return {
    ra: lerpChamberSize(from.ra, to.ra, t),
    rv: lerpChamberSize(from.rv, to.rv, t),
    la: lerpChamberSize(from.la, to.la, t),
    lv: lerpChamberSize(from.lv, to.lv, t),
    septumBow: lerp(from.septumBow, to.septumBow, t),
    cue: t < 0.5 ? from.cue : to.cue,
  };
}

function lerpMorphology(from: LaneMorphology, to: LaneMorphology, t: number): LaneMorphology {
  return {
    kind: t < 0.5 ? from.kind : to.kind,
    wallThickness: lerp(from.wallThickness, to.wallThickness, t),
    midWallThickness: lerp(from.midWallThickness, to.midWallThickness, t),
    lumenWidth: lerp(from.lumenWidth, to.lumenWidth, t),
    midLumenWidth: lerp(from.midLumenWidth, to.midLumenWidth, t),
    distension: lerp(from.distension, to.distension, t),
    flowDotRadius: lerp(from.flowDotRadius, to.flowDotRadius, t),
    flowSpeedScale: lerp(from.flowSpeedScale, to.flowSpeedScale, t),
  };
}

function remodelSignature(snapshot: CirculationSnapshot) {
  const remodel = snapshot.chamberRemodel;
  return [
    snapshot.mode,
    snapshot.demand.toFixed(3),
    remodel.ra.scale.toFixed(4),
    remodel.rv.scale.toFixed(4),
    remodel.la.scale.toFixed(4),
    remodel.lv.scale.toFixed(4),
    remodel.septumBow.toFixed(3),
    remodel.cue,
    ...snapshot.laneMorphologies.map(
      (lane) =>
        `${lane.kind}:${lane.midLumenWidth.toFixed(3)}:${lane.midWallThickness.toFixed(3)}:${lane.lumenWidth.toFixed(3)}`,
    ),
  ].join("|");
}

function useEasedSnapshot(snapshot: CirculationSnapshot) {
  const [remodel, setRemodel] = useState(snapshot.chamberRemodel);
  const [morphologies, setMorphologies] = useState(snapshot.laneMorphologies);
  const remodelRef = useRef(snapshot.chamberRemodel);
  const morphRef = useRef(snapshot.laneMorphologies);
  const signature = remodelSignature(snapshot);
  const signatureRef = useRef(signature);

  useEffect(() => {
    if (signatureRef.current === signature) return;
    signatureRef.current = signature;

    const fromRemodel = remodelRef.current;
    const fromMorph = morphRef.current;
    const toRemodel = snapshot.chamberRemodel;
    const toMorph = snapshot.laneMorphologies;
    const reduceMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduceMotion) {
      remodelRef.current = toRemodel;
      morphRef.current = toMorph;
      setRemodel(toRemodel);
      setMorphologies(toMorph);
      return;
    }

    const start = performance.now();
    let frame = 0;

    const tick = (now: number) => {
      const t = easeOutCubic(clamp((now - start) / REMODEL_MS, 0, 1));
      const nextRemodel = lerpRemodel(fromRemodel, toRemodel, t);
      const nextMorph = toMorph.map((lane, index) =>
        lerpMorphology(fromMorph[index] ?? lane, lane, t),
      );
      remodelRef.current = nextRemodel;
      morphRef.current = nextMorph;
      setRemodel(nextRemodel);
      setMorphologies(nextMorph);
      if (t < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // Signature captures remodel targets; object identity changes every animation frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  return { remodel, morphologies };
}

function chamberGeom(
  base: (typeof BASE_CHAMBERS)[keyof typeof BASE_CHAMBERS],
  size: ChamberRemodel["ra"],
  shiftX: number,
  pulse = 0,
): ChamberGeom {
  return {
    cx: base.cx + shiftX,
    cy: base.cy,
    rx: base.rx * size.scale,
    ry: base.ry * size.scale + pulse,
    wall: size.wall,
  };
}

function heartGeometry(remodel: ChamberRemodel, pulse: number): HeartGeom {
  const rvGrow = Math.max(0, remodel.rv.scale - 1);
  const lvSqueeze = Math.max(0, 1 - remodel.lv.scale);
  const laGrow = Math.max(0, remodel.la.scale - 1);
  const raGrow = Math.max(0, remodel.ra.scale - 1);

  return {
    ra: chamberGeom(BASE_CHAMBERS.ra, remodel.ra, -raGrow * 7),
    rv: chamberGeom(BASE_CHAMBERS.rv, remodel.rv, -rvGrow * 9, pulse * 0.55),
    la: chamberGeom(BASE_CHAMBERS.la, remodel.la, laGrow * 6),
    lv: chamberGeom(BASE_CHAMBERS.lv, remodel.lv, lvSqueeze * 11, pulse * 0.35),
    septumBow: remodel.septumBow,
    cue: remodel.cue,
  };
}

function pulmonaryArteryPath(rv: ChamberGeom) {
  const startX = rv.cx + rv.rx * 0.84;
  const startY = rv.cy - rv.ry * 0.38;
  return pathFromCommands([
    { t: "M", x: startX, y: startY },
    { t: "C", x1: startX + 14, y1: startY, x2: 196, y2: Math.min(384, startY - 6), x: 196, y: 368 },
    { t: "L", x: 196, y: 252 },
    { t: "C", x1: 196, y1: 236, x2: 152, y2: 228, x: 114, y: 228 },
  ]);
}

function pulmonaryVeinPath(la: ChamberGeom) {
  const endX = la.cx + la.rx;
  const endY = la.cy;
  return pathFromCommands([
    { t: "M", x: 286, y: 228 },
    { t: "C", x1: 328, y1: 232, x2: 356, y2: 266, x: 356, y: 304 },
    { t: "C", x1: 356, y1: 326, x2: Math.min(356, endX + 12), y2: endY - 2, x: endX, y: endY },
  ]);
}

function systemicPath(ra: ChamberGeom, lv: ChamberGeom) {
  const startX = lv.cx;
  const startY = lv.cy + lv.ry;
  const endX = ra.cx - ra.rx;
  const endY = ra.cy;
  return pathFromCommands([
    { t: "M", x: startX, y: startY },
    { t: "C", x1: startX, y1: startY + 34, x2: 352, y2: 484, x: 374, y: 522 },
    { t: "C", x1: 392, y1: 552, x2: 376, y2: 598, x: 330, y: 620 },
    { t: "C", x1: 274, y1: 646, x2: 166, y2: 646, x: 114, y: 620 },
    { t: "C", x1: 70, y1: 598, x2: 54, y2: 552, x: 80, y: 522 },
    { t: "C", x1: 72, y1: 476, x2: 78, y2: 408, x: 100, y: 370 },
    { t: "C", x1: 110, y1: 350, x2: endX - 8, y2: endY + 4, x: endX, y: endY },
  ]);
}

function heartOutlinePath(heart: HeartGeom) {
  const chamberLeft = Math.min(heart.ra.cx - heart.ra.rx, heart.rv.cx - heart.rv.rx);
  const chamberRight = Math.max(heart.la.cx + heart.la.rx, heart.lv.cx + heart.lv.rx);
  const chamberTop = Math.min(heart.ra.cy - heart.ra.ry, heart.la.cy - heart.la.ry);
  const chamberBottom = Math.max(heart.rv.cy + heart.rv.ry, heart.lv.cy + heart.lv.ry);
  const dxL = Math.min(0, chamberLeft - 16 - 106);
  const dxR = Math.max(0, chamberRight + 16 - 354);
  const dyT = Math.min(0, chamberTop - 12 - 290);
  const dyB = Math.max(0, chamberBottom + 14 - 450);
  const left = (x: number) => x + dxL;
  const right = (x: number) => x + dxR;
  const top = (y: number) => y + dyT;
  const bottom = (y: number) => y + dyB;

  return [
    `M ${left(142)} ${top(308)}`,
    `C ${left(116)} ${top(308)}, ${left(106)} 330, ${left(110)} 356`,
    `C ${left(114)} 392, ${left(146)} ${bottom(432)}, 230 ${bottom(450)}`,
    `C ${right(314)} ${bottom(432)}, ${right(346)} 392, ${right(350)} 356`,
    `C ${right(354)} 330, ${right(344)} ${top(308)}, ${right(318)} ${top(308)}`,
    `C ${right(294)} ${top(290)}, ${right(260)} ${top(298)}, 230 ${top(316)}`,
    `C ${left(200)} ${top(298)}, ${left(166)} ${top(290)}, ${left(142)} ${top(308)}`,
    "Z",
  ].join(" ");
}

function septumPath(heart: HeartGeom) {
  const top = Math.min(heart.ra.cy + heart.ra.ry, heart.la.cy + heart.la.ry) - 4;
  const bottom = Math.max(heart.rv.cy + heart.rv.ry, heart.lv.cy + heart.lv.ry) - 2;
  const midY = (top + bottom) / 2;
  return `M ${SEPTUM_X} ${top} Q ${SEPTUM_X + heart.septumBow} ${midY} ${SEPTUM_X} ${bottom}`;
}

function capillaryWindow(t: number) {
  return Math.sin(Math.PI * clamp(t, 0, 1)) ** 1.28;
}

function ribbonPath(y: number, halfWidthAt: (t: number) => number) {
  const steps = 32;
  const top: Point[] = [];
  const bot: Point[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const x = lerp(LANE_X0, LANE_X1, t);
    const half = Math.max(0.28, halfWidthAt(t));
    top.push({ x, y: y - half });
    bot.push({ x, y: y + half });
  }
  const startH = Math.max(0.28, halfWidthAt(0));
  const endH = Math.max(0.28, halfWidthAt(1));
  const lastBot = bot[bot.length - 1]!;
  const firstTop = top[0]!;
  return [
    `M ${firstTop.x} ${firstTop.y}`,
    ...top.slice(1).map((point) => `L ${point.x} ${point.y}`),
    `A ${endH} ${endH} 0 0 1 ${lastBot.x} ${lastBot.y}`,
    ...bot
      .slice(0, -1)
      .reverse()
      .map((point) => `L ${point.x} ${point.y}`),
    `A ${startH} ${startH} 0 0 1 ${firstTop.x} ${firstTop.y}`,
    "Z",
  ].join(" ");
}

function lumenHalfAt(morph: LaneMorphology, t: number) {
  const inlet = morph.lumenWidth / 2;
  const mid = morph.midLumenWidth / 2;
  return lerp(inlet, mid, capillaryWindow(t));
}

function wallHalfAt(morph: LaneMorphology, t: number) {
  const wall = lerp(morph.wallThickness, morph.midWallThickness, capillaryWindow(t));
  return lumenHalfAt(morph, t) + wall;
}

function lanePalette(morph: LaneMorphology) {
  if (morph.kind === "closed") {
    return { wall: "#94a3b8", lumen: "#e5e7eb", label: "#6b7280", dot: "#64748b" };
  }
  if (morph.kind === "narrowed") {
    return { wall: "#b45309", lumen: "#f8efe3", label: "#b45309", dot: "#9a3412" };
  }
  if (morph.kind === "backed-up") {
    return { wall: "#c4924a", lumen: "#f3e0c4", label: "#b45309", dot: "#b45309" };
  }
  return { wall: "#4396b5", lumen: "#dceef4", label: "#357a94", dot: "#2a6175" };
}

function statusLabel(lane: VesselLane, morph: LaneMorphology) {
  if (morph.kind === "closed" || lane.state === "closed") return "Closed";
  if (morph.kind === "narrowed" || lane.state === "narrowed") return "Narrowed";
  if (morph.kind === "backed-up") return "Backed up";
  return "Open";
}

function particleProgress(morph: LaneMorphology, t: number) {
  if (morph.kind === "backed-up") return 1 - (1 - t) ** (1.2 + morph.distension);
  if (morph.kind === "narrowed") {
    const squeeze = 0.55 + morph.flowSpeedScale * 0.2;
    return t ** squeeze;
  }
  return t;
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
      <path
        d={d}
        fill="none"
        stroke="#e5e7eb"
        strokeWidth={width + 8}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="ph-remodel"
      />
      <path
        d={d}
        fill="none"
        stroke={stroke}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="ph-remodel"
      />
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

function ChamberShape({
  chamber,
  fill,
  stroke,
  testId,
}: {
  chamber: ChamberGeom;
  fill: string;
  stroke: string;
  testId: string;
}) {
  const innerRx = Math.max(6, chamber.rx - chamber.wall * 0.72);
  const innerRy = Math.max(5, chamber.ry - chamber.wall * 0.72);
  return (
    <g data-chamber={testId} data-chamber-scale={(chamber.rx / 23).toFixed(3)}>
      <ellipse
        className="ph-remodel"
        cx={chamber.cx}
        cy={chamber.cy}
        rx={chamber.rx}
        ry={chamber.ry}
        fill={stroke}
      />
      <ellipse
        className="ph-remodel"
        cx={chamber.cx}
        cy={chamber.cy}
        rx={innerRx}
        ry={innerRy}
        fill={fill}
      />
    </g>
  );
}

export function PulmonaryVascularLanesDiagram({ snapshot }: { snapshot: CirculationSnapshot }) {
  const { remodel, morphologies } = useEasedSnapshot(snapshot);
  const heart = heartGeometry(remodel, snapshot.pulse);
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
  const pulmonaryArtery = pulmonaryArteryPath(heart.rv);
  const pulmonaryVeins = pulmonaryVeinPath(heart.la);
  const systemic = systemicPath(heart.ra, heart.lv);
  const heartBottom = Math.max(heart.rv.cy + heart.rv.ry, heart.lv.cy + heart.lv.ry);
  const captionY = heartBottom + 22;
  const cueY = captionY + 20;
  const flowY = cueY + 16;
  const rightFill = strained ? "#f3e0c4" : "#dceef4";
  const rightStroke = strained ? "#b45309" : "#4396b5";
  const leftFill = backedUp ? "#f3e0c4" : "#e8eef2";
  const leftStroke = backedUp ? "#b45309" : "#64748b";
  const narrowedCount = morphologies.filter((lane) => lane.kind === "narrowed").length;
  const backedCount = morphologies.filter((lane) => lane.kind === "backed-up").length;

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
        viewBox="0 0 460 730"
        role="img"
        aria-label="Closed circuit schematic with right and left heart chambers, lungs enclosing five pulmonary vessel lanes, and a systemic body loop"
        className="mx-auto h-auto w-full flex-1"
        data-lanes-diagram="true"
        data-open-lanes={snapshot.openLaneCount}
        data-closed-lanes={snapshot.closedLaneCount}
        data-narrowed-lanes={narrowedCount}
        data-backed-lanes={backedCount}
        data-exit-open={backedUp ? "false" : "true"}
        data-mpap={snapshot.hemo.mPap.toFixed(1)}
        data-chamber-cue={remodel.cue}
        data-rv-scale={remodel.rv.scale.toFixed(3)}
        data-la-scale={remodel.la.scale.toFixed(3)}
        data-lv-scale={remodel.lv.scale.toFixed(3)}
        data-septum-bow={remodel.septumBow.toFixed(2)}
      >
        <title>Heart chambers, lung vessel lanes, and systemic circuit</title>
        <rect x="0" y="0" width="460" height="730" fill="#f8fafb" />

        <text x="190" y="24" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="13" fontWeight="700">
          Lungs
        </text>
        <text x="190" y="40" textAnchor="middle" fill="#6b7280" fontFamily={FONT} fontSize="11">
          Five vessel lanes inside the lungs
        </text>

        <path d={LEFT_LUNG} fill={lungWash} stroke={lungStroke} strokeWidth="2.2" className="ph-remodel" />
        <path d={RIGHT_LUNG} fill={lungWash} stroke={lungStroke} strokeWidth="2.2" className="ph-remodel" />

        <path
          d={ARTERIAL_MANIFOLD.d}
          fill="none"
          stroke={arterialStroke}
          strokeWidth="6"
          strokeLinecap="round"
          data-vessel="arterial-manifold"
          className="ph-remodel"
        />
        <path
          d={VENOUS_MANIFOLD.d}
          fill="none"
          stroke={venousStroke}
          strokeWidth="6"
          strokeLinecap="round"
          data-vessel="venous-manifold"
          className="ph-remodel"
        />
        {LANE_YS.map((y) => (
          <g key={`manifold-${y}`}>
            <path d={`M114 ${y} L${LANE_X0} ${y}`} fill="none" stroke={arterialStroke} strokeWidth="4" strokeLinecap="round" />
            <path d={`M${LANE_X1} ${y} L286 ${y}`} fill="none" stroke={venousStroke} strokeWidth="4" strokeLinecap="round" />
          </g>
        ))}

        {snapshot.lanes.map((lane, index) => {
          const y = LANE_YS[index]!;
          const morph = morphologies[index] ?? snapshot.laneMorphologies[index]!;
          const palette = lanePalette(morph);
          const particles =
            morph.kind === "closed" || morph.flowDotRadius < 0.4
              ? 0
              : snapshot.demand > 0.55
                ? 4
                : 3;
          return (
            <g
              key={lane.id}
              data-lane={lane.id}
              data-lane-state={lane.state}
              data-lane-morphology={morph.kind}
              data-mid-lumen={morph.midLumenWidth.toFixed(2)}
              data-mid-wall={morph.midWallThickness.toFixed(2)}
            >
              <path d={ribbonPath(y, (t) => wallHalfAt(morph, t) + 1.6)} fill="#eef2f5" className="ph-remodel" />
              <path d={ribbonPath(y, (t) => wallHalfAt(morph, t))} fill={palette.wall} className="ph-remodel" />
              <path d={ribbonPath(y, (t) => lumenHalfAt(morph, t))} fill={palette.lumen} className="ph-remodel" />
              {morph.kind === "closed" ? (
                <path
                  d={`M ${LANE_X0 + 18} ${y} L ${LANE_X1 - 18} ${y}`}
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1.6"
                  strokeDasharray="2.5 5"
                  strokeLinecap="round"
                />
              ) : (
                Array.from({ length: particles }, (_, particle) => {
                  const cycle =
                    (snapshot.timeS * snapshot.flowSpeed * morph.flowSpeedScale +
                      particle / particles +
                      lane.id * 0.13) %
                    1;
                  const progress = particleProgress(morph, cycle);
                  const x = LANE_X0 + 8 + progress * (LANE_X1 - LANE_X0 - 16);
                  const radius = Math.min(morph.flowDotRadius, Math.max(1.5, lumenHalfAt(morph, progress) - 0.6));
                  return (
                    <circle
                      key={`${lane.id}-${particle}`}
                      cx={x}
                      cy={y}
                      r={radius}
                      fill="#ffffff"
                      stroke={palette.dot}
                      strokeWidth="1.1"
                      data-flow-particle="lane"
                    />
                  );
                })
              )}
              <text
                x={STATUS_X}
                y={y + 4}
                fill={palette.label}
                fontFamily={FONT}
                fontSize="11"
                fontWeight="700"
              >
                {statusLabel(lane, morph)}
              </text>
            </g>
          );
        })}

        <g data-heart="true">
          <path
            d={heartOutlinePath(heart)}
            fill="#f8fafb"
            stroke="#94a3b8"
            strokeWidth="2.2"
            className="ph-remodel"
          />
          <ChamberShape chamber={heart.ra} fill={rightFill} stroke={rightStroke} testId="ra" />
          <ChamberShape chamber={heart.rv} fill={rightFill} stroke={rightStroke} testId="rv" />
          <ChamberShape chamber={heart.la} fill={leftFill} stroke={leftStroke} testId="la" />
          <ChamberShape chamber={heart.lv} fill={leftFill} stroke={leftStroke} testId="lv" />
          <path
            d={septumPath(heart)}
            fill="none"
            stroke={heart.septumBow > 4 ? "#b45309" : "#94a3b8"}
            strokeWidth={heart.septumBow > 4 ? 3.1 : 2.4}
            strokeLinecap="round"
            className="ph-remodel"
            data-septum="true"
          />
          <path
            d={`M${heart.ra.cx} ${heart.ra.cy + heart.ra.ry} L${heart.ra.cx} ${heart.rv.cy - heart.rv.ry + 2}`}
            fill="none"
            stroke={rightStroke}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d={`M${heart.ra.cx - 5} ${heart.rv.cy - heart.rv.ry - 4} L${heart.ra.cx} ${heart.rv.cy - heart.rv.ry + 4} L${heart.ra.cx + 5} ${heart.rv.cy - heart.rv.ry - 4}`}
            fill="none"
            stroke={rightStroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M${heart.la.cx} ${heart.la.cy + heart.la.ry} L${heart.la.cx} ${heart.lv.cy - heart.lv.ry + 2}`}
            fill="none"
            stroke={leftStroke}
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            d={`M${heart.la.cx - 5} ${heart.lv.cy - heart.lv.ry - 4} L${heart.la.cx} ${heart.lv.cy - heart.lv.ry + 4} L${heart.la.cx + 5} ${heart.lv.cy - heart.lv.ry - 4}`}
            fill="none"
            stroke={leftStroke}
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        <g data-vessel="pulmonary-artery">
          <VesselTube d={pulmonaryArtery.d} stroke={arterialStroke} />
        </g>
        <g data-vessel="pulmonary-veins">
          <VesselTube d={pulmonaryVeins.d} stroke={venousStroke} />
        </g>
        <g data-vessel="systemic">
          <VesselTube d={systemic.d} stroke={systemicStroke} width={8} />
        </g>

        <HeartLabels
          heart={heart}
          strained={strained}
          backedUp={backedUp}
          captionY={captionY}
          cueY={cueY}
          flowY={flowY}
          co={snapshot.hemo.co}
        />

        <FlowDots
          path={pulmonaryArtery}
          timeS={snapshot.timeS}
          speed={vesselSpeed}
          count={3}
          stroke="#2a6175"
          testId="pulmonary-artery"
        />
        <FlowDots
          path={pulmonaryVeins}
          timeS={snapshot.timeS}
          speed={vesselSpeed}
          count={3}
          stroke="#2a6175"
          testId="pulmonary-veins"
        />
        <FlowDots
          path={systemic}
          timeS={snapshot.timeS}
          speed={systemicSpeed}
          count={systemicCount}
          stroke="#2a6175"
          testId="systemic"
        />

        <rect x="168" y="568" width="124" height="36" rx="18" fill="#ffffff" stroke="#e5e7eb" />
        <text x="230" y="591" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="12" fontWeight="700">
          Body
        </text>
        <text x="230" y="702" textAnchor="middle" fill="#6b7280" fontFamily={FONT} fontSize="11">
          Systemic circuit returns blood to the right heart
        </text>
      </svg>
      <div className="mt-auto flex flex-wrap gap-3 border-t border-border px-4 py-3 text-xs text-ink-muted">
        <LegendSwatch className="bg-primary" label="Open lane" />
        <LegendSwatch className="bg-[#f8efe3] ring-1 ring-warn/40" label="Narrowed capillary" />
        <LegendSwatch className="bg-[#f3e0c4] ring-1 ring-warn/40" label="Backed-up vessel" />
        <LegendSwatch className="bg-[#e5e7eb] ring-1 ring-border" label="Closed lane" />
        <span className="w-full text-ink-muted sm:ml-auto sm:w-auto">{laneSummary(snapshot.lanes)}</span>
      </div>
    </div>
  );
}

function HeartLabels({
  heart,
  strained,
  backedUp,
  captionY,
  cueY,
  flowY,
  co,
}: {
  heart: HeartGeom;
  strained: boolean;
  backedUp: boolean;
  captionY: number;
  cueY: number;
  flowY: number;
  co: number;
}) {
  const cueWidth = Math.max(148, heart.cue.length * 6.3 + 22);
  return (
    <g>
      <text x={heart.ra.cx} y={heart.ra.cy + 4} textAnchor="middle" fill="#111827" fontFamily={FONT} fontSize="11" fontWeight="700">
        RA
      </text>
      <text x={heart.rv.cx} y={heart.rv.cy + 4} textAnchor="middle" fill="#111827" fontFamily={FONT} fontSize="11" fontWeight="700">
        RV
      </text>
      <text x={heart.la.cx} y={heart.la.cy + 4} textAnchor="middle" fill="#111827" fontFamily={FONT} fontSize="11" fontWeight="700">
        LA
      </text>
      <text x={heart.lv.cx} y={heart.lv.cy + 4} textAnchor="middle" fill="#111827" fontFamily={FONT} fontSize="11" fontWeight="700">
        LV
      </text>

      <text x={heart.ra.cx} y="296" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="12" fontWeight="700">
        Right heart
      </text>
      <text x={heart.la.cx - 20} y="296" textAnchor="middle" fill="#357a94" fontFamily={FONT} fontSize="12" fontWeight="700">
        Left heart
      </text>

      <text x="168" y={captionY} textAnchor="middle" fill={strained ? "#b45309" : "#4b5563"} fontFamily={FONT} fontSize="11" fontWeight="600">
        {strained ? "Working harder" : "Pumping gently"}
      </text>
      <text x="292" y={captionY} textAnchor="middle" fill={backedUp ? "#b45309" : "#4b5563"} fontFamily={FONT} fontSize="11" fontWeight="600">
        {backedUp ? "Backed up" : "Exit open"}
      </text>

      <rect
        x={230 - cueWidth / 2}
        y={cueY - 13}
        width={cueWidth}
        height="20"
        rx="10"
        fill="#ffffff"
        stroke="#e5e7eb"
        data-chamber-cue-chip="true"
      />
      <text
        x="230"
        y={cueY + 1}
        textAnchor="middle"
        fill={heart.cue === "Chambers balanced" ? "#357a94" : "#b45309"}
        fontFamily={FONT}
        fontSize="11"
        fontWeight="700"
        data-chamber-cue-label="true"
      >
        {heart.cue}
      </text>
      <text x="230" y={flowY} textAnchor="middle" fill="#6b7280" fontFamily={MONO} fontSize="10">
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
