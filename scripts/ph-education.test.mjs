import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ESC_ERS_2022,
  EXERTION_HEMODYNAMICS,
  FLOW_COPY,
  FLOW_DEMANDS,
  HEMODYNAMIC_DEFINITIONS,
  LANE_COUNT,
  MODE_COPY,
  MODE_HEMODYNAMICS,
  PH_MODES,
  CirculationEngine,
  calloutsFor,
  chamberRemodelFor,
  classifyHemodynamics,
  classifyMode,
  definitionForMode,
  explainCirculation,
  hemodynamicsFor,
  laneMorphologiesFor,
  laneMorphology,
  lanesFor,
  pvrFromPressures,
  rvWorkloadFor,
} from "../src/lib/patient-education/ph.ts";
import { EDUCATION_TOPICS } from "../src/lib/patient-education/ph.ts";

test("four patient-education PH modes and two flow demands are defined", () => {
  assert.deepEqual([...PH_MODES], ["normal", "precapillary", "postcapillary", "combined"]);
  assert.deepEqual([...FLOW_DEMANDS], ["rest", "exertion"]);
  for (const mode of PH_MODES) {
    assert.equal(MODE_COPY[mode].id, mode);
    assert.ok(MODE_COPY[mode].summary.length > 40);
    assert.ok(MODE_COPY[mode].analogy.length > 20);
    assert.match(MODE_COPY[mode].analogy, /lane|highway|exit|traffic/i);
  }
  for (const demand of FLOW_DEMANDS) {
    assert.ok(FLOW_COPY[demand].label.length > 4);
  }
});

test("patient-education hub lists pulmonary hypertension and dyspnea hyperinflation", () => {
  assert.deepEqual(
    EDUCATION_TOPICS.map((topic) => topic.slug),
    ["pulmonary-hypertension", "dyspnea-hyperinflation"],
  );
  assert.equal(EDUCATION_TOPICS[0]?.to, "/patient-education/pulmonary-hypertension");
});

test("2022 ESC/ERS thresholds match the published cut-points", () => {
  assert.equal(ESC_ERS_2022.mPapPhMmHg, 20);
  assert.equal(ESC_ERS_2022.pawpPostMmHg, 15);
  assert.equal(ESC_ERS_2022.pvrPreWu, 2);
  assert.equal(
    HEMODYNAMIC_DEFINITIONS.normal.rule,
    "mPAP ≤ 20 mmHg, PAWP ≤ 15 mmHg, PVR ≤ 2 WU",
  );
  assert.equal(
    HEMODYNAMIC_DEFINITIONS.precapillary.rule,
    "mPAP > 20 mmHg, PAWP ≤ 15 mmHg, PVR > 2 WU",
  );
  assert.equal(
    HEMODYNAMIC_DEFINITIONS.ipcph.rule,
    "mPAP > 20 mmHg, PAWP > 15 mmHg, PVR ≤ 2 WU",
  );
  assert.equal(
    HEMODYNAMIC_DEFINITIONS.cpcph.rule,
    "mPAP > 20 mmHg, PAWP > 15 mmHg, PVR > 2 WU",
  );
  assert.match(HEMODYNAMIC_DEFINITIONS.precapillary.groups ?? "", /Groups 1, 3, 4/);
  assert.match(HEMODYNAMIC_DEFINITIONS.ipcph.groups ?? "", /Group 2/);
});

test("mPAP of 20 mmHg is not pulmonary hypertension", () => {
  assert.equal(classifyHemodynamics({ mPap: 20, pawp: 10, pvr: 1.5 }), "normal");
  assert.equal(classifyHemodynamics({ mPap: 20, pawp: 22, pvr: 4 }), "normal");
  assert.equal(classifyHemodynamics({ mPap: 20.1, pawp: 10, pvr: 3 }), "precapillary");
});

test("PAWP of 15 mmHg stays pre-capillary when PVR is high", () => {
  assert.equal(classifyHemodynamics({ mPap: 32, pawp: 15, pvr: 4.2 }), "precapillary");
  assert.equal(classifyHemodynamics({ mPap: 32, pawp: 15.1, pvr: 1.6 }), "ipcph");
});

