import {
  applyAction,
  cases,
  completeGuided,
  createInitialState,
  evaluateGoals,
} from "../src/lib/sim/index.ts";

const ids = [
  "ecmo-08",
  "ecmo-18",
  "ecmo-22",
  "ecmo-23",
  "ecmo-24",
  "ecmo-25",
  "ecmo-26",
  "ecmo-27",
  "ecmo-28",
  "ecmo-29",
  "ecmo-30",
];

for (const id of ids) {
  const c = cases.find((x) => x.id === id);
  if (!c) {
    console.log(id, "MISSING");
    continue;
  }
  let s = createInitialState(c);
  const start = {
    spo2: s.values.spo2?.toFixed(0),
    upper: s.values.spo2Upper?.toFixed(0),
    map: s.values.map?.toFixed(0),
    qArt: s.values.qArt?.toFixed(2),
    qVen: s.values.qVen?.toFixed(2),
    recirc: s.values.recircPct?.toFixed(1),
    pven: s.values.pven?.toFixed(0),
    gate: s.values.gateVen?.toFixed(0),
  };
  s = completeGuided(c, s);
  const ev = evaluateGoals(s, c.goals);
  console.log(
    id,
    c.config ?? c.mode,
    "start",
    JSON.stringify(start),
    "→",
    s.outcome,
    "goals",
    ev.success,
    "spo2",
    s.values.spo2?.toFixed(1),
    "upper",
    s.values.spo2Upper?.toFixed(1),
    "map",
    s.values.map?.toFixed(1),
    "qA",
    s.values.qArt?.toFixed(2),
    "qV",
    s.values.qVen?.toFixed(2),
    "recirc",
    s.values.recircPct?.toFixed(1),
    "pven",
    s.values.pven?.toFixed(0),
    "rpm",
    s.values.rpm,
    "flags",
    Object.entries(s.flags)
      .filter(([, v]) => v)
      .map(([k]) => k)
      .join(","),
  );
}

// Case 28: convert without recruit should NOT meet upper sat
{
  const c = cases.find((x) => x.id === "ecmo-28")!;
  let s = createInitialState(c);
  s = applyAction(c, s, "vav_config");
  const ev = evaluateGoals(s, c.goals);
  console.log(
    "28 convert-only",
    s.outcome,
    "success?",
    ev.success,
    "upper",
    s.values.spo2Upper?.toFixed(1),
    "qA",
    s.values.qArt?.toFixed(2),
    "qV",
    s.values.qVen?.toFixed(2),
  );
}

// Case 30: convert without clamp should NOT meet qArt
{
  const c = cases.find((x) => x.id === "ecmo-30")!;
  let s = createInitialState(c);
  s = applyAction(c, s, "vva_config");
  const ev = evaluateGoals(s, c.goals);
  console.log(
    "30 convert-only",
    s.outcome,
    "success?",
    ev.success,
    "map",
    s.values.map?.toFixed(1),
    "qA",
    s.values.qArt?.toFixed(2),
    "qV",
    s.values.qVen?.toFixed(2),
    "gate",
    s.values.gateVen,
  );
}

console.log("library", cases.length, "cases");
