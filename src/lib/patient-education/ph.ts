/** Teaching model of pulmonary vascular flow lanes for the PH patient-education visual. */

export const PH_MODES = ["normal", "precapillary", "postcapillary", "combined"] as const;
export type PhMode = (typeof PH_MODES)[number];

export const FLOW_DEMANDS = ["rest", "exertion"] as const;
export type FlowDemand = (typeof FLOW_DEMANDS)[number];

export const LANE_COUNT = 5;
export const LANE_IDS = [0, 1, 2, 3, 4] as const;
export type LaneId = (typeof LANE_IDS)[number];

export const ESC_ERS_2022 = {
  /** Pulmonary hypertension: resting mPAP above this value (mmHg). */
  mPapPhMmHg: 20,
  /** Post-capillary involvement: PAWP above this value (mmHg). */
  pawpPostMmHg: 15,
  /** Pre-capillary involvement: PVR above this value (Wood units). */
  pvrPreWu: 2,
} as const;

export type Hemodynamics = {
  mPap: number;
  pawp: number;
  pvr: number;
  co: number;
};

export type PhClass = "normal" | "precapillary" | "ipcph" | "cpcph" | "unclassified";

export type LaneState = "open" | "narrowed" | "closed";

export type LaneMorphologyKind = "open" | "narrowed" | "closed" | "backed-up";

export type VesselLane = {
  id: LaneId;
  state: LaneState;
  /** 0 = closed, 1 = fully open. */
  lumen: number;
  /** 0 = drained, 1 = fully backed up. */
  congestion: number;
};

/** Teaching geometry for one lung capillary lane, in diagram pixels. */
export type LaneMorphology = {
  kind: LaneMorphologyKind;
  /** Vessel-wall thickness at the lane inlet and outlet. */
  wallThickness: number;
  /** Vessel-wall thickness across the mid-capillary segment. */
  midWallThickness: number;
  /** Inner lumen width at the lane inlet and outlet. */
  lumenWidth: number;
  /** Inner lumen width across the mid-capillary segment. */
  midLumenWidth: number;
  /** 0 = drained, 1 = fully engorged / pressurized. */
  distension: number;
  flowDotRadius: number;
  /** Multiplier on circuit flow speed; 0 when the lane is closed. */
  flowSpeedScale: number;
};

export type ChamberSize = {
  /** Relative cavity size; 1 is the balanced normal chamber. */
  scale: number;
  /** Outer-wall stroke width in diagram pixels. */
  wall: number;
};

export type ChamberRemodel = {
  ra: ChamberSize;
  rv: ChamberSize;
  la: ChamberSize;
  lv: ChamberSize;
  /**
   * Interventricular septal bow in diagram pixels.
   * Positive values bow toward the left ventricle and compress it.
   */
  septumBow: number;
  cue: string;
};

export type CirculationControls = {
  mode: PhMode;
  /** 0 = sitting quietly, 1 = exertion. */
  demand: number;
};

export type ModeCopy = {
  id: PhMode;
  label: string;
  shortLabel: string;
  title: string;
  summary: string;
  analogy: string;
  whoHint: string;
  classification: PhClass;
};

export type PressurePoint = {
  x: number;
  pressure: number;
  label: string;
};

export type CirculationSnapshot = {
  timeS: number;
  demand: number;
  mode: PhMode;
  hemo: Hemodynamics;
  lanes: VesselLane[];
  laneMorphologies: LaneMorphology[];
  chamberRemodel: ChamberRemodel;
  leftExitOpen: number;
  leftHeartStiffness: number;
  rvStrain: number;
  rvWorkload: number;
  flowSpeed: number;
  pulse: number;
  openLaneCount: number;
  narrowedLaneCount: number;
  closedLaneCount: number;
  profile: PressurePoint[];
};

export const MODE_HEMODYNAMICS: Record<PhMode, Hemodynamics> = {
  normal: { mPap: 15, pawp: 9, pvr: 1.2, co: 5.0 },
  precapillary: { mPap: 45, pawp: 10, pvr: 8.8, co: 4.0 },
  postcapillary: { mPap: 32, pawp: 22, pvr: 1.8, co: 5.5 },
  combined: { mPap: 50, pawp: 24, pvr: 5.8, co: 4.5 },
};