test("PVR of 2 WU does not mark a pre-capillary component", () => {
  assert.equal(classifyHemodynamics({ mPap: 28, pawp: 10, pvr: 2 }), "unclassified");
  assert.equal(classifyHemodynamics({ mPap: 28, pawp: 10, pvr: 2.1 }), "precapillary");
  assert.equal(classifyHemodynamics({ mPap: 34, pawp: 22, pvr: 2 }), "ipcph");
  assert.equal(classifyHemodynamics({ mPap: 34, pawp: 22, pvr: 2.1 }), "cpcph");
});

test("representative mode numbers classify to the matching 2022 ESC/ERS group", () => {
  assert.equal(classifyMode("normal"), "normal");
  assert.equal(classifyMode("precapillary"), "precapillary");
  assert.equal(classifyMode("postcapillary"), "ipcph");
  assert.equal(classifyMode("combined"), "cpcph");

  for (const mode of PH_MODES) {
    const hemo = MODE_HEMODYNAMICS[mode];
    const computed = pvrFromPressures(hemo.mPap, hemo.pawp, hemo.co);
    assert.ok(
      Math.abs(computed - hemo.pvr) < 0.15,
      `${mode} PVR ${hemo.pvr} vs computed ${computed.toFixed(2)}`,
    );
    assert.equal(classifyHemodynamics(hemo), MODE_COPY[mode].classification);
    assert.equal(definitionForMode(mode).rule, HEMODYNAMIC_DEFINITIONS[MODE_COPY[mode].classification].rule);
  }
});

test("normal and PH modes keep the expected pressure pattern", () => {
  const normal = MODE_HEMODYNAMICS.normal;
  assert.ok(normal.mPap <= 20 && normal.pawp <= 15 && normal.pvr <= 2);

  const pre = MODE_HEMODYNAMICS.precapillary;
  assert.ok(pre.mPap > 20 && pre.pawp <= 15 && pre.pvr > 2);

  const post = MODE_HEMODYNAMICS.postcapillary;
  assert.ok(post.mPap > 20 && post.pawp > 15 && post.pvr <= 2);

  const combined = MODE_HEMODYNAMICS.combined;
  assert.ok(combined.mPap > 20 && combined.pawp > 15 && combined.pvr > 2);
});

test("five lung vessel lanes narrow, close, or back up in the matching pattern", () => {
  const normal = lanesFor("normal");
  const pre = lanesFor("precapillary");
  const post = lanesFor("postcapillary");
  const combined = lanesFor("combined");

  assert.equal(normal.length, LANE_COUNT);
  assert.ok(normal.every((lane) => lane.state === "open" && lane.congestion < 0.2));

  assert.ok(pre.filter((lane) => lane.state === "closed").length >= 2);
  assert.ok(pre.filter((lane) => lane.state === "narrowed").length >= 1);
  assert.ok(pre.some((lane) => lane.state === "open"));
  assert.ok(pre.every((lane) => lane.congestion < 0.25));

  assert.ok(post.every((lane) => lane.state === "open"));
  assert.ok(post.every((lane) => lane.congestion > 0.5));

  assert.ok(combined.filter((lane) => lane.state !== "open").length >= 3);
  assert.ok(combined.some((lane) => lane.congestion > 0.5));
});

test("exertion raises lung-vessel pressure more when lanes are narrowed or the exit is backed up", () => {
  const normalRest = hemodynamicsFor("normal", 0);
  const normalExertion = hemodynamicsFor("normal", 1);
  const preRest = hemodynamicsFor("precapillary", 0);
  const preExertion = hemodynamicsFor("precapillary", 1);
  const postExertion = hemodynamicsFor("postcapillary", 1);
  const combinedExertion = hemodynamicsFor("combined", 1);

  assert.ok(normalExertion.co > normalRest.co + 2);
  assert.ok(normalExertion.mPap <= 20);
  assert.ok(preExertion.mPap > preRest.mPap + 8);
  assert.ok(preExertion.mPap - preRest.mPap > normalExertion.mPap - normalRest.mPap);
  assert.ok(preExertion.co - preRest.co < normalExertion.co - normalRest.co);
  assert.ok(postExertion.pawp > MODE_HEMODYNAMICS.postcapillary.pawp);
  assert.ok(combinedExertion.mPap > preExertion.mPap);
  assert.ok(combinedExertion.mPap >= postExertion.mPap);

  for (const mode of PH_MODES) {
    const hemo = hemodynamicsFor(mode, 1);
    const computed = pvrFromPressures(hemo.mPap, hemo.pawp, hemo.co);
    assert.ok(Math.abs(computed - hemo.pvr) < 0.05, `${mode} exertion PVR mismatch`);
    assert.ok(Math.abs(EXERTION_HEMODYNAMICS[mode].mPap - hemo.mPap) < 0.01);
  }
});

