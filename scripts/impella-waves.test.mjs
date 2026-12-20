import assert from "node:assert/strict";
import { test } from "node:test";
import { aicMetrics, classifyAic } from "../src/lib/impella/aic.ts";
import { cases } from "../src/lib/impella/cases.ts";
import { applyAction, createInitialState, advanceTick } from "../src/lib/impella/engine.ts";
import { hqFlow, nominalFlow, settlePhysiology } from "../src/lib/impella/physiology.ts";
import { sandboxCase } from "../src/lib/impella/sandbox.ts";
import { inEraseGap, sweepAgeSec } from "../src/lib/impella/sweep.ts";
import { sampleAtTime, sampleWindow, waveCtxFromMetrics } from "../src/lib/impella/waves.ts";

function byId(id) {
  const c = cases.find((x) => x.id === id);
  assert.ok(c, id);
  return c;
}

function settled(caseDef, patch = {}, steps = 8) {
  let state = createInitialState(caseDef);
  if (patch.values) state = { ...state, values: { ...state.values, ...patch.values } };
  if (patch.flags) state = { ...state, flags: { ...state.flags, ...patch.flags } };
  for (let i = 0; i < steps; i++) {
    const next = settlePhysiology(state, caseDef, 0.6);
    state = {
      ...state,
      values: { ...state.values, ...(next.values ?? {}) },
      flags: { ...state.flags, ...(next.flags ?? {}) },
      alarms: next.alarms ?? state.alarms,
      timeSec: state.timeSec + 0.6,
      tick: state.tick + 1,
    };
  }
  return state;
}

function peakTime(samples, key, t0, t1) {
  const win = samples.filter((s) => s.t >= t0 && s.t <= t1);
  assert.ok(win.length > 3, `empty window ${key} ${t0}-${t1}`);
  return win.reduce((best, s) => (s[key] > best[key] ? s : best), win[0]);
}

function troughTime(samples, key, t0, t1) {
  const win = samples.filter((s) => s.t >= t0 && s.t <= t1);
  assert.ok(win.length > 3, `empty trough ${key} ${t0}-${t1}`);
  return win.reduce((best, s) => (s[key] < best[key] ? s : best), win[0]);
}

function qrsTimes(samples) {
  const peaks = [];
  for (let i = 2; i < samples.length - 2; i++) {
    if (samples[i].qrsAge < samples[i - 1].qrsAge && samples[i].qrsAge < 0.02) {
      peaks.push(samples[i].t);
    }
  }
  return peaks;
}

test("H–Q curve drops flow as pressure head ΔP rises", () => {
  for (const mode of ["CP", "5.5", "RP"]) {
    const low = hqFlow(8, mode, mode === "RP" ? 10 : 40);
    const mid = hqFlow(8, mode, mode === "RP" ? 18 : 62);
    const high = hqFlow(8, mode, mode === "RP" ? 28 : 90);
    assert.ok(low > mid + 0.12, `${mode} low head ${low.toFixed(2)} vs mid ${mid.toFixed(2)}`);
    assert.ok(mid > high + 0.12, `${mode} mid head ${mid.toFixed(2)} vs high ${high.toFixed(2)}`);
  }
  assert.ok(hqFlow(8, "CP", 60) > hqFlow(3, "CP", 60) + 0.6);
  assert.ok(nominalFlow(0, "CP") < 0.2);
  assert.ok(Math.abs(hqFlow(8, "CP", 58) - nominalFlow(8, "CP")) < 0.35);
});

test("raising P-level on a filled LV unloads PCWP and narrows pulse pressure", () => {
  const loaded = byId("imp-01");
  const low = settled(loaded, { values: { pLevel: 2 } }, 12);
  const high = settled(loaded, { values: { pLevel: 8 } }, 12);
  assert.ok(high.values.flow > low.values.flow + 0.5, `flow ${low.values.flow} → ${high.values.flow}`);
  assert.ok(high.values.pcwp < low.values.pcwp - 3, `PCWP ${low.values.pcwp.toFixed(1)} → ${high.values.pcwp.toFixed(1)}`);
  assert.ok(high.values.map > low.values.map + 3, `MAP ${low.values.map.toFixed(1)} → ${high.values.map.toFixed(1)}`);
  assert.ok(high.values.cpo > low.values.cpo + 0.05, `CPO ${low.values.cpo} → ${high.values.cpo}`);
  assert.ok(high.values.pp < low.values.pp - 2, `PP ${low.values.pp.toFixed(1)} → ${high.values.pp.toFixed(1)}`);
});

