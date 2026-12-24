/** Teaching model of dynamic hyperinflation for the dyspnea / air-trapping visual. */

export const TLC_L = 6;
export const FRC_L = 2.4;
export const RV_L = 1.2;

export const AIRWAY_MODES = ["healthy", "narrowed"] as const;
export type AirwayMode = (typeof AIRWAY_MODES)[number];

export const INHALER_SUPPORTS = ["none", "inhaler"] as const;
export type InhalerSupport = (typeof INHALER_SUPPORTS)[number];

export const SCENARIO_IDS = ["rest", "walking", "heavy", "recovery"] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

export type BreathPhase = "inspire" | "expire";

export type BreathingControls = {
  airway: AirwayMode;
  /** 0 = sitting quietly, 1 = heavy exertion. */
  pace: number;
  pursedLip: boolean;
  /** Bronchodilator support. Ignored on healthy airways; defaults to none. */
  inhaler?: InhalerSupport;
};

export type BreathingParams = {
  rr: number;
  vtL: number;
  tiS: number;
  teS: number;
  tTotS: number;
  tauS: number;
  frcL: number;
  /** Relaxation / emptying floor for this airway state. */
  floorL: number;
  tlcL: number;
};

export type BreathSnapshot = {
  timeS: number;
  volumeL: number;
  eelvL: number;
  icL: number;
  vtL: number;
  rr: number;
  phase: BreathPhase;
  phaseProgress: number;
  airwayOpen: number;
  diaphragmFlatness: number;
  trappedRiseL: number;
  headroomL: number;
  params: BreathingParams;
};

export type VolumeSample = {
  t: number;
  volumeL: number;
  eelvL: number;
};

export const SCENARIO_COPY: Record<
  ScenarioId,
  { label: string; shortLabel: string; pace: number; pursedLip: boolean }
> = {
  rest: {
    label: "At Rest",
    shortLabel: "At Rest",
    pace: 0,
    pursedLip: false,
  },
  walking: {
    label: "Walking / Exertion",
    shortLabel: "Walking",
    pace: 0.48,
    pursedLip: false,
  },
  heavy: {
    label: "Heavy Exertion",
    shortLabel: "Heavy",
    pace: 1,
    pursedLip: false,
  },
  recovery: {
    label: "Slow & Pursed-Lip Recovery",
    shortLabel: "Pursed-lip",
    pace: 0.12,
    pursedLip: true,
  },
};

export const AIRWAY_COPY: Record<AirwayMode, { label: string; hint: string }> = {
  healthy: {
    label: "Healthy Lungs",
    hint: "Air leaves quickly. During exercise, breaths get deeper by using extra breathing-out and breathing-in reserve.",
  },
  narrowed: {
    label: "Airway Narrowing (Air Trapping)",
    hint: "Small airways pinch on the way out, so air can get trapped.",
  },
};