test("right-heart workload is highest in combined PH and rises with exertion", () => {
  const normal = rvWorkloadFor(MODE_HEMODYNAMICS.normal);
  const pre = rvWorkloadFor(MODE_HEMODYNAMICS.precapillary);
  const combined = rvWorkloadFor(MODE_HEMODYNAMICS.combined);
  const combinedExertion = rvWorkloadFor(hemodynamicsFor("combined", 1));

  assert.ok(normal < 0.28);
  assert.ok(pre > normal);
  assert.ok(combined > pre);
  assert.ok(combinedExertion > combined);
});

test("capillary morphology distinguishes open, narrowed, closed, and backed-up lanes", () => {
  const open = laneMorphology(lanesFor("normal")[0]);
  const narrowed = laneMorphology(lanesFor("precapillary").find((lane) => lane.state === "narrowed"));
  const closed = laneMorphology(lanesFor("precapillary").find((lane) => lane.state === "closed"));
  const backed = laneMorphology(lanesFor("postcapillary")[0]);
  const combined = laneMorphologiesFor("combined");

  assert.equal(open.kind, "open");
  assert.ok(Math.abs(open.midLumenWidth - open.lumenWidth) < 0.05);
  assert.ok(Math.abs(open.midWallThickness - open.wallThickness) < 0.05);
  assert.ok(open.flowDotRadius > 2.8);
  assert.equal(open.flowSpeedScale, 1);

  assert.equal(narrowed?.kind, "narrowed");
  assert.ok(narrowed.midWallThickness > narrowed.wallThickness + 1.5);
  assert.ok(narrowed.midLumenWidth < narrowed.lumenWidth - 2);
  assert.ok(narrowed.midLumenWidth < open.midLumenWidth - 3);
  assert.ok(narrowed.flowDotRadius < open.flowDotRadius);
  assert.ok(narrowed.flowSpeedScale < open.flowSpeedScale);

  assert.equal(closed?.kind, "closed");
  assert.ok(closed.midWallThickness > closed.wallThickness + 2);
  assert.ok(closed.midLumenWidth < 1);
  assert.equal(closed.flowDotRadius, 0);
  assert.equal(closed.flowSpeedScale, 0);

  assert.equal(backed.kind, "backed-up");
  assert.ok(backed.lumenWidth > open.lumenWidth);
  assert.ok(backed.midLumenWidth > open.midLumenWidth);
  assert.ok(backed.distension > 0.5);
  assert.ok(backed.flowSpeedScale < open.flowSpeedScale);
  assert.ok(backed.midLumenWidth > narrowed.midLumenWidth + 4);

  assert.ok(combined.some((lane) => lane.kind === "narrowed" || lane.kind === "closed"));
  assert.ok(combined.some((lane) => lane.kind === "backed-up" || lane.distension > 0.5));
});

