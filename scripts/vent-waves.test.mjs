import assert from "node:assert/strict";
import { test } from "node:test";
import { demoCtx, sampleBreaths, waveCtxFromState } from "../src/lib/vent/waves.ts";
import { createInitialState } from "../src/lib/vent/engine.ts";
import { cases } from "../src/lib/vent/cases.ts";
import { inEraseGap, sweepAgeSec } from "../src/lib/vent/sweep.ts";

function inspiratoryWindows(samples) {
  const windows = [];
  let start = -1;
  for (let i = 0; i < samples.length; i++) {
    const insp = samples[i].flow > 0.08;
    if (insp && start < 0) start = i;
    if (!insp && start >= 0) {
      windows.push([start, i - 1]);
      start = -1;
    }
  }
  if (start >= 0) windows.push([start, samples.length - 1]);
  return windows;
}

test("PC and leak traces keep volume continuous across phase boundaries", () => {
  for (const kind of ["pc_normal", "leak", "autopeep", "vc_normal"]) {
    const samples = sampleBreaths(demoCtx(kind), 2.2, 360);
    let jump = 0;
    for (let i = 1; i < samples.length; i++) {
      const dv = Math.abs(samples[i].vol - samples[i - 1].vol);
      const breathReset = kind === "leak" && samples[i - 1].vol > 40 && samples[i].vol < 12 && samples[i].flow > 0;
      if (!breathReset) jump = Math.max(jump, dv);
      assert.ok(Number.isFinite(samples[i].paw) && Number.isFinite(samples[i].flow));
    }
    assert.ok(jump < 36, `${kind} volume jump ${jump.toFixed(1)} mL`);
  }
  const leak = sampleBreaths(demoCtx("leak"), 1.05, 220);
  const peak = Math.max(...leak.map((s) => s.vol));
  const end = leak[leak.length - 1].vol;
  assert.ok(peak - end > 40, "leak should leave expired volume short of inspired");
});

test("inspiratory hold draws a zero-flow plateau with Ppeak to Pplat decay", () => {
  const ctx = { ...demoCtx("low_crs"), inspHold: true, pip: 38, pplat: 34, peep: 12, crs: 22, raw: 11 };
  const samples = sampleBreaths(ctx, 1.15, 280);
  const hold = samples.filter((s) => s.t > 0.95 && s.t < 2.2 && Math.abs(s.flow) < 0.06);
  assert.ok(hold.length > 20, "expected a sustained zero-flow hold");
  const pPeak = Math.max(...samples.filter((s) => s.t < 0.95).map((s) => s.paw));
  const pEarly = hold[2].paw;
  const pLate = hold[hold.length - 3].paw;
  assert.ok(pPeak > pEarly + 1.2, `Ppeak ${pPeak.toFixed(1)} should exceed early hold ${pEarly.toFixed(1)}`);
  assert.ok(pEarly > pLate + 0.6, `hold should decay ${pEarly.toFixed(1)} → ${pLate.toFixed(1)}`);
  assert.ok(Math.max(...hold.map((s) => Math.abs(s.flow))) < 0.08);
});

test("expiratory hold equilibrates toward total PEEP at zero flow", () => {
  const ctx = { ...demoCtx("autopeep"), expHold: true };
  const samples = sampleBreaths(ctx, 1.35, 320);
  const hold = samples.filter((s) => Math.abs(s.flow) < 0.05 && s.paw > ctx.peep + 3);
  assert.ok(hold.length > 12, "expected expiratory-hold equilibration");
  const plateau = hold.slice(-8).reduce((a, s) => a + s.paw, 0) / 8;
  const total = ctx.peep + ctx.autoPeep;
  assert.ok(Math.abs(plateau - total) < 6, `exp hold ${plateau.toFixed(1)} vs total PEEP ${total}`);
});

