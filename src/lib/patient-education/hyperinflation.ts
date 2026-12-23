/** Teaching model of dynamic hyperinflation for the dyspnea / air-trapping visual. */

export const TLC_L = 6;
export const FRC_L = 2.4;
export const RV_L = 1.2;

export const AIRWAY_MODES = ["healthy", "narrowed"] as const;
export type AirwayMode = (typeof AIRWAY_MODES)[number];

export const SCENARIO_IDS = ["rest", "walking", "heavy", "recovery"] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

export type BreathPhase = "inspire" | "expire";

export type BreathingControls = {
  airway: AirwayMode;
  /** 0 = sitting quietly, 1 = heavy exertion. */
  pace: number;
  pursedLip: boolean;
};

export type BreathingParams = {
  rr: number;
  vtL: number;
  tiS: number;
  teS: number;
  tTotS: number;
  tauS: number;
  frcL: number;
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
    hint: "Air leaves quickly, even when breathing speeds up.",
  },
  narrowed: {
    label: "Airway Narrowing (Air Trapping)",
    hint: "Small airways pinch on the way out, so air can get trapped.",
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

export function breathingParams(controls: BreathingControls): BreathingParams {
  const pace = clamp(controls.pace, 0, 1);
  const pursed = controls.pursedLip;
  const narrowed = controls.airway === "narrowed";

  const rr = pursed ? lerp(11, 14, pace) : lerp(13, 34, pace);
  const tTotS = 60 / rr;
  const ieExhaleShare = pursed ? 0.74 : lerp(0.64, 0.48, pace);
  const teS = tTotS * ieExhaleShare;
  const tiS = tTotS - teS;
  const vtL = pursed ? lerp(0.55, 0.75, pace) : lerp(0.5, 1.5, pace);

  let tauS: number;
  if (!narrowed) tauS = lerp(0.32, 0.4, pace);
  else if (pursed) tauS = 1.12;
  else tauS = lerp(1.75, 3.55, pace);

  return { rr, vtL, tiS, teS, tTotS, tauS, frcL: FRC_L, tlcL: TLC_L };
}

/** Steady leftover volume if every breath keeps the same timing. */
export function equilibriumEelv(params: BreathingParams, vtL = params.vtL) {
  const emptied = Math.exp(-params.teS / params.tauS);
  const trappedShare = emptied / Math.max(1e-6, 1 - emptied);
  const raw = params.frcL + vtL * trappedShare;
  return clamp(raw, params.frcL, params.tlcL - 0.28);
}

export function inspiratoryCapacity(eelvL: number, tlcL = TLC_L) {
  return Math.max(0, tlcL - eelvL);
}

export function explainBreathing(controls: BreathingControls, snapshot?: Pick<BreathSnapshot, "eelvL" | "icL">) {
  const ic = snapshot?.icL ?? inspiratoryCapacity(equilibriumEelv(breathingParams(controls)));
  const trappedHigh = (snapshot?.eelvL ?? FRC_L) > FRC_L + 0.7;

  if (controls.pursedLip) {
    return "Slowing down and breathing out through pursed lips keeps the small airways from pinching shut. Trapped air can leave, the leftover-air line falls, and room for a comfortable breath comes back.";
  }

  if (controls.airway === "healthy") {
    if (controls.pace < 0.2) {
      return "At rest, air flows in easily and leaves completely before the next breath. The lungs settle to a comfortable baseline, the diaphragm stays gently domed, and there is plenty of room to take a deeper breath.";
    }
    return "Healthy lungs empty quickly. Even when walking or climbing stairs makes breathing faster and deeper, air still leaves before the next breath starts, so the baseline stays low and there is room at the top.";
  }

  if (controls.pace < 0.2) {
    return "At rest, even narrowed airways usually have enough time to empty. Air leaves before the next breath, the diaphragm stays relaxed, and there is still headroom for a deeper breath.";
  }

  if (controls.pace < 0.75 && !trappedHigh) {
    return "When you start walking, breaths get faster and deeper. Narrowed small airways open on the way in, but they pinch on the way out, so the next breath can start before the last one has finished emptying.";
  }

  if (ic < 1.15 || controls.pace >= 0.75) {
    return "With heavier effort, leftover air stacks higher with each breath. The lungs feel over-full, the diaphragm is pushed down and flattened, and there is almost no room left at the top — it feels hard to get a deep breath.";
  }

  return "Leftover air is starting to stay in the lungs. Each faster breath begins a little higher than the last, so the room left to breathe in is shrinking even though the lungs are getting fuller.";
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
  private controls: BreathingControls;
  readonly history: VolumeSample[] = [];
  private readonly historyS: number;

  constructor(controls: BreathingControls, historyS = 14) {
    this.controls = { ...controls };
    this.params = breathingParams(controls);
    this.historyS = historyS;
    this.eelvL = equilibriumEelv(this.params);
    this.volumeL = this.eelvL;
    this.endInspL = Math.min(this.params.tlcL, this.eelvL + this.limitedVt());
    this.record();
    this.simulate(this.historyS);
  }

  setControls(controls: BreathingControls) {
    this.controls = { ...controls };
    this.params = breathingParams(controls);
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
    const hyper = clamp(trappedRiseL / (tlcL - FRC_L - 0.3), 0, 1);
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
    if (inspiring) return 0.96;
    if (this.controls.pursedLip) return lerp(0.78, 0.7, phaseProgress);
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
      this.volumeL = this.params.frcL + (this.endInspL - this.params.frcL) * emptied;
      this.volumeL = Math.max(this.params.frcL * 0.98, this.volumeL);
    }
  }

  private record() {
    this.history.push({ t: this.timeS, volumeL: this.volumeL, eelvL: this.eelvL });
    const cutoff = this.timeS - this.historyS;
    while (this.history.length > 2 && this.history[0]!.t < cutoff) this.history.shift();
  }
}
