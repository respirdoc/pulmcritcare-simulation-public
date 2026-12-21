import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CIRCUIT_SEGMENTS,
  ESC_ERS_2022,
  HEMODYNAMIC_DEFINITIONS,
  MODE_COPY,
  MODE_HEMODYNAMICS,
  PH_MODES,
  classifyHemodynamics,
  classifyMode,
  definitionForMode,
  modeVisual,
  pvrFromPressures,
  segmentExplanation,
} from "../src/lib/patient-education/ph.ts";

test("four patient-education PH modes are defined", () => {
  assert.deepEqual([...PH_MODES], ["normal", "precapillary", "postcapillary", "combined"]);
  for (const mode of PH_MODES) {
    assert.equal(MODE_COPY[mode].id, mode);
    assert.ok(MODE_COPY[mode].summary.length > 40);
    assert.ok(MODE_COPY[mode].analogy.length > 20);
  }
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

test("each mode explains every circuit segment in plain English", () => {
  for (const mode of PH_MODES) {
    for (const segment of CIRCUIT_SEGMENTS) {
      const text = segmentExplanation(mode, segment);
      assert.ok(text.length > 40, `${mode} ${segment} explanation too short`);
      assert.doesNotMatch(text, /TODO|lorem|FIXME/i);
    }
  }
});

test("mode visuals narrow arterioles or congest veins in the matching pattern", () => {
  const normal = modeVisual("normal");
  const pre = modeVisual("precapillary");
  const post = modeVisual("postcapillary");
  const combined = modeVisual("combined");

  assert.ok(pre.arterioleLumen < normal.arterioleLumen);
  assert.ok(pre.arterioleWall > normal.arterioleWall);
  assert.equal(pre.leftHeartStiffness, 0);
  assert.ok(pre.segments["pulmonary-artery"].pressure > pre.segments["left-heart"].pressure);
  assert.ok(pre.rvScale > normal.rvScale);

  assert.ok(post.veinLumen > normal.veinLumen);
  assert.ok(post.capillaryCongestion > normal.capillaryCongestion);
  assert.ok(post.leftHeartStiffness > 0.5);
  assert.ok(post.arterioleLumen >= normal.arterioleLumen * 0.95);
  assert.ok(post.segments["pulmonary-veins"].pressure > post.segments["lung-arterioles"].pressure);

  assert.ok(combined.arterioleLumen < normal.arterioleLumen);
  assert.ok(combined.veinLumen > normal.veinLumen);
  assert.ok(combined.leftHeartStiffness > 0.5);
  assert.ok(combined.rvScale > pre.rvScale * 0.95);
  assert.ok(combined.segments["lung-arterioles"].flow < post.segments["lung-arterioles"].flow);
});
