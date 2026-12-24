import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AIRWAY_MODES,
  BreathEngine,
  FRC_L,
  INHALER_COPY,
  INHALER_SUPPORTS,
  RV_L,
  SCENARIO_COPY,
  SCENARIO_IDS,
  TLC_L,
  breathingParams,
  diaphragmFlatnessFor,
  equilibriumEelv,
  explainBreathing,
  inspiratoryCapacity,
  resolvedInhaler,
  scenarioFromControls,
  summaryForBreathing,
} from "../src/lib/patient-education/hyperinflation.ts";
import { EDUCATION_TOPICS } from "../src/lib/patient-education/ph.ts";

function settled(controls, seconds = 16) {
  return new BreathEngine(controls).simulate(seconds);
}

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
  assert.equal(TLC_L, 6);
  assert.equal(FRC_L, 2.4);
  assert.equal(RV_L, 1.2);
});

test("healthy lungs keep a realistic resting FRC and a slightly lower exertional baseline", () => {
  const rest = breathingParams({ airway: "healthy", pace: 0, pursedLip: false });
  const walk = breathingParams({ airway: "healthy", pace: 0.48, pursedLip: false });
  const heavy = breathingParams({ airway: "healthy", pace: 1, pursedLip: false });

  const restEelv = equilibriumEelv(rest);
  const walkEelv = equilibriumEelv(walk);
  const heavyEelv = equilibriumEelv(heavy);

  assert.ok(Math.abs(restEelv - 2.4) < 0.02, `healthy rest EELV ${restEelv}`);
  assert.ok(Math.abs(rest.vtL - 0.5) < 0.01, `healthy rest VT ${rest.vtL}`);
  assert.ok(Math.abs(inspiratoryCapacity(restEelv) - 3.6) < 0.02, `healthy rest IC ${inspiratoryCapacity(restEelv)}`);
  assert.ok(Math.abs(restEelv + rest.vtL - 2.9) < 0.03, `healthy rest end-inspiration ${restEelv + rest.vtL}`);

  assert.ok(walkEelv >= 2.1 && walkEelv <= 2.35, `healthy walk EELV ${walkEelv}`);
  assert.ok(walk.vtL >= 1.2 && walk.vtL <= 2.0, `healthy walk VT ${walk.vtL}`);
  assert.ok(inspiratoryCapacity(walkEelv) >= 3.65 && inspiratoryCapacity(walkEelv) <= 3.95);

  assert.ok(heavyEelv >= 2.1 && heavyEelv <= 2.3, `healthy heavy EELV ${heavyEelv}`);
  assert.ok(heavyEelv <= restEelv + 0.05, `healthy heavy EELV ${heavyEelv} vs rest ${restEelv}`);
  assert.ok(heavy.vtL >= 1.2 && heavy.vtL <= 2.0, `healthy heavy VT ${heavy.vtL}`);
  assert.ok(inspiratoryCapacity(heavyEelv) >= 3.7 && inspiratoryCapacity(heavyEelv) <= 3.95);
  assert.ok(heavyEelv > RV_L + 0.6, `healthy heavy EELV ${heavyEelv} stayed above RV`);
});

test("narrowed airways show modest rest hyperinflation and realistic dynamic trapping", () => {
  const rest = equilibriumEelv(breathingParams({ airway: "narrowed", pace: 0, pursedLip: false }));
  const walk = equilibriumEelv(breathingParams({ airway: "narrowed", pace: 0.48, pursedLip: false }));
  const heavyParams = breathingParams({ airway: "narrowed", pace: 1, pursedLip: false });
  const heavy = equilibriumEelv(heavyParams);

  assert.ok(rest >= 2.8 && rest <= 2.9, `rest EELV ${rest}`);
  assert.ok(inspiratoryCapacity(rest) >= 3.1 && inspiratoryCapacity(rest) <= 3.2, `rest IC ${inspiratoryCapacity(rest)}`);

  assert.ok(walk >= 3.3 && walk <= 3.4, `walking EELV ${walk}`);
  assert.ok(walk >= rest + 0.4 && walk <= rest + 0.55, `walking rise ${walk - rest}`);
  assert.ok(inspiratoryCapacity(walk) >= 2.6 && inspiratoryCapacity(walk) <= 2.7, `walk IC ${inspiratoryCapacity(walk)}`);

  assert.ok(heavy >= 3.9 && heavy <= 4.0, `heavy EELV ${heavy}`);
  assert.ok(heavy / TLC_L >= 0.65 && heavy / TLC_L <= 0.67, `heavy fill ${heavy / TLC_L}`);
  assert.ok(inspiratoryCapacity(heavy) >= 2.0 && inspiratoryCapacity(heavy) <= 2.1, `heavy IC ${inspiratoryCapacity(heavy)}`);
  assert.ok(heavyParams.vtL >= 1.3 && heavyParams.vtL <= 1.5, `heavy VT ${heavyParams.vtL}`);
  assert.ok(heavy < TLC_L - 1.8, `heavy EELV ${heavy} left realistic headroom`);
});

