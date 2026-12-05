export type Difficulty = "intro" | "intermediate" | "advanced";
export type Outcome = "playing" | "success" | "fail";
export type VitalTone = "ok" | "warn" | "crit" | "neutral";

export type RhcPhenotype =
  | "hypovolemic"
  | "cardiogenic"
  | "distributive"
  | "obstructive"
  | "ph"
  | "technical"
  | "mixed"
  | "highoutput";

export interface VitalDef {
  key: string;
  label: string;
  unit?: string;
  decimals?: number;
  tone?: (v: number, state: RhcState) => VitalTone;
  group?: "pressures" | "flows" | "calculated";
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
  state: RhcState,
  actionId: string,
  value?: number,
) => Partial<RhcState> | null;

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

export interface RhcCase {
  id: string;
  title: string;
  stem: string;
  difficulty: Difficulty;
  durationMin: number;
  phenotype: RhcPhenotype;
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

export interface RhcState {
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
  history: Array<{ t: number; map: number; co: number; pcwp: number; lactate: number }>;
}

export interface TrendPoint {
  t: number;
  map: number;
  co: number;
  pcwp: number;
  lactate: number;
}