test("weaning P-level restores arterial pulse pressure", () => {
  const high = settled(sandboxCase, { values: { pLevel: 8, nativeCO: 3.4 }, flags: { weanReady: true } }, 8);
  const low = settled(sandboxCase, { values: { pLevel: 3, nativeCO: 3.4 }, flags: { weanReady: true } }, 8);
  assert.ok(low.values.pp > high.values.pp + 2, `wean PP ${high.values.pp.toFixed(1)} → ${low.values.pp.toFixed(1)}`);
});

test("aortic placement signal has a fast upstroke and a dicrotic dip", () => {
  const state = settled(sandboxCase, { values: { pLevel: 5, nativeCO: 2.4 } }, 6);
  const m = aicMetrics(state, "CP");
  assert.equal(m.kind, "seated");
  const ctx = waveCtxFromMetrics(m);
  const samples = sampleWindow(ctx, 3.2, 240);
  const qrs = qrsTimes(samples).filter((t) => t > 0.8);
  assert.ok(qrs.length >= 2, "need QRS onsets");
  const t0 = qrs[0];
  const sys = peakTime(samples, "ao", t0, t0 + 0.18);
  const riseWin = samples.filter((s) => s.t >= t0 && s.t <= sys.t);
  const lo = Math.min(...riseWin.map((s) => s.ao));
  const thresh10 = lo + 0.1 * (sys.ao - lo);
  const thresh90 = lo + 0.9 * (sys.ao - lo);
  const t10 = riseWin.find((s) => s.ao >= thresh10)?.t ?? t0;
  const t90 = riseWin.find((s) => s.ao >= thresh90)?.t ?? sys.t;
  assert.ok(t90 - t10 < 0.09, `upstroke ${(t90 - t10).toFixed(3)} s should be fast`);

  const dip = troughTime(samples, "ao", sys.t + 0.10, sys.t + 0.22);
  const rebound = peakTime(samples, "ao", dip.t + 0.008, dip.t + 0.08);
  assert.ok(sys.ao - dip.ao > 1.6, `dicrotic dip ${sys.ao.toFixed(1)} → ${dip.ao.toFixed(1)}`);
  assert.ok(rebound.ao > dip.ao + 0.8, `rebound after dip ${rebound.ao.toFixed(1)} vs ${dip.ao.toFixed(1)}`);
  assert.ok(dip.ao < sys.ao - 8, "incisura should be a genuine dip, not an upward hump");

  const runoff = samples.filter((s) => s.t > rebound.t + 0.02 && s.t < qrs[1] - 0.03);
  assert.ok(runoff.length > 8, "diastolic runoff");
  assert.ok(runoff[1].ao > runoff[runoff.length - 2].ao + 0.5, "Windkessel runoff should fall");
});

test("motor current is pulsatile when seated and flat in ventricle or aorta", () => {
  const seated = waveCtxFromMetrics(aicMetrics(settled(sandboxCase, {}, 4), "CP"));
  const seatedMc = sampleWindow(seated, 2.4, 180).map((s) => s.motor);
  const seatedSpan = Math.max(...seatedMc) - Math.min(...seatedMc);
  assert.ok(seatedSpan > 18, `seated motor span ${seatedSpan.toFixed(1)}`);

  const lvState = settled(byId("imp-03"), {}, 4);
  assert.equal(classifyAic(lvState, "CP"), "in_lv");
  const lvMc = sampleWindow(waveCtxFromMetrics(aicMetrics(lvState, "CP")), 2.4, 180).map((s) => s.motor);
  const lvSpan = Math.max(...lvMc) - Math.min(...lvMc);
  assert.ok(lvSpan < 16, `in-LV motor span ${lvSpan.toFixed(1)}`);

  let aoState = createInitialState(byId("imp-03"));
  aoState = applyAction(byId("imp-03"), aoState, "reposition");
  assert.equal(classifyAic(aoState, "CP"), "in_ao");
  assert.equal(aicMetrics(aoState, "CP").alarm?.text, "Impella Position in Aorta");
  const aoMc = sampleWindow(waveCtxFromMetrics(aicMetrics(aoState, "CP")), 2.4, 180).map((s) => s.motor);
  const aoSpan = Math.max(...aoMc) - Math.min(...aoMc);
  assert.ok(aoSpan < 16, `in-aorta motor span ${aoSpan.toFixed(1)}`);
  const aoWaves = sampleWindow(waveCtxFromMetrics(aicMetrics(aoState, "CP")), 2.0, 160);
  const overlay = aoWaves.reduce((a, s) => a + Math.abs(s.ao - s.lv), 0) / aoWaves.length;
  assert.ok(overlay < 8, `in-aorta traces should overlay, mean |Ao-LV| ${overlay.toFixed(1)}`);
});

