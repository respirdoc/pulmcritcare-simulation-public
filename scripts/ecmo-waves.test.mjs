import assert from "node:assert/strict";
import { test } from "node:test";
import { cases } from "../src/lib/sim/cases.ts";
import { applyAction, createInitialState } from "../src/lib/sim/engine.ts";
import {
  chatterSample,
  mixingCloudPosition,
  settlePhysiology,
  vaEjectionFraction,
  vaPcwpTarget,
  vaPulsePressureTarget,
} from "../src/lib/sim/physiology.ts";
import { inEraseGap, sweepAgeSec } from "../src/lib/sim/sweep.ts";
import { demoCtx, sampleAtTime, sampleWindow, waveCtxFromState } from "../src/lib/sim/waves.ts";

function byId(id) {
  const c = cases.find((x) => x.id === id);
  assert.ok(c, id);
  return c;
}

function blank(values = {}, flags = {}, timeSec = 0) {
  return {
    values: {
      rpm: 3400,
      flow: 3.8,
      cvp: 12,
      nativeCO: 2.4,
      svr: 1100,
      pressors: 1,
      ino: 0,
      fdo2: 1,
      sweep: 4,
      hb: 10,
      hr: 96,
      pp: 16,
      pcwp: 16,
      map: 70,
      spo2: 92,
      lactate: 2,
      paco2: 40,
      deltaP: 15,
      pven: -40,
      ...values,
    },
    flags: { vaMode: true, ...flags },
    text: {},
    alarms: [],
    log: [],
    helpLevel: 0,
    outcome: "playing",
    tick: 0,
    score: 100,
    actionsTaken: [],
    timeSec,
    recircFrac: 0,
    history: [],
    instabilitySec: 0,
    arrested: false,
    arrestRhythm: "sinus",
    arrestReason: "",
    arrestForSec: 0,
  };
}

function settled(state, steps = 10, dt = 0.6) {
  let next = state;
  for (let i = 0; i < steps; i++) {
    const phys = settlePhysiology(next, dt);
    next = {
      ...next,
      values: { ...next.values, ...(phys.values ?? {}) },
      flags: { ...next.flags, ...(phys.flags ?? {}) },
      alarms: phys.alarms ?? next.alarms,
      recircFrac: phys.recircFrac ?? next.recircFrac,
      timeSec: next.timeSec + dt,
      tick: next.tick + 1,
    };
  }
  return next;
}

