export type Difficulty = "intro" | "intermediate" | "advanced";
export type Outcome = "playing" | "success" | "fail";
export type VitalTone = "ok" | "warn" | "crit" | "neutral";
export type ImpellaMode = "CP" | "5.5" | "RP" | "ecmella";

export interface VitalDef {
  key: string;
  label: string;
  unit?: string;
  decimals?: number;
  tone?: (v: number, state: ImpellaState) => VitalTone;
  group?: "patient" | "device" | "heme";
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
  state: ImpellaState,
  actionId: string,
  value?: number,
) => Partial<ImpellaState> | null;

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

export interface ImpellaCase {
  id: string;
  title: string;
  stem: string;
  difficulty: Difficulty;
  durationMin: number;
  mode: ImpellaMode;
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

export interface ImpellaTrendPoint {
  t: number;
  map: number;
  flow: number;
  lactate: number;
  plevel: number;
}

export interface ImpellaState {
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
  history: ImpellaTrendPoint[];
  instabilitySec: number;
  arrested: boolean;
  arrestReason: string;
}

export interface TrendPoint {
  t: number;
  map: number;
  flow: number;
  lactate: number;
  plevel: number;
}
