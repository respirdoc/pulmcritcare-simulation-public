import assert from "node:assert/strict";
import { test } from "node:test";
import { createInitialState } from "../src/lib/rhc/engine.ts";
import { cases } from "../src/lib/rhc/cases.ts";
import {
  demoCtx,
  kindOf,
  pcwpDelaySec,
  sampleWindow,
  waveCtxFromState,
} from "../src/lib/rhc/waves.ts";
import { inEraseGap, sweepAgeSec } from "../src/lib/rhc/sweep.ts";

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
    if (samples[i].ecg > 0.7 && samples[i].ecg > samples[i - 1].ecg && samples[i].ecg >= samples[i + 1].ecg) {
      peaks.push(samples[i].t);
    }
  }
  return peaks;
}

test("pressure traces scale to case mmHg values", () => {
  const ctx = demoCtx("normal");
  const samples = sampleWindow(ctx, 5, 1000).filter((s) => s.t > 1.2);
  const paMax = Math.max(...samples.map((s) => s.pa));
  const paMin = Math.min(...samples.map((s) => s.pa));
  const rvMax = Math.max(...samples.map((s) => s.rv));
  const raMean = samples.reduce((a, s) => a + s.ra, 0) / samples.length;
  const pcwpMean = samples.reduce((a, s) => a + s.pcwp, 0) / samples.length;
  assert.ok(Math.abs(paMax - ctx.paSys) < 4, `PA sys ${paMax.toFixed(1)} vs ${ctx.paSys}`);
  assert.ok(paMin < ctx.paDias + 3 && paMin > ctx.paDias - 8, `PA dias neighborhood ${paMin.toFixed(1)}`);
  assert.ok(Math.abs(rvMax - ctx.rvSys) < 4, `RV sys ${rvMax.toFixed(1)} vs ${ctx.rvSys}`);
  assert.ok(Math.abs(raMean - ctx.ra) < 3, `RA mean ${raMean.toFixed(1)} vs ${ctx.ra}`);
  assert.ok(Math.abs(pcwpMean - ctx.pcwp) < 3.5, `PCWP mean ${pcwpMean.toFixed(1)} vs ${ctx.pcwp}`);
});

test("PCWP lags RA by about 120–160 ms", () => {
  for (const hr of [60, 75, 110]) {
    const ctx = { ...demoCtx("normal"), hr };
    const delay = pcwpDelaySec(hr);
    assert.ok(delay >= 0.1 && delay <= 0.13, `phys delay ${delay}`);
    const samples = sampleWindow(ctx, 4, 1200);
    const qrs = qrsTimes(samples).filter((t) => t > 1.1);
    assert.ok(qrs.length >= 2, "need QRS peaks");
    const tQ = qrs[1];
    const pr = Math.min(0.2, 0.16);
    const raA = peakTime(samples, "ra", tQ - pr - 0.04, tQ - 0.02);
    const pcwpA = peakTime(samples, "pcwp", raA.t + 0.08, raA.t + 0.2);
    const lag = pcwpA.t - raA.t;
    assert.ok(lag >= 0.12 && lag <= 0.16, `HR ${hr} PCWP lag ${lag.toFixed(3)}`);
  }
});