test("COPD / obstructive expiration is scooped and ends with residual flow", () => {
  const ctx = demoCtx("autopeep");
  const samples = sampleBreaths(ctx, 1.05, 260);
  const exp = samples.filter((s) => s.flow < -0.04 && s.t > 0.85 && s.t < 2.4);
  assert.ok(exp.length > 20, "expected an expiratory limb");
  const peakIdx = exp.reduce((best, s, i) => (s.flow < exp[best].flow ? i : best), 0);
  const after = exp.slice(peakIdx);
  const mid = after[Math.floor(after.length * 0.35)];
  const late = after[Math.floor(after.length * 0.85)];
  const peak = after[0].flow;
  // Scooped: magnitude falls quickly after the peak, then flattens.
  const earlyDrop = Math.abs(peak - mid.flow);
  const lateDrop = Math.abs(mid.flow - late.flow);
  assert.ok(earlyDrop > lateDrop * 0.85, `scoop early ${earlyDrop.toFixed(3)} late ${lateDrop.toFixed(3)}`);
  const endExp = samples.filter((s) => s.t > 2.35 && s.t < 2.5);
  const endFlow = endExp.reduce((a, s) => a + s.flow, 0) / Math.max(1, endExp.length);
  assert.ok(endFlow < -0.06, `auto-PEEP end-exp flow ${endFlow.toFixed(3)} should stay negative`);
  assert.ok(Math.min(...samples.map((s) => s.vol)) > 80, "incomplete emptying");
});

test("double-trigger stacks volume on the prior breath", () => {
  const stacked = sampleBreaths(demoCtx("double_trigger"), 1.2, 280);
  const single = sampleBreaths({ ...demoCtx("double_trigger"), doubleTrigger: false }, 1.2, 280);
  const vStack = Math.max(...stacked.map((s) => s.vol));
  const vSingle = Math.max(...single.map((s) => s.vol));
  assert.ok(vStack > vSingle * 1.45, `stacked ${vStack.toFixed(0)} vs single ${vSingle.toFixed(0)}`);
  const peaks = inspiratoryWindows(stacked).filter(([a, b]) => b - a > 4);
  assert.ok(peaks.length >= 2, "expected a second inspiratory flow pulse");
});

test("PSV flow-cycles later when resistance is high", () => {
  const easy = sampleBreaths(demoCtx("psv_normal"), 1.2, 300);
  const stiff = sampleBreaths({ ...demoCtx("psv_normal"), highRaw: true, raw: 26, copd: true, crs: 40 }, 1.2, 300);
  const ti = (samples) => {
    const win = inspiratoryWindows(samples)[0];
    assert.ok(win, "PSV inspiration missing");
    return samples[win[1]].t - samples[win[0]].t;
  };
  const tiEasy = ti(easy);
  const tiStiff = ti(stiff);
  assert.ok(tiEasy > 0.28 && tiEasy < 1.5, `normal PSV Ti ${tiEasy.toFixed(2)}`);
  assert.ok(tiStiff > tiEasy + 0.08, `obstructed PSV Ti ${tiStiff.toFixed(2)} vs ${tiEasy.toFixed(2)}`);
});

test("waveCtxFromState wires holds, COPD, and heart rate", () => {
  const copd = cases.find((c) => c.id === "vent-05");
  assert.ok(copd);
  const state = createInitialState(copd);
  state.flags.inspHold = true;
  state.flags.expHold = true;
  const ctx = waveCtxFromState(state);
  assert.equal(ctx.copd, true);
  assert.equal(ctx.inspHold, true);
  assert.equal(ctx.expHold, true);
  assert.ok(ctx.hr > 40);
  assert.ok(ctx.highRaw);
});

test("sweep age is zero at the cursor and a full window just ahead of it", () => {
  assert.equal(sweepAgeSec(0.4, 0.4), 0);
  assert.ok(sweepAgeSec(0.2, 0.4) > 1.9 && sweepAgeSec(0.2, 0.4) < 2.1);
  assert.ok(sweepAgeSec(0.41, 0.4) > 9.8);
  assert.equal(inEraseGap(12, 10, 100, 3), true);
  assert.equal(inEraseGap(10, 10, 100, 3), false);
  assert.equal(inEraseGap(9, 10, 100, 3), false);
  assert.equal(inEraseGap(1, 99, 100, 3), true);
});