test("VA pulse pressure and PCWP couple to flow, native CO, SVR, and unloading", () => {
  const lowFlow = settled(blank({ rpm: 2400, nativeCO: 2.2, pp: 18, pcwp: 14 }));
  const highFlow = settled(blank({ rpm: 4200, nativeCO: 2.2, pp: 18, pcwp: 14 }));
  assert.ok(highFlow.values.flow > lowFlow.values.flow + 1.2, "higher RPM should raise VA flow");
  assert.ok(
    highFlow.values.pp < lowFlow.values.pp - 2,
    `PP should narrow with flow ${lowFlow.values.pp.toFixed(1)} → ${highFlow.values.pp.toFixed(1)}`,
  );
  assert.ok(
    highFlow.values.pcwp > lowFlow.values.pcwp + 1.5,
    `PCWP should rise with afterload/flow ${lowFlow.values.pcwp.toFixed(1)} → ${highFlow.values.pcwp.toFixed(1)}`,
  );

  const weak = settled(blank({ rpm: 3600, nativeCO: 1.4, pp: 16, pcwp: 16 }));
  const stronger = settled(blank({ rpm: 3600, nativeCO: 3.4, ino: 2, pp: 16, pcwp: 16 }));
  assert.ok(
    stronger.values.pp > weak.values.pp + 3,
    `native contractility should widen PP ${weak.values.pp.toFixed(1)} → ${stronger.values.pp.toFixed(1)}`,
  );
  assert.ok(
    stronger.values.pcwp < weak.values.pcwp - 1.5,
    `inotropy should unload PCWP ${weak.values.pcwp.toFixed(1)} → ${stronger.values.pcwp.toFixed(1)}`,
  );

  const constricted = settled(blank({ rpm: 3600, nativeCO: 2.0, svr: 1600, pressors: 3, pp: 14, pcwp: 16 }));
  const dilated = settled(blank({ rpm: 3600, nativeCO: 2.0, svr: 900, pressors: 0, pp: 14, pcwp: 16 }));
  assert.ok(
    constricted.values.pcwp > dilated.values.pcwp + 1.5,
    `high SVR should raise PCWP ${dilated.values.pcwp.toFixed(1)} → ${constricted.values.pcwp.toFixed(1)}`,
  );
  assert.ok(
    dilated.values.pp > constricted.values.pp + 1.2,
    `vasodilation should widen PP ${constricted.values.pp.toFixed(1)} → ${dilated.values.pp.toFixed(1)}`,
  );

  const loaded = settled(
    blank({ rpm: 3800, nativeCO: 1.4, pp: 6, pcwp: 22, cvp: 20 }, { lvDistend: true, lvUnloaded: false }),
  );
  const unloaded = settled(
    blank({ rpm: 3800, nativeCO: 1.4, pp: 6, pcwp: 22, cvp: 20 }, { lvDistend: false, lvUnloaded: true }),
  );
  assert.ok(loaded.values.pp < 12, `distended LV PP ${loaded.values.pp.toFixed(1)}`);
  assert.ok(unloaded.values.pp >= 15, `unloaded PP ${unloaded.values.pp.toFixed(1)}`);
  assert.ok(unloaded.values.pcwp < loaded.values.pcwp - 3, "unloading should drop PCWP");
  assert.ok(Math.abs(loaded.values.aoSys - loaded.values.aoDias - loaded.values.pp) < 0.6);

  const ejectHigh = vaEjectionFraction({
    nativeCO: 3.2,
    ino: 2,
    svr: 1000,
    artFlow: 3.2,
    lvDistend: false,
    lvUnloaded: true,
  });
  const ejectLow = vaEjectionFraction({
    nativeCO: 1.3,
    ino: 0,
    svr: 1600,
    artFlow: 4.8,
    lvDistend: true,
    lvUnloaded: false,
  });
  assert.ok(ejectHigh > ejectLow + 0.2);
  assert.ok(
    vaPulsePressureTarget({ nativeCO: 3.2, artFlow: 3.2, eject: ejectHigh, lvUnloaded: true }) >
      vaPulsePressureTarget({ nativeCO: 1.3, artFlow: 4.8, eject: ejectLow, lvUnloaded: false }) + 6,
  );
  assert.ok(
    vaPcwpTarget({
      eject: ejectLow,
      artFlow: 4.8,
      svr: 1600,
      cvp: 18,
      ino: 0,
      lvDistend: true,
      lvUnloaded: false,
      pressors: 2,
    }) >
      vaPcwpTarget({
        eject: ejectHigh,
        artFlow: 3.2,
        svr: 1000,
        cvp: 12,
        ino: 2,
        lvDistend: false,
        lvUnloaded: true,
        pressors: 0,
      }) +
        4,
  );
});