test("PA has a dicrotic dip and exponential Windkessel runoff without a wrap jump", () => {
  const ctx = demoCtx("normal");
  const samples = sampleWindow(ctx, 3.4, 1020);
  const qrs = qrsTimes(samples).filter((t) => t > 1.0);
  const t0 = qrs[0];
  const t1 = qrs[1];
  const sys = peakTime(samples, "pa", t0, t0 + 0.22);
  const dip = troughTime(samples, "pa", sys.t + 0.14, sys.t + 0.32);
  const rebound = peakTime(samples, "pa", dip.t + 0.008, dip.t + 0.07);
  assert.ok(sys.pa - dip.pa > 1.6, `dicrotic dip ${sys.pa.toFixed(1)} → ${dip.pa.toFixed(1)}`);
  assert.ok(rebound.pa > dip.pa + 0.25, `rebound ${rebound.pa.toFixed(1)} after dip ${dip.pa.toFixed(1)}`);

  const runoff = samples.filter((s) => s.t > rebound.t + 0.02 && s.t < t1 - 0.02);
  assert.ok(runoff.length > 8, "diastolic runoff window");
  const early = runoff[1].pa;
  const late = runoff[runoff.length - 2].pa;
  assert.ok(early > late + 0.6, `Windkessel should fall ${early.toFixed(1)} → ${late.toFixed(1)}`);
  const mid = runoff[Math.floor(runoff.length / 2)].pa;
  const drop1 = early - mid;
  const drop2 = mid - late;
  assert.ok(drop1 > drop2 * 0.55, `exponential runoff early ${drop1.toFixed(2)} late ${drop2.toFixed(2)}`);

  const before = samples.find((s) => s.t >= t1 - 0.012);
  const at = samples.find((s) => s.t >= t1 + 0.012);
  assert.ok(before && at);
  assert.ok(Math.abs(at.pa - before.pa) < 3.5, `PA wrap jump ${Math.abs(at.pa - before.pa).toFixed(2)}`);
});

test("tamponade blunts the RA y descent", () => {
  const normal = sampleWindow(demoCtx("normal"), 3.2, 960);
  const tamp = sampleWindow(demoCtx("tamponade"), 3.2, 960);
  const depth = (samples) => {
    const qrs = qrsTimes(samples).filter((t) => t > 1.0)[0];
    const v = peakTime(samples, "ra", qrs + 0.28, qrs + 0.42);
    const yWin = samples.filter((s) => s.t >= v.t + 0.03 && s.t <= v.t + 0.12);
    const y = Math.min(...yWin.map((s) => s.ra));
    return v.ra - y;
  };
  const dN = depth(normal);
  const dT = depth(tamp);
  assert.ok(dN > 2.4, `normal y depth ${dN.toFixed(2)}`);
  assert.ok(dT < 1.6, `tamponade y should be blunted, depth ${dT.toFixed(2)}`);
  assert.ok(dT < dN * 0.5, `tamponade y ${dT.toFixed(2)} vs normal ${dN.toFixed(2)}`);
});

test("constriction RV shows an early-diastolic dip then plateau", () => {
  const samples = sampleWindow(demoCtx("constrict"), 3.2, 960);
  const qrs = qrsTimes(samples).filter((t) => t > 1.0)[0];
  const dip = troughTime(samples, "rv", qrs + 0.28, qrs + 0.46);
  const plateau = samples.filter((s) => s.t > dip.t + 0.06 && s.t < qrs + 0.62);
  assert.ok(plateau.length > 4, "plateau window");
  const plat = plateau.reduce((a, s) => a + s.rv, 0) / plateau.length;
  assert.ok(plat > dip.rv + 1.4, `square root dip ${dip.rv.toFixed(1)} plateau ${plat.toFixed(1)}`);
  const late = plateau[plateau.length - 1].rv;
  assert.ok(Math.abs(late - plat) < 2.2, "plateau should stay flat");
});

test("AFib has irregular R-R intervals and no RA a wave", () => {
  const samples = sampleWindow(demoCtx("afib"), 8, 1600);
  const qrs = qrsTimes(samples);
  assert.ok(qrs.length >= 6, `AFib QRS count ${qrs.length}`);
  const rrs = qrs.slice(1).map((t, i) => t - qrs[i]);
  const mean = rrs.reduce((a, b) => a + b, 0) / rrs.length;
  const sd = Math.sqrt(rrs.reduce((a, x) => a + (x - mean) ** 2, 0) / rrs.length);
  assert.ok(sd > 0.08, `AFib RR SD ${sd.toFixed(3)}`);
  assert.ok(Math.max(...rrs) - Math.min(...rrs) > 0.18, "AFib RR range");

  const sinus = sampleWindow(demoCtx("normal"), 4, 1000);
  const aLift = (arr) => {
    const peaks = qrsTimes(arr).filter((t) => t > 1.2);
    const lifts = peaks.slice(0, 5).map((tQ) => {
      const a = peakTime(arr, "ra", tQ - 0.16, tQ - 0.03);
      const base = arr.find((s) => s.t >= tQ - 0.22);
      return a.ra - (base?.ra ?? a.ra);
    });
    return lifts.reduce((a, b) => a + b, 0) / lifts.length;
  };
  assert.ok(aLift(sinus) > 1.4, `sinus a lift ${aLift(sinus).toFixed(2)}`);
  assert.ok(aLift(samples) < 1.0, `AFib should lack a waves, lift ${aLift(samples).toFixed(2)}`);
});

