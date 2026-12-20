export * from "./types";
export * from "./engine";
export * from "./cases";
export * from "./actions";
export * from "./physiology";
export * from "./scenarios";
export * from "./waves";
export * from "./mechanics";
export * from "./sweep";
export * from "./sandbox";

export function modeName(mode: string) {
  if (mode === "PC") return "PC";
  if (mode === "PSV") return "PS/CPAP";
  if (mode === "SIMV") return "SIMV (VC) + PS";
  return "VC";
}

export function difficultyLabel(d: string) {
  return d;
}