test("pursed-lip recovery lowers retained air toward the resting baseline", () => {
  const engine = new BreathEngine({ airway: "narrowed", pace: 0, pursedLip: false });
  engine.setControls({ airway: "narrowed", pace: 1, pursedLip: false });
  const stacked = engine.simulate(16);
  assert.ok(stacked.eelvL >= 3.9 && stacked.eelvL <= 4.05, `stacked EELV ${stacked.eelvL}`);
  assert.ok(stacked.icL >= 1.95 && stacked.icL <= 2.15, `stacked IC ${stacked.icL}`);
  assert.ok(stacked.diaphragmFlatness > 0.55);

  engine.setControls({ airway: "narrowed", pace: 0.12, pursedLip: true });
  const recovered = engine.simulate(16);
  assert.ok(recovered.eelvL < stacked.eelvL - 0.9, `recovered EELV ${recovered.eelvL}`);
  assert.ok(recovered.eelvL >= 2.7 && recovered.eelvL <= 2.9, `recovered EELV ${recovered.eelvL}`);
  assert.ok(recovered.eelvL >= FRC_L, `recovered EELV ${recovered.eelvL} stayed at or above resting FRC`);
  assert.ok(recovered.icL > 3.1);
  assert.ok(recovered.diaphragmFlatness < 0.4);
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
    assert.doesNotMatch(text, /\bFRC\b|\bRV\b/);
    assert.doesNotMatch(summary, /\bFRC\b|\bRV\b/);
  }
  assert.equal(
    scenarioFromControls({ airway: "narrowed", pace: 1, pursedLip: false }),
    "heavy",
  );
});

test("an inhaler empties narrowed airways faster and restores breathing room", () => {
  const restNone = equilibriumEelv(breathingParams({ airway: "narrowed", pace: 0, pursedLip: false, inhaler: "none" }));
  const restInhaler = equilibriumEelv(
    breathingParams({ airway: "narrowed", pace: 0, pursedLip: false, inhaler: "inhaler" }),
  );
  assert.ok(restInhaler >= 2.55 && restInhaler <= 2.65, `inhaler rest EELV ${restInhaler}`);
  assert.ok(restNone - restInhaler >= 0.2 && restNone - restInhaler <= 0.35, `rest inhaler drop ${restNone - restInhaler}`);

  const exertion = { airway: "narrowed", pace: 1, pursedLip: false };
  const none = breathingParams({ ...exertion, inhaler: "none" });
  const inhaler = breathingParams({ ...exertion, inhaler: "inhaler" });

  assert.ok(none.tauS > inhaler.tauS + 0.15, `tau none ${none.tauS} vs inhaler ${inhaler.tauS}`);

  const eelvNone = equilibriumEelv(none);
  const eelvInhaler = equilibriumEelv(inhaler);
  assert.ok(eelvInhaler >= 3.3 && eelvInhaler <= 3.4, `inhaler EELV ${eelvInhaler}`);
  assert.ok(eelvNone - eelvInhaler >= 0.4 && eelvNone - eelvInhaler <= 0.7, `inhaler drop ${eelvNone - eelvInhaler}`);

  const icNone = inspiratoryCapacity(eelvNone);
  const icInhaler = inspiratoryCapacity(eelvInhaler);
  assert.ok(icInhaler - icNone >= 0.4 && icInhaler - icNone <= 0.7, `inhaler IC gain ${icInhaler - icNone}`);
  assert.ok(icInhaler >= 2.6 && icInhaler <= 2.7, `inhaler IC ${icInhaler}`);
  assert.ok(diaphragmFlatnessFor(eelvNone) > 0.55, `heavy none flatness ${diaphragmFlatnessFor(eelvNone)}`);
  assert.ok(diaphragmFlatnessFor(eelvInhaler) < 0.55, `heavy inhaler flatness ${diaphragmFlatnessFor(eelvInhaler)}`);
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

  assert.ok(pursed < none - 0.9, `pursed EELV ${pursed} vs none ${none}`);
  assert.ok(inhaler < none - 0.4, `inhaler EELV ${inhaler} vs none ${none}`);
  assert.ok(both <= pursed + 1e-6, `both EELV ${both} vs pursed ${pursed}`);
  assert.ok(both <= inhaler + 1e-6, `both EELV ${both} vs inhaler ${inhaler}`);
  assert.ok(both >= FRC_L, `combined EELV ${both} stayed at or above resting FRC`);
  assert.ok(inspiratoryCapacity(both) >= inspiratoryCapacity(inhaler) - 1e-6);
  assert.ok(inspiratoryCapacity(both) > 3.3, `combined IC ${inspiratoryCapacity(both)}`);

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
  assert.ok(walkBoth < walkNone - 0.5, `walking both EELV ${walkBoth} vs none ${walkNone}`);
  assert.ok(walkBoth >= FRC_L, `walking both EELV ${walkBoth}`);
});

