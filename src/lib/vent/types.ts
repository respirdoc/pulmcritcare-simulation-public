export type Difficulty = "intro" | "intermediate" | "advanced";
export type Outcome = "playing" | "success" | "fail";
export type VitalTone = "ok" | "warn" | "crit" | "neutral";
export type VentMode = "VC" | "PC" | "PSV" | "SIMV";

export interface VitalDef {
  key: string;
  label: string;
  unit?: string;
  decimals?: number;
  tone?: (v: number, state: VentState) => VitalTone;
  group?: "patient" | "vent" | "gas" | "mech";
}

export interface ActionDef {
  id: string;
  label: string;
  group: string;
  kind: "button" | "step";
  hint?: string;
  emergency?: boolean;
}

export type EffectFn = (
  state: VentState,
  actionId: string,
  value?: number,
) => Partial<VentState> | null;

export interface GoalCheck {
  key: string;
  op: "gte" | "lte" | "eq" | "between" | "false" | "true";
  value?: number;
  value2?: number;
  label: string;
}

export interface CaseGoals {
  checks: GoalCheck[];
  failChecks?: GoalCheck[];
}

export interface VentCase {
  id: string;
  title: string;
  stem: string;
  difficulty: Difficulty;
  durationMin: number;
  mode: VentMode;
  initial: Record<string, number | boolean | string>;
  help: [string, string, string];
  goals: CaseGoals;
  debrief: {
    diagnosis: string;
    teaching: string[];
    keys: string[];
  };
  onAction?: EffectFn;
  harmfulActions?: string[];
  preferredActions?: string[];
  guided: {
    assess: { prompt: string; choices: string[]; answer: number };
    intervene: { prompt: string; choices: string[]; answer: number };
    synthesize: { prompt: string; choices: string[]; answer: number };
  };
}

export interface VentTrendPoint {
  t: number;
  spo2: number;
  map: number;
  pip: number;
  pplat: number;
  paco2: number;
}

export interface VentState {
  values: Record<string, number>;
  flags: Record<string, boolean>;
  text: Record<string, string>;
  alarms: string[];
  log: string[];
  helpLevel: number;
  outcome: Outcome;
  tick: number;
  score: number;
  actionsTaken: string[];
  timeSec: number;
  history: VentTrendPoint[];
  instabilitySec: number;
  arrested: boolean;
  arrestReason: string;
}

export type WaveKind =
  | "vc_normal"
  | "pc_normal"
  | "psv_normal"
  | "high_raw"
  | "low_crs"
  | "autopeep"
  | "leak"
  | "flow_starve"
  | "double_trigger"
  | "auto_trigger"
  | "missed_trigger"
  | "reverse_trigger"
  | "beaking"
  | "cardiogenic"
  | "bpf";