test("North–South mixing cloud follows native CO versus retrograde VA flow", () => {
  const distal = mixingCloudPosition(3.8, 2.4);
  const proximal = mixingCloudPosition(1.6, 4.6);
  assert.ok(distal > proximal + 0.18, `cloud distal ${distal.toFixed(2)} proximal ${proximal.toFixed(2)}`);

  const harlequin = settled(
    blank(
      { rpm: 2800, nativeCO: 3.8, spo2: 88, spo2Upper: 78 },
      { vaMode: true, northSouth: true, lungFail: true },
    ),
  );
  const supported = settled(
    blank(
      { rpm: 3800, nativeCO: 3.8, spo2: 88, spo2Upper: 78 },
      { vaMode: true, northSouth: true, lungFail: true },
    ),
  );
  assert.ok(
    harlequin.values.spo2Upper < harlequin.values.spo2 - 5,
    `upper ${harlequin.values.spo2Upper.toFixed(1)} lower ${harlequin.values.spo2.toFixed(1)}`,
  );
  assert.ok(
    supported.values.mixCloud < harlequin.values.mixCloud - 0.04,
    "more retrograde flow should pull the mixing cloud proximally",
  );
  assert.ok(
    supported.values.spo2Upper > harlequin.values.spo2Upper + 1.5,
    `upper sat should recover as the cloud moves aortic ${harlequin.values.spo2Upper.toFixed(1)} → ${supported.values.spo2Upper.toFixed(1)}`,
  );

  const recruited = settled(
    blank(
      { rpm: 3400, nativeCO: 3.6 },
      { vaMode: true, northSouth: true, lungFail: false, lungsImproved: true },
    ),
  );
  assert.ok(recruited.values.spo2Upper > harlequin.values.spo2Upper + 6, "native lung recovery should lift upper sat");
});

test("membrane ΔP equals Part − Pint in healthy, failed, and thrombosed states", () => {
  const states = [
    settled(blank({ rpm: 3400 }, { vaMode: false, oxyFail: false })),
    settled(blank({ rpm: 3400, deltaP: 55 }, { vaMode: false, oxyFail: true })),
    settled(blank({ rpm: 3400, deltaP: 22 }, { vaMode: false, thrombosis: true })),
    settled(blank({ rpm: 3400, deltaP: 55 }, { vaMode: false, oxyFail: true, thrombosis: true })),
    settled(blank({ rpm: 0, flow: 0 }, { vaMode: true, pumpFail: true })),
  ];
  for (const state of states) {
    const { part, pint, deltaP } = state.values;
    assert.ok(Number.isFinite(part) && Number.isFinite(pint) && Number.isFinite(deltaP));
    assert.ok(
      Math.abs(part - pint - deltaP) < 1e-6,
      `ΔP ${deltaP} vs Part ${part} − Pint ${pint}`,
    );
  }
  const failed = states[1];
  const healthy = states[0];
  assert.ok(failed.values.deltaP > healthy.values.deltaP + 15, "clotted membrane should raise ΔP");
});

test("VV recirculation SpO₂ follows effective flow without a stacked 7-point penalty", () => {
  const clean = settled(
    blank(
      { rpm: 3600, nativeCO: 5, fdo2: 1, hb: 10 },
      { vaMode: false, recirculation: false, lungFail: false },
    ),
  );
  const recirc = settled(
    blank(
      { rpm: 3600, nativeCO: 5, fdo2: 1, hb: 10 },
      { vaMode: false, recirculation: true, lungFail: false },
    ),
  );
  assert.ok(recirc.values.recircPct > 40, `recirc ${recirc.values.recircPct}`);
  assert.ok(clean.values.spo2 > recirc.values.spo2 + 3, "recirculation should still lower systemic sat");

  const nativeSat = 68 + 28 * 0.3;
  const postMemSat = Math.min(100, 48 + 50 * 0.97 * (0.22 + 0.78 * 1));
  const mix = Math.min(1, (recirc.values.flow * (1 - recirc.values.recircPct / 100)) / 5);
  const expected = nativeSat * (1 - mix) + postMemSat * mix;
  assert.ok(
    Math.abs(recirc.values.spo2 - expected) < 1.2,
    `sat ${recirc.values.spo2.toFixed(2)} should match effective-flow mix ${expected.toFixed(2)}`,
  );
  assert.ok(
    recirc.values.spo2 > expected - 7 + 4,
    "must not apply the old stacked 7-point recirculation penalty",
  );
});