/** Exertion targets. PVR is derived from (mPAP − PAWP) / CO so the set stays consistent. */
export const EXERTION_HEMODYNAMICS: Record<PhMode, Hemodynamics> = {
  normal: { mPap: 18, pawp: 10, pvr: 0.9, co: 8.5 },
  precapillary: { mPap: 58, pawp: 11, pvr: 9.0, co: 5.2 },
  postcapillary: { mPap: 40, pawp: 28, pvr: 1.8, co: 6.8 },
  combined: { mPap: 62, pawp: 30, pvr: 6.4, co: 5.0 },
};

export const MODE_COPY: Record<PhMode, ModeCopy> = {
  normal: {
    id: "normal",
    label: "Normal Circulation",
    shortLabel: "Normal",
    title: "Normal lung circulation",
    summary:
      "All lung vessel lanes are open. Blood flows smoothly from the right heart through the lungs to the left heart, and pressure stays low.",
    analogy:
      "Like open lanes on a highway: every channel is clear, so traffic moves through without backing up.",
    whoHint: "Not pulmonary hypertension",
    classification: "normal",
  },
  precapillary: {
    id: "precapillary",
    label: "Pre-capillary PH",
    shortLabel: "Pre-capillary",
    title: "Pre-capillary pulmonary hypertension",
    summary:
      "Several pulmonary arterial lanes are narrowed or closed off inside the lungs. The same blood volume squeezes through fewer open lanes, so upstream pressure and right-heart strain rise while the left-heart exit stays open.",
    analogy:
      "Like lanes closed off on a highway: traffic piles up on the approach, while the exit ahead stays clear.",
    whoHint: "WHO Groups 1, 3, and 4",
    classification: "precapillary",
  },
  postcapillary: {
    id: "postcapillary",
    label: "Post-capillary PH",
    shortLabel: "Post-capillary",
    title: "Isolated post-capillary pulmonary hypertension",
    summary:
      "The lung vessel lanes start open, but the left heart — the downstream exit — is stiff or backed up. Pressure backs up passively into the lung vessels.",
    analogy:
      "Like traffic backing up from a congested exit: the jam starts at the destination and fills the road behind it.",
    whoHint: "WHO Group 2 (left-heart disease)",
    classification: "ipcph",
  },
  combined: {
    id: "combined",
    label: "Combined PH",
    shortLabel: "Combined",
    title: "Combined pre- and post-capillary pulmonary hypertension",
    summary:
      "The left-heart exit is backed up, and several lung vessel lanes are also narrowed or stiffened. Pressure and right-heart workload are highest.",
    analogy:
      "Like a congested exit plus lanes closed off on the approach: backup from ahead, and a second squeeze in the lungs.",
    whoHint: "Often longstanding WHO Group 2 with a pre-capillary component",
    classification: "cpcph",
  },
};

export const FLOW_COPY: Record<FlowDemand, { label: string; hint: string }> = {
  rest: {
    label: "At Rest",
    hint: "Sitting still sends a modest amount of blood through the lung vessels.",
  },
  exertion: {
    label: "With Exertion",
    hint: "Walking or climbing stairs sends more blood — more traffic — into the same lanes.",
  },
};

export const HEMODYNAMIC_DEFINITIONS: Record<
  PhClass,
  { name: string; rule: string; groups?: string }
> = {
  normal: {
    name: "Normal",
    rule: "mPAP ≤ 20 mmHg, PAWP ≤ 15 mmHg, PVR ≤ 2 WU",
  },
  precapillary: {
    name: "Pre-capillary PH",
    rule: "mPAP > 20 mmHg, PAWP ≤ 15 mmHg, PVR > 2 WU",
    groups: "WHO Groups 1, 3, 4",
  },
  ipcph: {
    name: "Isolated post-capillary PH (IpcPH)",
    rule: "mPAP > 20 mmHg, PAWP > 15 mmHg, PVR ≤ 2 WU",
    groups: "WHO Group 2",
  },
  cpcph: {
    name: "Combined pre- & post-capillary PH (CpcPH)",
    rule: "mPAP > 20 mmHg, PAWP > 15 mmHg, PVR > 2 WU",
  },
  unclassified: {
    name: "Unclassified PH",
    rule: "mPAP > 20 mmHg, PAWP ≤ 15 mmHg, PVR ≤ 2 WU",
  },
};

