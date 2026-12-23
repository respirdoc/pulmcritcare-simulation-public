import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AIRWAY_MODES,
  BreathEngine,
  FRC_L,
  SCENARIO_COPY,
  SCENARIO_IDS,
  TLC_L,
  breathingParams,
  equilibriumEelv,
  explainBreathing,
  inspiratoryCapacity,
  scenarioFromControls,
} from "../src/lib/patient-education/hyperinflation.ts";
import { EDUCATION_TOPICS } from "../src/lib/patient-education/ph.ts";

test("patient-education hub lists pulmonary hypertension and dyspnea hyperinflation", () => {
  assert.deepEqual(
    EDUCATION_TOPICS.map((topic) => topic.slug),
    ["pulmonary-hypertension", "dyspnea-hyperinflation"],
  );
  assert.equal(EDUCATION_TOPICS[1]?.to, "/patient-education/dyspnea-hyperinflation");
});

test("four bedside scenarios and two airway modes are defined", () => {
  assert.deepEqual([...SCENARIO_IDS], ["rest", "walking", "heavy", "recovery"]);
  assert.deepEqual([...AIRWAY_MODES], ["healthy", "narrowed"]);
  for (const id of SCENARIO_IDS) {
    assert.ok(SCENARIO_COPY[id].label.length > 4);
  }
});

test("healthy lungs still empty near the resting baseline during heavy exertion", () => {
  const params = breathingParams({ airway: "healthy", pace: 1, pursedLip: false });
  const eelv = equilibriumEelv(params);
  assert.ok(eelv < FRC_L + 0.4, `healthy heavy EELV ${eelv}`);
  assert.ok(inspiratoryCapacity(eelv) > 3);
});

test("narrowed airways trap more air as breathing pace rises", () => {
  const rest = equilibriumEelv(breathingParams({ airway: "narrowed", pace: 0, pursedLip: false }));
  const walk = equilibriumEelv(breathingParams({ airway: "narrowed", pace: 0.48, pursedLip: false }));
  const heavy = equilibriumEelv(breathingParams({ airway: "narrowed", pace: 1, pursedLip: false }));

  assert.ok(rest < FRC_L + 0.3, `rest EELV ${rest}`);
  assert.ok(walk > rest + 0.6, `walking EELV ${walk} vs rest ${rest}`);
  assert.ok(heavy > walk + 0.8, `heavy EELV ${heavy} vs walking ${walk}`);
  assert.ok(inspiratoryCapacity(heavy) < 1.1, `heavy IC ${inspiratoryCapacity(heavy)}`);
  assert.ok(heavy < TLC_L);
});

test("pursed-lip recovery lowers retained air after heavy trapping", () => {
  const engine = new BreathEngine({ airway: "narrowed", pace: 0, pursedLip: false });
  engine.setControls({ airway: "narrowed", pace: 1, pursedLip: false });
  const stacked = engine.simulate(16);
  assert.ok(stacked.eelvL > 4.6, `stacked EELV ${stacked.eelvL}`);
  assert.ok(stacked.icL < 1.2, `stacked IC ${stacked.icL}`);
  assert.ok(stacked.diaphragmFlatness > 0.55);

  engine.setControls({ airway: "narrowed", pace: 0.12, pursedLip: true });
  const recovered = engine.simulate(16);
  assert.ok(recovered.eelvL < stacked.eelvL - 1.5, `recovered EELV ${recovered.eelvL}`);
  assert.ok(recovered.icL > 3);
});

test("plain-language explanations stay patient-facing", () => {
  const samples = [
    { airway: "narrowed", pace: 0, pursedLip: false },
    { airway: "narrowed", pace: 0.48, pursedLip: false },
    { airway: "narrowed", pace: 1, pursedLip: false },
    { airway: "narrowed", pace: 0.12, pursedLip: true },
    { airway: "healthy", pace: 1, pursedLip: false },
  ];
  for (const controls of samples) {
    const text = explainBreathing(controls);
    assert.ok(text.length > 60, text);
    assert.doesNotMatch(text, /TODO|lorem|FIXME/i);
  }
  assert.equal(
    scenarioFromControls({ airway: "narrowed", pace: 1, pursedLip: false }),
    "heavy",
  );
});
