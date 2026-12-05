import type { ChangeDelta, ChangeNote } from "@/components/ChangeScreen";
import type { SimCase, SimState } from "./types";

export type { ChangeNote };

const g = (
  assess: SimCase["guided"]["assess"],
  intervene: SimCase["guided"]["intervene"],
  synthesize: SimCase["guided"]["synthesize"],
): SimCase["guided"] => ({ assess, intervene, synthesize });

const dummyQ = { prompt: "", choices: [""], answer: 0 };

/** Physiologically stable patient on VV-ECMO. Not in the case library. */
export const sandboxCase: SimCase = {
  id: "ecmo-lab",
  title: "Introductory session",
  stem: "A stable patient on VV-ECMO. No cannula crisis, no membrane failure. Turn a knob and watch flow, gases, and vitals.",
  difficulty: "intro",
  durationMin: 0,
  mode: "VV",
  initial: {
    spo2: 94,
    map: 74,
    hr: 88,
    ph: 7.4,
    paco2: 40,
    lactate: 1.3,
    flow: 3.6,
    rpm: 3500,
    fdo2: 1,
    sweep: 2.8,
    deltaP: 15,
    pven: -42,
    svo2: 68,
    pp: 38,
    cvp: 12,
    hb: 11,
    pfhb: 8,
    act: 180,
    nativeCO: 5,
    pressors: 1,
    lungsImproved: true,
    vaMode: false,
    recirculation: false,
    oxyFail: false,
  },
  help: ["", "", ""],
  goals: { checks: [{ key: "_sandbox", op: "eq", value: -1, label: "" }] },
  debrief: { diagnosis: "", teaching: [], keys: [] },
  guided: g(dummyQ, dummyQ, dummyQ),
};

type Metric = {
  key: string;
  label: string;
  decimals: number;
  minAbs: number;
  warn?: (to: number) => boolean;
};

const METRICS: Metric[] = [
  { key: "flow", label: "Flow", decimals: 1, minAbs: 0.12 },
  { key: "rpm", label: "RPM", decimals: 0, minAbs: 40 },
  { key: "pven", label: "Pven", decimals: 0, minAbs: 3, warn: (n) => n < -70 },
  { key: "deltaP", label: "ΔP", decimals: 0, minAbs: 1.5, warn: (n) => n > 28 },
  { key: "spo2", label: "SpO₂", decimals: 0, minAbs: 0.6, warn: (n) => n < 88 },
  { key: "spo2Upper", label: "R-hand", decimals: 0, minAbs: 0.6, warn: (n) => n < 88 },
  { key: "svo2", label: "SvO₂", decimals: 0, minAbs: 1 },
  { key: "paco2", label: "PaCO₂", decimals: 0, minAbs: 1, warn: (n) => n >= 50 || n <= 30 },
  { key: "ph", label: "pH", decimals: 2, minAbs: 0.01, warn: (n) => n < 7.25 || n > 7.5 },
  { key: "map", label: "MAP", decimals: 0, minAbs: 1, warn: (n) => n < 65 },
  { key: "pp", label: "Pulse P", decimals: 0, minAbs: 1.5 },
  { key: "recircPct", label: "Recirc", decimals: 0, minAbs: 2, warn: (n) => n >= 25 },
];

function n(state: SimState, key: string): number {
  return state.values[key] ?? 0;
}

function fmt(value: number, decimals: number) {
  return value.toFixed(decimals);
}

function isVa(state: SimState) {
  return !!state.flags.vaMode;
}

function controlTitle(key: string, from: SimState, to: SimState): string {
  const a = from.values;
  const b = to.values;
  switch (key) {
    case "rpm":
      return `RPM ${Math.round(a.rpm ?? 0)} → ${Math.round(b.rpm ?? 0)}`;
    case "fdo2":
      return `FdO₂ ${(a.fdo2 ?? 0).toFixed(2)} → ${(b.fdo2 ?? 0).toFixed(2)}`;
    case "sweep":
      return `Sweep ${(a.sweep ?? 0).toFixed(1)} → ${(b.sweep ?? 0).toFixed(1)} L`;
    case "mode":
      return `Circuit ${isVa(from) ? "VA" : "VV"} → ${isVa(to) ? "VA" : "VV"}`;
    default:
      return "Setting changed";
  }
}