test("engine snapshots show wider expiratory opening and lower trapped air with an inhaler", () => {
  const none = new BreathEngine({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "none" });
  const inhaler = new BreathEngine({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "inhaler" });

  const snapNone = none.simulate(10);
  const snapInhaler = inhaler.simulate(10);

  assert.ok(snapNone.eelvL >= 3.9 && snapNone.eelvL <= 4.05, `none engine EELV ${snapNone.eelvL}`);
  assert.ok(snapInhaler.eelvL >= 3.28 && snapInhaler.eelvL <= 3.42, `inhaler engine EELV ${snapInhaler.eelvL}`);
  assert.ok(snapInhaler.eelvL < snapNone.eelvL - 0.4, `inhaler engine EELV ${snapInhaler.eelvL}`);
  assert.ok(snapInhaler.icL > snapNone.icL + 0.4);
  assert.ok(snapNone.diaphragmFlatness > 0.55);
  assert.ok(snapInhaler.diaphragmFlatness < snapNone.diaphragmFlatness);
  assert.ok(snapInhaler.diaphragmFlatness < 0.55);

  none.setControls({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "none" });
  inhaler.setControls({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "inhaler" });

  const expireNone = expireOpen(none);
  const expireInhaler = expireOpen(inhaler);
  assert.ok(expireInhaler > expireNone + 0.25, `inhaler open ${expireInhaler} vs none ${expireNone}`);
});

test("engine settled volumes match the teaching targets used by the lung fill", () => {
  const healthyRest = settled({ airway: "healthy", pace: 0, pursedLip: false });
  const narrowedRest = settled({ airway: "narrowed", pace: 0, pursedLip: false, inhaler: "none" });
  const heavyNone = settled({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "none" });
  const heavyInhaler = settled({ airway: "narrowed", pace: 1, pursedLip: false, inhaler: "inhaler" });

  assert.ok(Math.abs(healthyRest.eelvL / TLC_L - 0.4) < 0.02, `healthy rest fill ${healthyRest.eelvL / TLC_L}`);
  assert.ok(narrowedRest.eelvL / TLC_L >= 0.46 && narrowedRest.eelvL / TLC_L <= 0.49);
  assert.ok(heavyNone.eelvL / TLC_L >= 0.65 && heavyNone.eelvL / TLC_L <= 0.68);
  assert.ok(heavyInhaler.eelvL / TLC_L >= 0.54 && heavyInhaler.eelvL / TLC_L <= 0.58);
});

function expireOpen(engine) {
  let snap = engine.snapshot();
  for (let i = 0; i < 400; i += 1) {
    snap = engine.step(0.02);
    if (snap.phase === "expire" && snap.phaseProgress > 0.45) return snap.airwayOpen;
  }
  return snap.airwayOpen;
}
