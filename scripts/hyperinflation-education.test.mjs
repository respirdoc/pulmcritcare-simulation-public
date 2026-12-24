import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AIRWAY_MODES,
  BreathEngine,
  FRC_L,
  INHALER_COPY,
  INHALER_SUPPORTS,
  SCENARIO_COPY,
  SCENARIO_IDS,
  TLC_L,
  breathingParams,
  equilibriumEelv,
  explainBreathing,
  inspiratoryCapacity,
  resolvedInhaler,
  scenarioFromControls,
  summaryForBreathing,
} from "../src/lib/patient-education/hyperinflation.ts";
import { EDUCATION_TOPICS } from "../src/lib/patient-education/ph.ts";

test("patient-education hub lists pulmonary hypertension and dyspnea hyperinflation", () => {
  assert.deepEqual(
    EDUCATION_TOPICS.map((topic) => topic.slug),
    ["pulmonary-hypertension", "dyspnea-hyperinflation"],
  );
  assert.equal(EDUCATION_TOPICS[1]?.to, "/patient-education/dyspnea-hyperinflation");
});

test("four bedside scenarios, two airway modes, and two inhaler supports are defined", () => {
  assert.deepEqual([...SCENARIO_IDS], ["rest", "walking", "heavy", "recovery"]);
  assert.deepEqual([...AIRWAY_MODES], ["healthy", "narrowed"]);
  assert.deepEqual([...INHALER_SUPPORTS], ["none", "inhaler"]);
  for (const id of SCENARIO_IDS) {
    assert.ok(SCENARIO_COPY[id].label.length > 4);
  }
  for (const id of INHALER_SUPPORTS) {
    assert.ok(INHALER_COPY[id].label.length > 4);
    assert.ok(INHALER_COPY[id].hint.length > 20);
    assert.doesNotMatch(INHALER_COPY[id].label, /rescue|maintenance/i);
    assert.doesNotMatch(INHALER_COPY[id].hint, /rescue|maintenance/i);
  }
  assert.equal(resolvedInhaler({ airway: "healthy", pace: 1, pursedLip: false, inhaler: "inhaler" }), "none");
  assert.equal(
    resolvedInhaler({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "inhaler" }),
    "inhaler",
  );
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
    { airway: "narrowed", pace: 1, pursedLip: false, inhaler: "inhaler" },
    { airway: "narrowed", pace: 0.48, pursedLip: true, inhaler: "inhaler" },
  ];
  for (const controls of samples) {
    const text = explainBreathing(controls);
    const summary = summaryForBreathing(controls);
    assert.ok(text.length > 60, text);
    assert.ok(summary.length > 40, summary);
    assert.doesNotMatch(text, /TODO|lorem|FIXME|albuterol|ventolin|advair|symbicort|spiriva|rescue|maintenance/i);
    assert.doesNotMatch(
      summary,
      /TODO|lorem|FIXME|albuterol|ventolin|advair|symbicort|spiriva|rescue|maintenance|mg|puff/i,
    );
  }
  assert.equal(
    scenarioFromControls({ airway: "narrowed", pace: 1, pursedLip: false }),
    "heavy",
  );
});

test("an inhaler empties narrowed airways faster and restores breathing room", () => {
  const exertion = { airway: "narrowed", pace: 1, pursedLip: false };
  const none = breathingParams({ ...exertion, inhaler: "none" });
  const inhaler = breathingParams({ ...exertion, inhaler: "inhaler" });

  assert.ok(none.tauS > inhaler.tauS + 1.5, `tau none ${none.tauS} vs inhaler ${inhaler.tauS}`);

  const eelvNone = equilibriumEelv(none);
  const eelvInhaler = equilibriumEelv(inhaler);
  assert.ok(eelvInhaler < eelvNone - 1.2, `inhaler EELV ${eelvInhaler} vs none ${eelvNone}`);

  const icNone = inspiratoryCapacity(eelvNone);
  const icInhaler = inspiratoryCapacity(eelvInhaler);
  assert.ok(icInhaler > icNone + 1.2, `inhaler IC ${icInhaler} vs none ${icNone}`);
  assert.ok(icInhaler > 2.2, `inhaler IC ${icInhaler}`);
});

test("inhaler support composes with pursed-lip breathing for the widest breathing room", () => {
  const none = equilibriumEelv(breathingParams({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "none" }));
  const pursed = equilibriumEelv(breathingParams({ airway: "narrowed", pace: 1, pursedLip: true, inhaler: "none" }));
  const inhaler = equilibriumEelv(
    breathingParams({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "inhaler" }),
  );
  const both = equilibriumEelv(
    breathingParams({ airway: "narrowed", pace: 1, pursedLip: true, inhaler: "inhaler" }),
  );

  assert.ok(pursed < none - 1.2, `pursed EELV ${pursed} vs none ${none}`);
  assert.ok(inhaler < none - 1.2, `inhaler EELV ${inhaler} vs none ${none}`);
  assert.ok(both <= pursed + 1e-6, `both EELV ${both} vs pursed ${pursed}`);
  assert.ok(both <= inhaler + 1e-6, `both EELV ${both} vs inhaler ${inhaler}`);
  assert.ok(inspiratoryCapacity(both) >= inspiratoryCapacity(inhaler) - 1e-6);
  assert.ok(inspiratoryCapacity(both) > 3.2, `combined IC ${inspiratoryCapacity(both)}`);

  const walkNone = equilibriumEelv(
    breathingParams({ airway: "narrowed", pace: 0.48, pursedLip: false, inhaler: "none" }),
  );
  const walkPursed = equilibriumEelv(
    breathingParams({ airway: "narrowed", pace: 0.48, pursedLip: true, inhaler: "none" }),
  );
  const walkBoth = equilibriumEelv(
    breathingParams({ airway: "narrowed", pace: 0.48, pursedLip: true, inhaler: "inhaler" }),
  );
  assert.ok(walkBoth < walkPursed, `walking both EELV ${walkBoth} vs pursed ${walkPursed}`);
  assert.ok(walkBoth < walkNone - 0.8, `walking both EELV ${walkBoth} vs none ${walkNone}`);
});

test("engine snapshots show wider expiratory opening and lower trapped air with an inhaler", () => {
  const none = new BreathEngine({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "none" });
  const inhaler = new BreathEngine({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "inhaler" });

  const snapNone = none.simulate(10);
  const snapInhaler = inhaler.simulate(10);

  assert.ok(snapInhaler.eelvL < snapNone.eelvL - 0.9, `inhaler engine EELV ${snapInhaler.eelvL}`);
  assert.ok(snapInhaler.icL > snapNone.icL + 0.9);
  assert.ok(snapInhaler.diaphragmFlatness < snapNone.diaphragmFlatness);

  none.setControls({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "none" });
  inhaler.setControls({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "inhaler" });

  const expireNone = expireOpen(none);
  const expireInhaler = expireOpen(inhaler);
  assert.ok(expireInhaler > expireNone + 0.25, `inhaler open ${expireInhaler} vs none ${expireNone}`);
});

function expireOpen(engine) {
  let snap = engine.snapshot();
  for (let i = 0; i < 400; i += 1) {
    snap = engine.step(0.02);
    if (snap.phase === "expire" && snap.phaseProgress > 0.45) return snap.airwayOpen;
  }
  return snap.airwayOpen;
}