export const INHALER_COPY: Record<InhalerSupport, { label: string; hint: string }> = {
  none: {
    label: "No inhaler",
    hint: "Narrowed small airways stay tight, so leftover air can stack up when breathing speeds up.",
  },
  inhaler: {
    label: "Inhaler",
    hint: "An inhaler relaxes and opens tight small airways so air can leave faster and less leftover air stacks up.",
  },
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function easeInOut(t: number) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export function resolvedInhaler(controls: BreathingControls): InhalerSupport {
  if (controls.airway !== "narrowed") return "none";
  return controls.inhaler ?? "none";
}

export function normalizeBreathingControls(controls: BreathingControls): Required<BreathingControls> {
  return {
    airway: controls.airway,
    pace: clamp(controls.pace, 0, 1),
    pursedLip: controls.pursedLip,
    inhaler: resolvedInhaler(controls),
  };
}

function paceBlend(pace: number, rest: number, walk: number, heavy: number) {
  if (pace <= 0.48) return lerp(rest, walk, pace / 0.48);
  return lerp(walk, heavy, (pace - 0.48) / 0.52);
}

function emptyingFloor(controls: Required<BreathingControls>, pace: number) {
  if (controls.airway !== "narrowed") {
    // Healthy exercise recruits expiratory muscles, so EELV falls below resting FRC into ERV.
    return paceBlend(pace, FRC_L, 1.95, 1.65);
  }
  if (controls.inhaler === "inhaler") return 2.5;
  return 2.72;
}

function paceTau(pace: number, rest: number, walk: number, heavy: number) {
  return paceBlend(pace, rest, walk, heavy);
}

function emptyingTau(controls: Required<BreathingControls>, pace: number) {
  if (controls.airway !== "narrowed") return lerp(0.28, 0.2, pace);

  if (controls.pursedLip) {
    if (controls.inhaler === "inhaler") return 0.68;
    return 1.18;
  }

  // Time constants stay long enough to trap air, but not so long that EELV climbs toward TLC.
  if (controls.inhaler === "inhaler") return paceTau(pace, 1.62, 1.3, 0.85);
  return paceTau(pace, 1.84, 1.59, 1.09);
}

function tidalVolume(controls: Required<BreathingControls>, pace: number) {
  if (controls.pursedLip) return lerp(0.55, 0.75, pace);
  if (controls.airway === "healthy") return paceBlend(pace, 0.5, 1.55, 2.7);
  return lerp(0.52, 1.42, pace);
}

export function breathingParams(controls: BreathingControls): BreathingParams {
  const resolved = normalizeBreathingControls(controls);
  const pace = resolved.pace;
  const pursed = resolved.pursedLip;

  const rr = pursed
    ? lerp(11, 14, pace)
    : resolved.airway === "healthy"
      ? paceBlend(pace, 12, 18, 24)
      : lerp(13, 34, pace);
  const tTotS = 60 / rr;
  const ieExhaleShare = pursed ? 0.74 : lerp(0.64, 0.48, pace);
  const teS = tTotS * ieExhaleShare;
  const tiS = tTotS - teS;
  const vtL = tidalVolume(resolved, pace);
  const tauS = emptyingTau(resolved, pace);
  const floorL = emptyingFloor(resolved, pace);

  return { rr, vtL, tiS, teS, tTotS, tauS, frcL: FRC_L, floorL, tlcL: TLC_L };
}

/** Steady leftover volume if every breath keeps the same timing. */
export function equilibriumEelv(params: BreathingParams, vtL = params.vtL) {
  const emptied = Math.exp(-params.teS / params.tauS);
  const trappedShare = emptied / Math.max(1e-6, 1 - emptied);
  const raw = params.floorL + vtL * trappedShare;
  return clamp(raw, RV_L, params.tlcL - 0.28);
}

/** 0 = relaxed dome at healthy FRC; 1 = fully flattened near severe hyperinflation. */
export function diaphragmFlatnessFor(eelvL: number) {
  return clamp((eelvL - FRC_L) / 2.0, 0, 1);
}

export function inspiratoryCapacity(eelvL: number, tlcL = TLC_L) {
  return Math.max(0, tlcL - eelvL);
}

export function explainBreathing(controls: BreathingControls, snapshot?: Pick<BreathSnapshot, "eelvL" | "icL">) {
  const resolved = normalizeBreathingControls(controls);
  const ic = snapshot?.icL ?? inspiratoryCapacity(equilibriumEelv(breathingParams(resolved)));
  const trappedHigh = (snapshot?.eelvL ?? FRC_L) > FRC_L + 0.7;

  if (resolved.pursedLip && resolved.inhaler === "inhaler") {
    return "An inhaler plus slow pursed-lip breathing work together. Small airways stay more open, each breath has more time to empty, trapped air falls, and the most room to breathe comes back.";
  }

  if (resolved.pursedLip) {
    return "Slowing down and breathing out through pursed lips keeps the small airways from pinching shut. Trapped air can leave, the leftover-air line falls, and room for a comfortable breath comes back.";
  }

  if (resolved.airway === "healthy") {
    if (resolved.pace < 0.2) {
      return "At rest, air flows in easily and leaves completely before the next breath. The lungs settle to a comfortable baseline, the diaphragm stays gently domed, and there is plenty of room to take a deeper breath.";
    }
    if (resolved.pace < 0.75) {
      return "When walking, healthy lungs take deeper, faster breaths. Extra air is breathed out below the usual resting level, and a bigger breath is drawn in from the reserve at the top, while the airways stay wide open.";
    }
    return "With heavier effort, healthy lungs breathe much deeper and faster. Breathing-out muscles empty extra air below the resting baseline, and breathing-in uses the reserve at the top, so each breath is large while the airways stay wide open.";
  }

  if (resolved.inhaler === "inhaler") {
    if (resolved.pace < 0.2) {
      return "An inhaler relaxes and opens tight small airways. Even at rest, air leaves more easily, leftover air stays closer to a comfortable baseline, and the diaphragm keeps a gentle dome.";
    }
    return "With an inhaler, tight small airways open more fully. Air empties faster, the trapped-air baseline drops, the diaphragm recovers more of its dome, and there is wider room to take the next breath even as breathing speeds up.";
  }

  if (resolved.pace < 0.2) {
    return "At rest, narrowed airways can leave a little extra leftover air in the lungs. There is usually still enough time to empty most of the breath, the diaphragm stays mostly relaxed, and there is room for a deeper breath.";
  }

  if (resolved.pace < 0.75 && !trappedHigh) {
    return "When you start walking, breaths get faster and deeper. Narrowed small airways open on the way in, but they pinch on the way out, so the next breath can start before the last one has finished emptying.";
  }

  if (ic < 1.15 || resolved.pace >= 0.75) {
    return "With heavier effort, leftover air stacks higher with each breath. The lungs feel over-full, the diaphragm is pushed down and flattened, and the room left at the top gets tight — it feels hard to get a deep breath.";
  }

  return "Leftover air is starting to stay in the lungs. Each faster breath begins a little higher than the last, so the room left to breathe in is shrinking even though the lungs are getting fuller.";
}

export function summaryForBreathing(
  controls: BreathingControls,
  snapshot?: Pick<BreathSnapshot, "eelvL">,
) {
  const resolved = normalizeBreathingControls(controls);

  if (resolved.pursedLip && resolved.inhaler === "inhaler") {
    return "An inhaler keeps airways more open, and pursed-lip breathing gives each breath more time to empty. Used together, they give the most room to breathe.";
  }

  if (resolved.inhaler === "inhaler") {
    return "An inhaler relaxes and opens tight small airways so air can leave faster and less leftover air stacks up when walking or climbing stairs.";
  }

  if (resolved.airway === "narrowed" && (snapshot?.eelvL ?? FRC_L) > 3.2) {
    return "The lungs are fuller than usual, but the extra air is stale leftover air. The useful room is the space still left under the full-lung ceiling.";
  }

  if (resolved.airway === "healthy" && resolved.pace >= 0.2) {
    return "Healthy exercise uses both extra breathing-out and breathing-in reserve, so breaths get bigger while leftover air stays low and the airways stay wide open.";
  }

  return "A comfortable breath needs empty space at the top of the lungs and a diaphragm that still has a dome, so it can pull down and draw air in.";
}

export function scenarioFromControls(controls: BreathingControls): ScenarioId | null {
  for (const id of SCENARIO_IDS) {
    const preset = SCENARIO_COPY[id];
    if (Math.abs(preset.pace - controls.pace) < 0.02 && preset.pursedLip === controls.pursedLip) {
      return id;
    }
  }
  return null;
}

export class BreathEngine {
  private timeS = 0;
  private cycleS = 0;
  private eelvL = FRC_L;
  private volumeL = FRC_L;
  private endInspL = FRC_L + 0.5;
  private params: BreathingParams;
  private controls: Required<BreathingControls>;
  readonly history: VolumeSample[] = [];
  private readonly historyS: number;

  constructor(controls: BreathingControls, historyS = 14) {
    this.controls = normalizeBreathingControls(controls);
    this.params = breathingParams(this.controls);
    this.historyS = historyS;
    this.eelvL = equilibriumEelv(this.params);
    this.volumeL = this.eelvL;
    this.endInspL = Math.min(this.params.tlcL, this.eelvL + this.limitedVt());
    this.record();
    this.simulate(this.historyS);
  }

  setControls(controls: BreathingControls) {
    this.controls = normalizeBreathingControls(controls);
    this.params = breathingParams(this.controls);
  }

  getControls() {
    return { ...this.controls };
  }

  snapshot(): BreathSnapshot {
    const { tiS, tTotS, tlcL } = this.params;
    const inspiring = this.cycleS < tiS;
    const phaseProgress = inspiring
      ? clamp(this.cycleS / Math.max(tiS, 1e-6), 0, 1)
      : clamp((this.cycleS - tiS) / Math.max(tTotS - tiS, 1e-6), 0, 1);
    const icL = inspiratoryCapacity(this.eelvL, tlcL);
    const trappedRiseL = Math.max(0, this.eelvL - FRC_L);
    const hyper = diaphragmFlatnessFor(this.eelvL);
    const airwayOpen = this.airwayOpen(inspiring, phaseProgress);

    return {
      timeS: this.timeS,
      volumeL: this.volumeL,
      eelvL: this.eelvL,
      icL,
      vtL: Math.max(0, this.endInspL - this.eelvL),
      rr: this.params.rr,
      phase: inspiring ? "inspire" : "expire",
      phaseProgress,
      airwayOpen,
      diaphragmFlatness: hyper,
      trappedRiseL,
      headroomL: Math.max(0, tlcL - this.volumeL),
      params: this.params,
    };
  }

  step(dtS: number) {
    const dt = clamp(dtS, 0, 0.05);
    if (dt <= 0) return this.snapshot();

    let remaining = dt;
    while (remaining > 1e-6) {
      const slice = Math.min(remaining, 0.02);
      this.advance(slice);
      remaining -= slice;
    }
    this.record();
    return this.snapshot();
  }

  simulate(seconds: number, dtS = 0.02) {
    const steps = Math.ceil(seconds / dtS);
    let snap = this.snapshot();
    for (let i = 0; i < steps; i += 1) snap = this.step(dtS);
    return snap;
  }

  private limitedVt() {
    return Math.min(this.params.vtL, Math.max(0.18, this.params.tlcL - this.eelvL));
  }

  private airwayOpen(inspiring: boolean, phaseProgress: number) {
    if (this.controls.airway === "healthy") return inspiring ? 1 : 0.92;
    if (inspiring) {
      if (this.controls.inhaler === "inhaler") return 0.99;
      return 0.96;
    }
    if (this.controls.pursedLip) {
      if (this.controls.inhaler === "inhaler") return lerp(0.9, 0.84, phaseProgress);
      return lerp(0.78, 0.7, phaseProgress);
    }
    if (this.controls.inhaler === "inhaler") return lerp(0.82, 0.7, phaseProgress);
    return lerp(0.42, 0.22, phaseProgress);
  }

  private advance(dt: number) {
    this.timeS += dt;
    this.cycleS += dt;

    if (this.cycleS >= this.params.tTotS) {
      this.cycleS -= this.params.tTotS;
      this.eelvL = clamp(this.volumeL, RV_L, this.params.tlcL - 0.18);
      this.endInspL = Math.min(this.params.tlcL, this.eelvL + this.limitedVt());
    }

    if (this.cycleS < this.params.tiS) {
      const u = easeInOut(this.cycleS / Math.max(this.params.tiS, 1e-6));
      this.volumeL = this.eelvL + (this.endInspL - this.eelvL) * u;
    } else {
      const teElapsed = this.cycleS - this.params.tiS;
      const emptied = Math.exp(-teElapsed / this.params.tauS);
      this.volumeL = this.params.floorL + (this.endInspL - this.params.floorL) * emptied;
      this.volumeL = Math.max(RV_L, this.volumeL);
    }
  }

  private record() {
    this.history.push({ t: this.timeS, volumeL: this.volumeL, eelvL: this.eelvL });
    const cutoff = this.timeS - this.historyS;
    while (this.history.length > 2 && this.history[0]!.t < cutoff) this.history.shift();
  }
}