const LANE_LUMEN: Record<PhMode, readonly [number, number, number, number, number]> = {
  normal: [1, 1, 1, 1, 1],
  precapillary: [1, 0.42, 0, 0.36, 0],
  postcapillary: [1, 1, 1, 1, 1],
  combined: [0.72, 0.38, 0, 0.32, 0],
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

export function isPhMode(value: string): value is PhMode {
  return (PH_MODES as readonly string[]).includes(value);
}

export function isFlowDemand(value: string): value is FlowDemand {
  return (FLOW_DEMANDS as readonly string[]).includes(value);
}

export function pvrFromPressures(mPap: number, pawp: number, co: number): number {
  if (co <= 0) return Number.POSITIVE_INFINITY;
  return (mPap - pawp) / co;
}

/**
 * 2022 ESC/ERS resting hemodynamic classification.
 * PH requires mPAP > 20 mmHg. PAWP > 15 marks a post-capillary component.
 * PVR > 2 WU marks a pre-capillary component.
 */
export function classifyHemodynamics(hemo: Pick<Hemodynamics, "mPap" | "pawp" | "pvr">): PhClass {
  const ph = hemo.mPap > ESC_ERS_2022.mPapPhMmHg;
  if (!ph) return "normal";
  const post = hemo.pawp > ESC_ERS_2022.pawpPostMmHg;
  const pre = hemo.pvr > ESC_ERS_2022.pvrPreWu;
  if (post && pre) return "cpcph";
  if (post) return "ipcph";
  if (pre) return "precapillary";
  return "unclassified";
}

export function classifyMode(mode: PhMode): PhClass {
  return classifyHemodynamics(MODE_HEMODYNAMICS[mode]);
}

export function definitionForMode(mode: PhMode) {
  return HEMODYNAMIC_DEFINITIONS[MODE_COPY[mode].classification];
}

export function formatHemo(hemo: Hemodynamics) {
  return {
    mPap: `${hemo.mPap} mmHg`,
    pawp: `${hemo.pawp} mmHg`,
    pvr: `${hemo.pvr.toFixed(1)} WU`,
    co: `${hemo.co.toFixed(1)} L/min`,
  };
}

export function demandFromControls(demand: number): FlowDemand {
  return demand >= 0.5 ? "exertion" : "rest";
}

export function hemodynamicsFor(mode: PhMode, demand: number): Hemodynamics {
  const t = clamp(demand, 0, 1);
  const rest = MODE_HEMODYNAMICS[mode];
  const exertion = EXERTION_HEMODYNAMICS[mode];
  const mPap = lerp(rest.mPap, exertion.mPap, t);
  const pawp = lerp(rest.pawp, exertion.pawp, t);
  const co = lerp(rest.co, exertion.co, t);
  return {
    mPap,
    pawp,
    co,
    pvr: pvrFromPressures(mPap, pawp, co),
  };
}

function laneStateFromLumen(lumen: number): LaneState {
  if (lumen <= 0.05) return "closed";
  if (lumen < 0.85) return "narrowed";
  return "open";
}

export function lanesFor(mode: PhMode, demand = 0): VesselLane[] {
  const hemo = hemodynamicsFor(mode, demand);
  const congestion = leftHeartCongestion(mode, hemo.pawp);
  return LANE_IDS.map((id) => {
    const lumen = LANE_LUMEN[mode][id];
    return {
      id,
      lumen,
      state: laneStateFromLumen(lumen),
      congestion: lumen <= 0.05 ? congestion * 0.35 : congestion,
    };
  });
}

export function laneMorphologyKind(lane: VesselLane): LaneMorphologyKind {
  if (lane.state === "closed") return "closed";
  if (lane.state === "narrowed") return "narrowed";
  if (lane.congestion > 0.45) return "backed-up";
  return "open";
}

export function laneMorphology(lane: VesselLane): LaneMorphology {
  const kind = laneMorphologyKind(lane);
  if (kind === "closed") {
    return {
      kind,
      wallThickness: 5.2,
      midWallThickness: 8.4,
      lumenWidth: 5.4,
      midLumenWidth: 0.55,
      distension: lane.congestion,
      flowDotRadius: 0,
      flowSpeedScale: 0,
    };
  }
  if (kind === "narrowed") {
    const squeeze = clamp(1 - lane.lumen, 0.15, 0.75);
    return {
      kind,
      wallThickness: 4.1,
      midWallThickness: 6.2 + squeeze * 2.4,
      lumenWidth: 7.6,
      midLumenWidth: 2.2 + lane.lumen * 3.4,
      distension: lane.congestion,
      flowDotRadius: 2.15,
      flowSpeedScale: 0.58 + lane.lumen * 0.18,
    };
  }
  if (kind === "backed-up") {
    return {
      kind,
      wallThickness: 3.5,
      midWallThickness: 3.7,
      lumenWidth: 11.2 + lane.congestion * 1.8,
      midLumenWidth: 12.4 + lane.congestion * 2.1,
      distension: lane.congestion,
      flowDotRadius: 2.95,
      flowSpeedScale: 0.62,
    };
  }
  return {
    kind: "open",
    wallThickness: 3.15,
    midWallThickness: 3.15,
    lumenWidth: 10.1,
    midLumenWidth: 10.1,
    distension: lane.congestion,
    flowDotRadius: 3.1,
    flowSpeedScale: 1,
  };
}

export function laneMorphologiesFor(mode: PhMode, demand = 0): LaneMorphology[] {
  return lanesFor(mode, demand).map(laneMorphology);
}

const REST_CHAMBER_REMODEL: Record<PhMode, ChamberRemodel> = {
  normal: {
    ra: { scale: 1, wall: 1.8 },
    rv: { scale: 1, wall: 1.8 },
    la: { scale: 1, wall: 1.8 },
    lv: { scale: 1, wall: 1.8 },
    septumBow: 0,
    cue: "Chambers balanced",
  },
  precapillary: {
    ra: { scale: 1.13, wall: 2.25 },
    rv: { scale: 1.28, wall: 3.45 },
    la: { scale: 0.96, wall: 1.8 },
    lv: { scale: 0.78, wall: 1.85 },
    septumBow: 15,
    cue: "RV enlarged, LV squeezed",
  },
  postcapillary: {
    ra: { scale: 1.06, wall: 2.05 },
    rv: { scale: 1.11, wall: 2.45 },
    la: { scale: 1.32, wall: 2.45 },
    lv: { scale: 1.05, wall: 3.05 },
    septumBow: 1.5,
    cue: "LA enlarged, left side stiff",
  },
  combined: {
    ra: { scale: 1.17, wall: 2.5 },
    rv: { scale: 1.3, wall: 3.55 },
    la: { scale: 1.3, wall: 2.6 },
    lv: { scale: 0.88, wall: 2.85 },
    septumBow: 11,
    cue: "RV & LA enlarged",
  },
};

function scaleChamber(
  size: ChamberSize,
  demand: number,
  extra: number,
  wallGain: number,
): ChamberSize {
  return {
    scale: size.scale * (1 + demand * extra),
    wall: size.wall + demand * wallGain,
  };
}

export function chamberRemodelFor(mode: PhMode, demand = 0): ChamberRemodel {
  const t = clamp(demand, 0, 1);
  const rest = REST_CHAMBER_REMODEL[mode];
  const rightLoad = mode === "normal" ? 0.025 : 0.055;
  const leftLoad = mode === "postcapillary" || mode === "combined" ? 0.06 : 0.02;
  const lvSqueeze = mode === "precapillary" || mode === "combined";

  return {
    ra: scaleChamber(rest.ra, t, rightLoad, 0.12),
    rv: scaleChamber(rest.rv, t, mode === "normal" ? 0.03 : 0.07, mode === "normal" ? 0.1 : 0.28),
    la: scaleChamber(rest.la, t, leftLoad, 0.12),
    lv: lvSqueeze
      ? {
          scale: rest.lv.scale * (1 - t * 0.045),
          wall: rest.lv.wall + t * 0.08,
        }
      : scaleChamber(rest.lv, t, mode === "postcapillary" ? 0.035 : 0.025, mode === "postcapillary" ? 0.22 : 0.1),
    septumBow: rest.septumBow * (1 + t * 0.16),
    cue: rest.cue,
  };
}

export function leftHeartCongestion(mode: PhMode, pawp: number) {
  if (mode === "normal" || mode === "precapillary") {
    return clamp((pawp - 8) / 20, 0, 0.18);
  }
  return clamp(0.55 + (pawp - 15) / 28, 0.55, 1);
}

export function leftExitOpen(mode: PhMode) {
  return mode === "postcapillary" || mode === "combined" ? 0.22 : 1;
}

export function rvWorkloadFor(hemo: Hemodynamics) {
  const work = hemo.mPap * hemo.co;
  return clamp((work - 60) / 260, 0, 1);
}

export function workloadLabel(workload: number) {
  if (workload < 0.28) return "Easy";
  if (workload < 0.52) return "Moderate";
  if (workload < 0.78) return "High";
  return "Very high";
}

export function pressureProfile(mode: PhMode, hemo: Hemodynamics): PressurePoint[] {
  const dropShare =
    mode === "precapillary" ? 0.18 : mode === "combined" ? 0.28 : mode === "postcapillary" ? 0.72 : 0.62;
  const mid = lerp(hemo.mPap, hemo.pawp, dropShare);
  return [
    { x: 0, pressure: hemo.mPap * 0.94, label: "Right heart" },
    { x: 0.28, pressure: hemo.mPap, label: "Lung vessels" },
    { x: 0.62, pressure: mid, label: "Through the lanes" },
    { x: 1, pressure: hemo.pawp, label: "Left-heart exit" },
  ];
}

export function flowSpeedFor(mode: PhMode, demand: number, hemo: Hemodynamics) {
  const openShare =
    LANE_LUMEN[mode].reduce((sum, lumen) => sum + lumen, 0) / LANE_COUNT;
  const backup = 1 - leftHeartCongestion(mode, hemo.pawp) * 0.55;
  return clamp((0.18 + demand * 0.16) * (0.45 + openShare * 0.7) * backup, 0.06, 0.42);
}

export function laneSummary(lanes: VesselLane[]) {
  const open = lanes.filter((lane) => lane.state === "open").length;
  const narrowed = lanes.filter((lane) => lane.state === "narrowed").length;
  const closed = lanes.filter((lane) => lane.state === "closed").length;
  if (closed === 0 && narrowed === 0) return "All 5 lung vessel lanes are open";
  const parts: string[] = [];
  if (open) parts.push(`${open} open`);
  if (narrowed) parts.push(`${narrowed} narrowed`);
  if (closed) parts.push(`${closed} closed`);
  if (parts.length === 1) return parts[0]!;
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
}

export function explainCirculation(controls: CirculationControls, snapshot?: CirculationSnapshot) {
  const demand = snapshot?.demand ?? controls.demand;
  const exerting = demand >= 0.35;
  const copy = MODE_COPY[controls.mode];

  if (controls.mode === "normal") {
    if (!exerting) {
      return "All lung vessel lanes are open, like a highway with every lane clear. Blood moves easily from the right heart through the lungs to the left heart, so pressure stays low and the right heart works gently.";
    }
    return "With exertion, more blood — more traffic — enters the lungs. Because every lane is still open, the extra flow passes through without a large pressure rise, and breathing stays comfortable.";
  }

  if (controls.mode === "precapillary") {
    if (!exerting) {
      return "Several lung vessel lanes are narrowed or closed off. The same amount of blood has to squeeze through fewer open lanes, so pressure rises in front of the lungs and the right heart has to push harder. The left-heart exit is still open.";
    }
    return "Exertion sends more traffic into those narrowed lanes. Pressure in the lung vessels climbs further, the right heart strains, and shortness of breath shows up even if sitting still felt manageable.";
  }

  if (controls.mode === "postcapillary") {
    if (!exerting) {
      return "The lung vessel lanes start open, but the left heart cannot accept blood easily. Pressure backs up from that exit into the lung vessels, like traffic backing up from a congested exit. The lungs feel fuller and stiffer.";
    }
    return "With exertion, more blood arrives at a left heart that is already backed up. Pressure rises further through the lung vessels, and walking or stairs can bring on sudden shortness of breath.";
  }

  if (!exerting) {
    return `${copy.summary} The right heart faces both a congested exit and fewer open lanes, so its workload is the highest of these patterns.`;
  }
  return "Exertion adds still more traffic to a circuit that is already squeezed from both sides. Lung-vessel pressure and right-heart workload climb to their highest levels, and fatigue or breathlessness can come on quickly.";
}

export function calloutsFor(controls: CirculationControls, snapshot?: CirculationSnapshot) {
  const demand = snapshot?.demand ?? controls.demand;
  const exerting = demand >= 0.35;
  const hemo = snapshot?.hemo ?? hemodynamicsFor(controls.mode, demand);

  if (controls.mode === "normal") {
    return {
      vessels: exerting
        ? "Every lane stays open, so the extra blood from exertion still has a clear path through the lungs."
        : "Five open vessel lanes carry blood from the right heart, through the lungs, and out the left-heart exit.",
      breath: exerting
        ? "Breathing can deepen with walking because the lungs are not holding extra pressure or fluid."
        : "Pressure stays low, so the lungs stay light and a comfortable breath is easy.",
      heart: "The four chambers stay balanced. The right heart pumps gently, and the left heart receives blood freely and sends it on to the body.",
    };
  }

  if (controls.mode === "precapillary") {
    return {
      vessels: exerting
        ? "More traffic is trying to enter the same narrowed lanes, so pressure in front of the lungs rises further."
        : "Several lanes are narrowed or closed. Blood squeezes through the remaining open channels.",
      breath: exerting
        ? "The right heart cannot send as much extra blood through the lungs, so exertion brings on shortness of breath and fatigue."
        : "At rest, flow may still be enough. The squeeze is easier to miss until activity asks for more blood.",
      heart: `The right ventricle enlarges and its wall thickens as it pushes against high lung-vessel pressure. The septum bows toward the left side and squeezes the left ventricle. The left-heart exit stays open (${Math.round(hemo.pawp)} mmHg).`,
    };
  }

  if (controls.mode === "postcapillary") {
    return {
      vessels: "The lanes themselves start open, but blood cannot leave freely. Pressure backs up from the left heart into the lung vessels.",
      breath: exerting
        ? "Exertion fills an already congested circuit. The lungs feel wetter and stiffer, and stairs can cause sudden breathlessness."
        : "Backed-up pressure can make the lungs stiffer, so even quiet breathing may feel heavier than usual.",
      heart: `The left atrium enlarges because the left heart is a congested exit (${Math.round(hemo.pawp)} mmHg). The left ventricle wall looks stiffer, and that backup travels upstream so the right ventricle also works harder.`,
    };
  }

  return {
    vessels: "The left-heart exit is backed up, and several lung vessel lanes are also narrowed. Blood faces two bottlenecks.",
    breath: exerting
      ? "More traffic enters a circuit that is already blocked from both sides, so breathlessness and fatigue can come on quickly."
      : "Even at rest, pressure is high. The lungs and the right heart are both under a heavier load.",
    heart: "The right ventricle and left atrium both enlarge. Backup from the left heart is added to narrowed lung vessels, so the right heart works against the highest pressure of these patterns.",
  };
}

export function scenarioFromDemand(demand: number): FlowDemand {
  return demandFromControls(demand);
}

export class CirculationEngine {
  private timeS = 0;
  private controls: CirculationControls;

  constructor(controls: CirculationControls) {
    this.controls = { ...controls };
  }

  setControls(controls: CirculationControls) {
    this.controls = { ...controls };
  }

  getControls() {
    return { ...this.controls };
  }

  snapshot(): CirculationSnapshot {
    const demand = clamp(this.controls.demand, 0, 1);
    const mode = this.controls.mode;
    const hemo = hemodynamicsFor(mode, demand);
    const lanes = lanesFor(mode, demand);
    const hr = lerp(68, 118, demand);
    const pulse = 0.5 + 0.5 * Math.sin((this.timeS * hr * Math.PI * 2) / 60);
    const rvWorkload = rvWorkloadFor(hemo);

    return {
      timeS: this.timeS,
      demand,
      mode,
      hemo,
      lanes,
      laneMorphologies: lanes.map(laneMorphology),
      chamberRemodel: chamberRemodelFor(mode, demand),
      leftExitOpen: leftExitOpen(mode),
      leftHeartStiffness: mode === "postcapillary" || mode === "combined" ? 0.9 : 0,
      rvStrain: clamp(rvWorkload * 0.85 + (hemo.mPap > 20 ? 0.15 : 0), 0, 1),
      rvWorkload,
      flowSpeed: flowSpeedFor(mode, demand, hemo),
      pulse,
      openLaneCount: lanes.filter((lane) => lane.state === "open").length,
      narrowedLaneCount: lanes.filter((lane) => lane.state === "narrowed").length,
      closedLaneCount: lanes.filter((lane) => lane.state === "closed").length,
      profile: pressureProfile(mode, hemo),
    };
  }

  step(dtS: number) {
    const dt = clamp(dtS, 0, 0.05);
    this.timeS += dt;
    return this.snapshot();
  }
}

export const EDUCATION_TOPICS = [
  {
    slug: "pulmonary-hypertension",
    to: "/patient-education/pulmonary-hypertension" as const,
    title: "Pulmonary Hypertension",
    blurb:
      "See how blood moves through lung vessel lanes from the right heart to the left heart — and how narrowed lanes or a backed-up exit raise pressure and right-heart workload.",
  },
  {
    slug: "dyspnea-hyperinflation",
    to: "/patient-education/dyspnea-hyperinflation" as const,
    title: "Dyspnea & Pulmonary Hyperinflation",
    blurb:
      "See why shortness of breath worsens with walking or stairs when lungs trap air — and how slowing down with pursed-lip breathing lets that trapped air escape.",
  },
] as const;