test("suction writes negative LV diastolic dips", () => {
  const state = createInitialState(byId("imp-02"));
  const kind = classifyAic(state, "CP");
  assert.ok(kind === "dias_suction" || kind === "cont_suction", kind);
  const samples = sampleWindow(waveCtxFromMetrics(aicMetrics(state, "CP")), 2.6, 200);
  const minLv = Math.min(...samples.map((s) => s.lv));
  assert.ok(minLv < -4, `suction LV min ${minLv.toFixed(1)} should go negative`);
});

test("live console reaches afterload, ECMELLA, and motor-fail patterns", () => {
  const after = createInitialState(byId("imp-04"));
  assert.equal(classifyAic(after, "CP"), "afterload");
  assert.ok(aicMetrics(after, "CP").mcMean > 700);

  const ecm = createInitialState(byId("imp-16"));
  assert.equal(classifyAic(ecm, "ecmella"), "ecmella");
  const ecmM = aicMetrics(ecm, "ecmella");
  assert.ok(ecmM.aoSys - ecmM.aoDias < 12, `ECMELLA PP ${ecmM.aoSys - ecmM.aoDias}`);

  let purge = createInitialState(byId("imp-06"));
  for (let i = 0; i < 12; i++) purge = advanceTick(byId("imp-06"), purge, 1.2);
  assert.equal(classifyAic(purge, "CP"), "motor_fail");
  assert.equal(aicMetrics(purge, "CP").alarm?.text, "Impella Motor Failure");
  const failMc = sampleWindow(waveCtxFromMetrics(aicMetrics(purge, "CP")), 1.6, 160).map((s) => s.motor);
  const failMean = failMc.reduce((a, b) => a + b, 0) / failMc.length;
  assert.ok(failMean < 420, `motor-fail mean ${failMean.toFixed(0)}`);
});

test("echo then reposition reseats case 03", () => {
  const caseDef = byId("imp-03");
  let state = createInitialState(caseDef);
  assert.equal(classifyAic(state, "CP"), "in_lv");
  state = applyAction(caseDef, state, "echo");
  state = applyAction(caseDef, state, "reposition");
  for (let i = 0; i < 4; i++) state = advanceTick(caseDef, state, 1.2);
  assert.equal(state.flags.malposition, false);
  assert.equal(state.flags.inAorta ?? false, false);
  assert.ok((state.values.placementSignal ?? 0) >= 0.7);
  assert.equal(classifyAic(state, "CP"), "seated");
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

test("negative history times still produce beating samples", () => {
  const ctx = {
    kind: "seated",
    hr: 90,
    pLevel: 5,
    mode: "CP",
    aoSys: 96,
    aoDias: 68,
    lvSys: 102,
    lvDias: 10,
    mcMean: 560,
    flowMean: 2.6,
    native: 1.6,
    seed: 4,
  };
  const a = sampleAtTime(ctx, -2.4);
  const b = sampleAtTime(ctx, -2.15);
  assert.ok(Number.isFinite(a.ao) && Number.isFinite(b.ao));
  assert.ok(Math.abs(a.ao - b.ao) > 0.4, "negative-time aortic trace should not be frozen");
});

test("sampleAtTime stays finite across kinds", () => {
  const kinds = ["seated", "in_lv", "in_ao", "dias_suction", "afterload", "ecmella", "motor_fail"];
  for (const kind of kinds) {
    const ctx = {
      kind,
      hr: 96,
      pLevel: 6,
      mode: kind === "ecmella" ? "ecmella" : "CP",
      aoSys: 96,
      aoDias: 68,
      lvSys: 100,
      lvDias: kind.includes("suction") ? -22 : 12,
      mcMean: 560,
      flowMean: 2.6,
      native: 1.5,
      seed: 9,
    };
    const s = sampleAtTime(ctx, 1.37);
    for (const key of ["ao", "lv", "motor", "flow", "deltaP"]) {
      assert.ok(Number.isFinite(s[key]), `${kind} ${key}`);
    }
  }
});
