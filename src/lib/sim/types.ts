export type Difficulty = "intro" | "intermediate" | "advanced";
export type Outcome = "playing" | "success" | "fail";
export type VitalTone = "ok" | "warn" | "crit" | "neutral";
export type ArrestRhythm = "sinus" | "pea" | "vf" | "asystole";

export interface VitalDef {
  key: string;
  label: string;
  unit?: string;
  decimals?: number;
  tone?: (v: number, state: SimState) => VitalTone;
  group?: "patient" | "circuit" | "gas";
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
  state: SimState,
  actionId: string,
  value?: number,
) => Partial<SimState> | null;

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

export interface SimCase {
  id: string;
  title: string;
  stem: string;
  difficulty: Difficulty;
  durationMin: number;
  mode: "VV" | "VA";
  config?: "standard" | "avalon" | "vav" | "vva";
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

export interface SimState {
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
  recircFrac: number;
  history: Array<{ t: number; spo2: number; map: number; flow: number; lactate: number }>;
  instabilitySec: number;
  arrested: boolean;
  arrestRhythm: ArrestRhythm;
  arrestReason: string;
  arrestForSec: number;
}

export interface TrendPoint {
  t: number;
  spo2: number;
  map: number;
  flow: number;
  lactate: number;
}