test("respiratory swing lowers chamber pressure on spontaneous inspiration", () => {
  const ctx = { ...demoCtx("normal"), ventilated: false, respRate: 12 };
  const samples = sampleWindow(ctx, 10, 1500).filter((s) => s.t > 1);
  const period = 5;
  const insp = samples.filter((s) => {
    const u = (s.t / period) % 1;
    return u > 0.12 && u < 0.32 && s.qrsAge > 0.5;
  });
  const exp = samples.filter((s) => {
    const u = (s.t / period) % 1;
    return (u < 0.06 || u > 0.7) && s.qrsAge > 0.5;
  });
  assert.ok(insp.length > 8 && exp.length > 8, "need insp and exp diastolic samples");
  const mean = (arr, key) => arr.reduce((a, s) => a + s[key], 0) / arr.length;
  assert.ok(mean(insp, "pcwp") < mean(exp, "pcwp") - 1.2, "spontaneous inspiration should drop PCWP");
  assert.ok(mean(insp, "ra") < mean(exp, "ra") - 0.8, "spontaneous inspiration should drop RA");

  const vent = sampleWindow({ ...ctx, ventilated: true }, 10, 1500).filter((s) => s.t > 1);
  const vInsp = vent.filter((s) => {
    const u = (s.t / period) % 1;
    return u > 0.12 && u < 0.32 && s.qrsAge > 0.5;
  });
  const vExp = vent.filter((s) => {
    const u = (s.t / period) % 1;
    return (u < 0.06 || u > 0.7) && s.qrsAge > 0.5;
  });
  assert.ok(mean(vInsp, "pcwp") > mean(vExp, "pcwp") + 1.2, "PPV inspiration should raise PCWP");
});

test("live console wires AFib, high filling, TR, and related kinds", () => {
  const byId = Object.fromEntries(cases.map((c) => [c.id, c]));
  assert.equal(kindOf(createInitialState(byId["rhc-08"])), "afib");
  assert.equal(waveCtxFromState(createInitialState(byId["rhc-08"])).afib, true);
  for (const id of ["rhc-02", "rhc-09", "rhc-13"]) {
    assert.equal(kindOf(createInitialState(byId[id])), "high", id);
  }
  const pe = waveCtxFromState(createInitialState(byId["rhc-04"]));
  assert.equal(pe.trSevere, true);
  assert.equal(pe.raKind, "largeV");
  const over = createInitialState(byId["rhc-06"]);
  assert.equal(kindOf(over), "overwedge");
  const flags = {
    constrict: { constrict: true },
    cannon: { cannon: true },
    largeA: { largeA: true },
    stillPa: { falseWedge: true },
  };
  for (const [kind, f] of Object.entries(flags)) {
    const state = createInitialState(byId["rhc-01"]);
    state.flags = { ...state.flags, ...f };
    assert.equal(kindOf(state), kind === "stillPa" ? "stillPa" : kind);
  }
});

test("sweep age is zero at the cursor and a full window just ahead of it", () => {
  assert.equal(sweepAgeSec(0.4, 0.4), 0);
  assert.ok(sweepAgeSec(0.2, 0.4) > 1.5 && sweepAgeSec(0.2, 0.4) < 1.7);
  assert.ok(sweepAgeSec(0.41, 0.4) > 7.8);
  assert.equal(inEraseGap(12, 10, 100, 3), true);
  assert.equal(inEraseGap(10, 10, 100, 3), false);
  assert.equal(inEraseGap(9, 10, 100, 3), false);
  assert.equal(inEraseGap(1, 99, 100, 3), true);
});