function teaching(key: string, from: SimState, to: SimState): { body: string; watch: string } {
  const va = isVa(to);
  const up = (k: string) => n(to, k) > n(from, k) + 0.05;

  if (key === "rpm") {
    if (up("rpm")) {
      return {
        body: va
          ? "Higher RPM raises target flow (≈ RPM/1000 × 1.18 L). On VA, arterial return is blood pressure — MAP climbs with flow. Venous drainage is the ceiling: if RPM outruns filling, Pven dives and the line chatters."
          : "Higher RPM raises target flow (≈ RPM/1000 × 1.18 L). On VV, more effective flow mixes oxygenated blood into native CO, so SpO₂ rises. Drainage limits you — if RPM outruns venous return, Pven goes steeply negative and the circuit chatters.",
        watch: va
          ? "Circuit flow and MAP. Watch Pven for chatter."
          : "Circuit flow and SpO₂. Watch Pven for chatter.",
      };
    }
    return {
      body: va
        ? "Lower RPM drops circuit flow. Arterial support falls, so MAP falls. Pulse pressure may widen as native ejection carries more of the beat."
        : "Lower RPM drops effective ECMO flow. Native lung must carry more of the gas exchange — SpO₂ falls unless the lungs are already recovered. Recirculation usually eases as flow comes down.",
      watch: va ? "MAP and pulse pressure. Flow on the circuit." : "SpO₂ and flow. Recirculation may fall.",
    };
  }

  if (key === "fdo2") {
    if (up("fdo2")) {
      return {
        body: "FdO₂ is the blender to the membrane — oxygen, not flow. Post-membrane sat rises, then patient SpO₂. The circuit drawing does not change. Sweep is still the CO₂ knob.",
        watch: "SpO₂ and SvO₂. Flow and Pven stay put.",
      };
    }
    return {
      body: "Lower FdO₂. Post-membrane oxygen content falls, so SpO₂ falls toward native lung sat. Flow is unchanged. On a recovering lung this is how you wean the blender; on a dead lung it is not.",
      watch: "SpO₂. The circuit flow number will not move.",
    };
  }

  if (key === "sweep") {
    if (up("sweep")) {
      return {
        body: "Sweep gas across the membrane is how ECMO clears CO₂. Minute ventilation of the circuit goes up, PaCO₂ falls, pH rises. Oxygenation barely moves — that is FdO₂ and effective flow.",
        watch: "PaCO₂ and pH on the ABG. SpO₂ should stay put.",
      };
    }
    return {
      body: "Less sweep. CO₂ clearance falls, PaCO₂ rises, pH falls. This is the usual wean of the gas blender’s CO₂ side once native ventilation returns.",
      watch: "PaCO₂ climbing. Flow unchanged.",
    };
  }

  if (key === "mode") {
    if (va) {
      return {
        body: "VA-ECMO: drain is venous, return is arterial. The pump now supports MAP. Pulse pressure often narrows. Watch the right hand — if the native heart recovers on poor lungs, the upper body can desat while the legs look pink (differential hypoxia).",
        watch: "MAP and pulse pressure. Right-hand SpO₂ if native ejection returns.",
      };
    }
    return {
      body: "VV-ECMO: drain and return are both venous. The pump does not support blood pressure. Flow and FdO₂ treat hypoxemia; sweep treats CO₂. Recirculation is the VV tax — pre-oxy SvO₂ that looks arterial is a clue.",
      watch: "SpO₂, SvO₂, and flow. MAP should barely move.",
    };
  }

  return {
    body: "The circuit and the patient have a new equilibrium. Read flow, then the gases, then the MAP.",
    watch: "Circuit Q, SpO₂, PaCO₂, MAP.",
  };
}

function metricDeltas(from: SimState, to: SimState): ChangeDelta[] {
  const va = isVa(to);
  const out: ChangeDelta[] = [];
  for (const m of METRICS) {
    if (m.key === "spo2Upper" && !va) continue;
    const a = n(from, m.key);
    const b = n(to, m.key);
    if (Math.abs(b - a) < m.minAbs) continue;
    const dir: ChangeDelta["dir"] = b > a + m.minAbs / 3 ? "up" : b < a - m.minAbs / 3 ? "down" : "flat";
    out.push({
      label: m.label,
      from: fmt(a, m.decimals),
      to: fmt(b, m.decimals),
      dir,
      warn: m.warn?.(b),
    });
  }
  return out.slice(0, 7);
}