test("venous chatter is oscillatory rather than a flat 18% flow drop", () => {
  const samples = [];
  let state = blank(
    { rpm: 3600, cvp: 4, nativeCO: 5, pven: -95, flow: 2.6 },
    { vaMode: false, volumeOk: false },
  );
  for (let i = 0; i < 16; i++) {
    state = settled({ ...state, timeSec: i * 0.35 }, 1, 0.35);
    samples.push({ pven: state.values.pven, flow: state.values.flow, chatter: state.values.chatter });
  }
  assert.ok(samples.every((s) => s.chatter === 1), "suction should flag chatter");
  assert.ok(state.alarms.includes("CHATTER / SUCTION"));
  const pvens = samples.map((s) => s.pven);
  const flows = samples.map((s) => s.flow);
  const pvenSpan = Math.max(...pvens) - Math.min(...pvens);
  const flowSpan = Math.max(...flows) - Math.min(...flows);
  assert.ok(pvenSpan > 8, `Pven chatter span ${pvenSpan.toFixed(1)}`);
  assert.ok(flowSpan > 0.25, `flow chatter span ${flowSpan.toFixed(2)}`);
  assert.ok(Math.max(...pvens) <= -60, "chatter Pven should stay deeply negative");
  const ratios = flows.map((q) => q / Math.min(3600 / 1000 * 1.18, 2.0 + 4 * 0.24));
  const flat = ratios.every((r) => Math.abs(r - 0.82) < 0.015);
  assert.equal(flat, false, "flow must not sit on a flat 18% tax");

  const a = chatterSample(0.2, 9);
  const b = chatterSample(0.55, 9);
  assert.ok(Math.abs(a.spike - b.spike) > 2);
  assert.ok(Math.abs(a.collapse - b.collapse) > 0.02);
});

test("ABP waveform tracks pulse pressure and chatter writes irregular Pven/flow", () => {
  const wide = sampleWindow(demoCtx("vv"), 2.4, 240);
  const narrow = sampleWindow(demoCtx("narrow"), 2.4, 240);
  const widePp = Math.max(...wide.map((s) => s.abp)) - Math.min(...wide.map((s) => s.abp));
  const narrowPp = Math.max(...narrow.map((s) => s.abp)) - Math.min(...narrow.map((s) => s.abp));
  assert.ok(widePp > 28, `VV pulse ${widePp.toFixed(1)}`);
  assert.ok(narrowPp < 14, `narrow VA pulse ${narrowPp.toFixed(1)}`);

  const chatter = sampleWindow(demoCtx("chatter"), 1.6, 200);
  const pvenSpan = Math.max(...chatter.map((s) => s.pven)) - Math.min(...chatter.map((s) => s.pven));
  const flowSpan = Math.max(...chatter.map((s) => s.flow)) - Math.min(...chatter.map((s) => s.flow));
  assert.ok(pvenSpan > 10, `waveform Pven span ${pvenSpan.toFixed(1)}`);
  assert.ok(flowSpan > 0.3, `waveform flow span ${flowSpan.toFixed(2)}`);

  const live = waveCtxFromState(createInitialState(byId("ecmo-04")));
  assert.equal(live.chatter, true);
  const s = sampleAtTime(live, 1.37);
  for (const key of ["abp", "cvp", "pven", "flow"]) {
    assert.ok(Number.isFinite(s[key]), key);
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

test("preferred case paths still settle without NaN vitals", () => {
  for (const id of ["ecmo-01", "ecmo-02", "ecmo-04", "ecmo-05", "ecmo-08", "ecmo-09"]) {
    const caseDef = byId(id);
    let state = createInitialState(caseDef);
    for (const action of caseDef.preferredActions ?? []) {
      if (state.outcome !== "playing") break;
      state = applyAction(caseDef, state, action);
    }
    for (const key of ["spo2", "map", "flow", "pp", "pven", "deltaP", "part", "pint"]) {
      assert.ok(Number.isFinite(state.values[key]), `${id} ${key}`);
    }
    assert.ok(Math.abs(state.values.part - state.values.pint - state.values.deltaP) < 1e-6, `${id} ΔP identity`);
  }
});