test("chamber remodeling enlarges the strained chambers and squeezes the LV in pre-capillary PH", () => {
  const normal = chamberRemodelFor("normal", 0);
  const pre = chamberRemodelFor("precapillary", 0);
  const post = chamberRemodelFor("postcapillary", 0);
  const combined = chamberRemodelFor("combined", 0);
  const preExertion = chamberRemodelFor("precapillary", 1);
  const postExertion = chamberRemodelFor("postcapillary", 1);

  assert.equal(normal.cue, "Chambers balanced");
  assert.ok(Math.abs(normal.ra.scale - 1) < 0.01);
  assert.ok(Math.abs(normal.rv.scale - 1) < 0.01);
  assert.ok(Math.abs(normal.la.scale - 1) < 0.01);
  assert.ok(Math.abs(normal.lv.scale - 1) < 0.01);
  assert.equal(normal.septumBow, 0);

  assert.equal(pre.cue, "RV enlarged, LV squeezed");
  assert.ok(pre.rv.scale > normal.rv.scale + 0.2);
  assert.ok(pre.ra.scale > normal.ra.scale);
  assert.ok(pre.rv.wall > normal.rv.wall + 1);
  assert.ok(pre.lv.scale < 0.85);
  assert.ok(pre.la.scale <= 1);
  assert.ok(pre.septumBow > 10);

  assert.equal(post.cue, "LA enlarged, left side stiff");
  assert.ok(post.la.scale > normal.la.scale + 0.25);
  assert.ok(post.lv.wall > normal.lv.wall + 0.8);
  assert.ok(post.rv.scale > normal.rv.scale);
  assert.ok(post.la.scale > post.rv.scale);

  assert.equal(combined.cue, "RV & LA enlarged");
  assert.ok(combined.rv.scale > 1.2);
  assert.ok(combined.la.scale > 1.2);
  assert.ok(combined.ra.scale > normal.ra.scale);
  assert.ok(combined.rv.wall > normal.rv.wall + 1);

  assert.ok(preExertion.rv.scale > pre.rv.scale);
  assert.ok(preExertion.lv.scale < pre.lv.scale);
  assert.ok(preExertion.septumBow > pre.septumBow);
  assert.ok(postExertion.la.scale > post.la.scale);

  const combinedExertion = chamberRemodelFor("combined", 1);
  const normalExertion = chamberRemodelFor("normal", 1);

  // Rest baselines stay put; exertion growth is large enough to see on a phone.
  assert.ok(Math.abs(pre.rv.scale - 1.28) < 0.001);
  assert.ok(Math.abs(post.la.scale - 1.32) < 0.001);
  assert.ok(Math.abs(combined.rv.scale - 1.3) < 0.001);
  assert.ok(Math.abs(combined.la.scale - 1.3) < 0.001);

  assert.ok(preExertion.rv.scale - pre.rv.scale >= 0.16);
  assert.ok(preExertion.ra.scale - pre.ra.scale >= 0.1);
  assert.ok(postExertion.la.scale - post.la.scale >= 0.15);
  assert.ok(combinedExertion.rv.scale - combined.rv.scale >= 0.16);
  assert.ok(combinedExertion.la.scale - combined.la.scale >= 0.15);
  assert.ok(combinedExertion.lv.scale < combined.lv.scale);
  assert.ok(normalExertion.rv.scale - normal.rv.scale >= 0.04);
  assert.ok(normalExertion.rv.scale < 1.08);
  assert.ok(combinedExertion.rv.scale < 1.55);
  assert.ok(combinedExertion.la.scale < 1.52);

  const snapshot = new CirculationEngine({ mode: "precapillary", demand: 0 }).snapshot();
  assert.equal(snapshot.chamberRemodel.cue, pre.cue);
  assert.equal(snapshot.laneMorphologies.length, LANE_COUNT);
  assert.ok(snapshot.laneMorphologies.some((lane) => lane.kind === "narrowed"));
  assert.match(calloutsFor({ mode: "precapillary", demand: 0 }, snapshot).heart, /enlarges|squeezes/i);
  assert.match(calloutsFor({ mode: "postcapillary", demand: 0 }).heart, /left atrium enlarges/i);
  assert.match(calloutsFor({ mode: "combined", demand: 0 }).heart, /both enlarge/i);
  assert.match(calloutsFor({ mode: "normal", demand: 0 }).heart, /balanced/i);
});

test("plain-language explanations and callouts stay patient-facing", () => {
  const samples = [
    { mode: "normal", demand: 0 },
    { mode: "normal", demand: 1 },
    { mode: "precapillary", demand: 0 },
    { mode: "precapillary", demand: 1 },
    { mode: "postcapillary", demand: 0 },
    { mode: "combined", demand: 1 },
  ];
  for (const controls of samples) {
    const engine = new CirculationEngine(controls);
    const snapshot = engine.snapshot();
    const text = explainCirculation(controls, snapshot);
    const callouts = calloutsFor(controls, snapshot);
    assert.ok(text.length > 60, text);
    assert.doesNotMatch(text, /TODO|lorem|FIXME/i);
    assert.ok(callouts.vessels.length > 30);
    assert.ok(callouts.breath.length > 30);
    assert.ok(callouts.heart.length > 30);
    assert.equal(snapshot.lanes.length, LANE_COUNT);
    engine.step(0.05);
    assert.ok(engine.snapshot().timeS > 0);
  }
});