export function explainEcmoChange(key: string, from: SimState, to: SimState): ChangeNote {
  const { body, watch } = teaching(key, from, to);
  return {
    title: controlTitle(key, from, to),
    body,
    watch,
    deltas: metricDeltas(from, to),
  };
}

const ECMO_KNOB: Record<string, string> = {
  rpm_up: "rpm",
  rpm_down: "rpm",
  fdo2_up: "fdo2",
  fdo2_down: "fdo2",
  sweep_up: "sweep",
  sweep_down: "sweep",
};

const ECMO_LESSON: Record<string, { body: string; watch: string }> = {
  fluid_bolus: {
    body: "A fluid bolus fills the venous side. On ECMO that is drainage: if flow was limited by an empty cava, Q rises and Pven gets less negative. On VA, MAP usually rises with that flow. Do not bolus a wet left ventricle.",
    watch: "Flow and Pven. MAP if this is VA.",
  },
  diurese: {
    body: "Removing volume lowers venous return. Flow falls and Pven goes more negative if you were already near the drainage limit. Diuresis is for a full patient, not a chattering circuit.",
    watch: "Flow down and Pven more negative means you took too much.",
  },
  transfuse: {
    body: "A unit of blood raises hemoglobin, so each litre of ECMO flow carries more oxygen. SpO₂ may barely move; delivery still rises. A very high Hb can nudge ΔP up.",
    watch: "Hb and SvO₂. ΔP if the oxygenator is already high.",
  },
  vasopressor_up: {
    body: "A vasopressor raises SVR and MAP. On VV the pump does not see that pressure. On VA, high afterload against arterial return can distend a non-ejecting LV.",
    watch: "MAP, and pulse pressure on VA.",
  },
  vasopressor_down: {
    body: "Less vasopressor, less afterload. MAP may fall. On VA a lower SVR can let the LV eject and widen the pulse pressure.",
    watch: "MAP. Pulse pressure if the heart is trying to eject.",
  },
  inotrope_up: {
    body: "An inotrope increases native ejection. Pulse pressure and native cardiac output rise. On VA with bad lungs, that native blood can desaturate the right hand while the legs stay pink.",
    watch: "Pulse pressure and right-hand SpO₂ on VA.",
  },
  inotrope_down: {
    body: "Less inotrope, less native stroke volume. Pulse pressure narrows. On VA the circuit carries more of the blood pressure.",
    watch: "Pulse pressure and MAP.",
  },
  vent_recruit: {
    body: "Better native lungs raise the saturation of blood the heart ejects. On VV that lifts patient SpO₂. On VA it is what protects the upper body from differential hypoxia.",
    watch: "SpO₂, and the right hand if this is VA.",
  },
  check_cannulas: {
    body: "Chatter and a deeply negative Pven often mean the drainage cannula is against a wall or the vessel is empty. Repositioning restores drainage without just turning RPM up into suction.",
    watch: "Pven and circuit flow.",
  },
  add_drainage: {
    body: "A second venous cannula raises the drainage ceiling. Flow can climb without driving Pven further negative.",
    watch: "Flow up, Pven less angry.",
  },
  exchange_oxygenator: {
    body: "A failing membrane shows a rising ΔP and poor post-membrane gas exchange. A new oxygenator drops ΔP and restores oxygen uptake and CO₂ clearance.",
    watch: "ΔP, SpO₂, and PaCO₂.",
  },
  cpr: {
    body: "VV-ECMO does not circulate blood. Chest compressions are the cardiac output until the rhythm returns. On VA the circuit is already perfusing; compressions still matter if flow is lost.",
    watch: "MAP and ETCO₂ while CPR is in progress.",
  },
  epi: {
    body: "Epinephrine constricts and stimulates. In arrest it may restore a pressure. On VA it can worsen LV distension if the aortic valve is not opening.",
    watch: "Rhythm and whether a pulse pressure appears.",
  },
  defibrillate: {
    body: "Shock a shockable rhythm. On VA, a loaded LV often fibrillates again until it is unloaded. The shock is not the whole treatment.",
    watch: "The rhythm. Recurrent VF means the LV is still full.",
  },
  deair_circuit: {
    body: "Air in the pump head or the arterial limb stops flow or embolizes. Clamp, de-air, then restart. Raising RPM while air is in the head does not fix it.",
    watch: "Bubble alarm clearing and flow coming back.",
  },
  hand_crank: {
    body: "The drive has failed. Hand crank restores some flow until the console is back. It is a bridge, not a repair.",
    watch: "Flow and MAP while you crank.",
  },
  lv_unload: {
    body: "On VA a non-ejecting LV still fills from bronchial and Thebesian blood. Unloading — vent, Impella, or septostomy — drops LV pressure and lung edema.",
    watch: "Pulse pressure, and the lungs. Right-hand sat if ejection returns.",
  },
  distal_perfusion: {
    body: "A femoral arterial cannula can steal the leg. A distal perfusion catheter restores foot flow. It does not change how much the heart is supported.",
    watch: "The cannulated leg, not the MAP.",
  },
  echo: {
    body: "Echo shows cannula position, LV size, and whether the aortic valve opens. Match it to Pven, pulse pressure, and a right-hand sat. The console alone will not tell you those.",
    watch: "What the echo found, next to the circuit numbers.",
  },
  abg_postmem: {
    body: "This gas is after the oxygenator, not the patient. A low PO₂ on FdO₂ 1.0 is membrane failure. A normal post-membrane gas with a hypoxic patient is lungs, recirculation, or low effective flow.",
    watch: "Post-membrane PaO₂ against patient SpO₂.",
  },
  adjust_anticoag_up: {
    body: "Clot in the oxygenator raises ΔP and can wreck gas exchange. More anticoagulation protects the circuit and raises the chance of bleeding.",
    watch: "ΔP, ACT, and the bleeding sites.",
  },
  adjust_anticoag_down: {
    body: "Easing anticoagulation is how you slow bleeding. The circuit is more likely to clot — ΔP is the early sign.",
    watch: "Bleeding, then ΔP.",
  },
  treat_fever: {
    body: "Fever raises oxygen consumption. Delivery that was adequate becomes a saturation gap. Treating the fever drops demand so the same flow goes further.",
    watch: "SpO₂ and SvO₂. Flow may not need to change.",
  },
  vav_config: {
    body: "V-AV adds a venous return to arterial ECMO so some oxygenated blood reaches the right heart and the lungs, which feed the upper body. The Hoffman clamp sets that split. RPM is only total flow.",
    watch: "Right-hand SpO₂ and the clamp, not the RPM.",
  },
  vva_config: {
    body: "The heart has failed on VV. An arterial return limb adds blood pressure. You now have two returns, and the split is a clamp problem.",
    watch: "MAP, and how much flow is arterial versus venous.",
  },
  gate_tighten: {
    body: "Tightening the venous-return Hoffman sends more ECMO blood down the artery. Arterial support rises. Upper-body saturation can fall because less oxygenated blood reaches the lungs.",
    watch: "Right-hand SpO₂ down, MAP up.",
  },
  gate_ease: {
    body: "Easing the clamp sends more oxygenated blood back to the right atrium. The upper body pinks up. Arterial support falls.",
    watch: "Right-hand SpO₂ up. MAP may fall.",
  },
  wean_trial: {
    body: "A wean trial drops support to see if the heart and lungs hold. If saturation or pressure falls, put the support back before lactate climbs.",
    watch: "SpO₂, MAP, and lactate over the next minute.",
  },
};

function caseFlavor(lines: string[]) {
  return lines
    .filter((line) =>
      /worsen|not tolerated|ROSC|fail|recirc|chatter|counterproductive|Goals met|CODE|rearres/i.test(line),
    )
    .join(" ");
}

export function explainEcmoAction(id: string, from: SimState, to: SimState, lines: string[]): ChangeNote {
  const flavor = caseFlavor(lines);
  const key = ECMO_KNOB[id];
  if (key) {
    const note = explainEcmoChange(key, from, to);
    return flavor ? { ...note, body: `${note.body} ${flavor}` } : note;
  }
  const lesson = ECMO_LESSON[id];
  const logged = lines.filter((line) => line && !/→/.test(line) && !/counterproductive/i.test(line));
  const finding = logged.filter((line) => line.length > 42).join(" ");
  return {
    title: (logged[0] ?? "Move").split(". ")[0].slice(0, 84),
    body: [lesson?.body, lesson ? finding : logged.join(" "), flavor].filter(Boolean).join(" "),
    watch: lesson?.watch ?? "Watch the numbers that moved.",
    deltas: metricDeltas(from, to),
  };
}
