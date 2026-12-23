/** 2022 ESC/ERS hemodynamic definitions used by the patient-education PH page. */

export const PH_MODES = ["normal", "precapillary", "postcapillary", "combined"] as const;
export type PhMode = (typeof PH_MODES)[number];

export const CIRCUIT_SEGMENTS = [
  "right-heart",
  "pulmonary-artery",
  "lung-arterioles",
  "lung-capillaries",
  "pulmonary-veins",
  "left-heart",
  "aorta",
  "body",
  "vena-cava",
] as const;
export type CircuitSegment = (typeof CIRCUIT_SEGMENTS)[number];

export const ESC_ERS_2022 = {
  /** Pulmonary hypertension: resting mPAP above this value (mmHg). */
  mPapPhMmHg: 20,
  /** Post-capillary involvement: PAWP above this value (mmHg). */
  pawpPostMmHg: 15,
  /** Pre-capillary involvement: PVR above this value (Wood units). */
  pvrPreWu: 2,
} as const;

export type Hemodynamics = {
  mPap: number;
  pawp: number;
  pvr: number;
  co: number;
};

export type PhClass = "normal" | "precapillary" | "ipcph" | "cpcph" | "unclassified";

export type ModeCopy = {
  id: PhMode;
  label: string;
  shortLabel: string;
  title: string;
  summary: string;
  analogy: string;
  whoHint: string;
  classification: PhClass;
};

export type SegmentVisual = {
  pressure: number;
  flow: number;
};

export type ModeVisual = {
  arterioleLumen: number;
  arterioleWall: number;
  veinLumen: number;
  capillaryCongestion: number;
  rvScale: number;
  leftHeartStiffness: number;
  segments: Record<CircuitSegment, SegmentVisual>;
};

export const SEGMENT_LABELS: Record<CircuitSegment, { title: string; short: string }> = {
  "right-heart": { title: "Right Heart (RA / RV)", short: "Right Heart" },
  "pulmonary-artery": { title: "Pulmonary Artery", short: "Pulm. Artery" },
  "lung-arterioles": { title: "Lung Arterioles (Pre-capillary)", short: "Arterioles" },
  "lung-capillaries": { title: "Lung Capillaries & Alveoli", short: "Capillaries" },
  "pulmonary-veins": { title: "Pulmonary Veins (Post-capillary)", short: "Pulm. Veins" },
  "left-heart": { title: "Left Heart (LA / LV)", short: "Left Heart" },
  aorta: { title: "Aorta", short: "Aorta" },
  body: { title: "Body / Systemic Capillaries", short: "Body" },
  "vena-cava": { title: "Vena Cava", short: "Vena Cava" },
};

export const MODE_HEMODYNAMICS: Record<PhMode, Hemodynamics> = {
  normal: { mPap: 15, pawp: 9, pvr: 1.2, co: 5.0 },
  precapillary: { mPap: 45, pawp: 10, pvr: 8.8, co: 4.0 },
  postcapillary: { mPap: 32, pawp: 22, pvr: 1.8, co: 5.5 },
  combined: { mPap: 50, pawp: 24, pvr: 5.8, co: 4.5 },
};

export const MODE_COPY: Record<PhMode, ModeCopy> = {
  normal: {
    id: "normal",
    label: "Normal",
    shortLabel: "Normal",
    title: "Normal lung circulation",
    summary:
      "Lung vessels are open and relaxed. Pressure stays low, and both sides of the heart pump smoothly.",
    analogy:
      "Like an open highway: blood moves freely from the right heart, through the lungs, and into the left heart.",
    whoHint: "Not pulmonary hypertension",
    classification: "normal",
  },
  precapillary: {
    id: "precapillary",
    label: "Pre-capillary PH",
    shortLabel: "Pre-capillary",
    title: "Pre-capillary pulmonary hypertension",
    summary:
      "The problem starts before the lung capillaries. Lung arterioles narrow and stiffen, so pressure builds in the pulmonary artery and right heart. The left heart stays normal.",
    analogy:
      "Like highway lanes narrowing before a bridge: traffic piles up on the approach, while the road after the bridge stays clear.",
    whoHint: "WHO Groups 1, 3, and 4",
    classification: "precapillary",
  },
  postcapillary: {
    id: "postcapillary",
    label: "Post-capillary PH",
    shortLabel: "Post-capillary",
    title: "Isolated post-capillary pulmonary hypertension",
    summary:
      "The backup starts after the lung capillaries, usually from a stiff or weakened left heart (or a valve). Pressure backs up through the pulmonary veins and lung capillaries into the right heart.",
    analogy:
      "Like traffic backing up from a blocked exit ramp: the jam starts at the destination and fills the road behind it.",
    whoHint: "WHO Group 2 (left-heart disease)",
    classification: "ipcph",
  },
  combined: {
    id: "combined",
    label: "Combined PH",
    shortLabel: "Combined",
    title: "Combined pre- and post-capillary pulmonary hypertension",
    summary:
      "It starts with left-heart backup. Over time the lung arteries before the capillaries also narrow and stiffen, creating a two-part bottleneck.",
    analogy:
      "Like an exit-ramp jam that later causes the approach lanes to narrow too: backup from the left heart, plus a second squeeze before the capillaries.",
    whoHint: "Often longstanding WHO Group 2 with a pre-capillary component",
    classification: "cpcph",
  },
};

export const HEMODYNAMIC_DEFINITIONS: Record<
  PhClass,
  { name: string; rule: string; groups?: string }
> = {
  normal: {
    name: "Normal",
    rule: "mPAP ≤ 20 mmHg, PAWP ≤ 15 mmHg, PVR ≤ 2 WU",
  },
  precapillary: {
    name: "Pre-capillary PH",
    rule: "mPAP > 20 mmHg, PAWP ≤ 15 mmHg, PVR > 2 WU",
    groups: "WHO Groups 1, 3, 4",
  },
  ipcph: {
    name: "Isolated post-capillary PH (IpcPH)",
    rule: "mPAP > 20 mmHg, PAWP > 15 mmHg, PVR ≤ 2 WU",
    groups: "WHO Group 2",
  },
  cpcph: {
    name: "Combined pre- & post-capillary PH (CpcPH)",
    rule: "mPAP > 20 mmHg, PAWP > 15 mmHg, PVR > 2 WU",
  },
  unclassified: {
    name: "Unclassified PH",
    rule: "mPAP > 20 mmHg, PAWP ≤ 15 mmHg, PVR ≤ 2 WU",
  },
};

const SEGMENT_COPY: Record<PhMode, Record<CircuitSegment, string>> = {
  normal: {
    "right-heart":
      "The right atrium and right ventricle collect used blood and pump it gently into the lungs. The muscle is relaxed and the chamber is a normal size.",
    "pulmonary-artery":
      "The pulmonary artery carries blood from the right heart to the lungs at low pressure, so the vessel wall stays soft and open.",
    "lung-arterioles":
      "These small lung arteries are wide and flexible. They offer little resistance, so blood enters the capillaries easily.",
    "lung-capillaries":
      "This is the landmark in the middle of the circuit. Capillaries wrap the air sacs so oxygen can enter the blood before it heads to the left heart.",
    "pulmonary-veins":
      "Pulmonary veins carry freshly oxygenated blood to the left heart. They are open, and pressure here stays low.",
    "left-heart":
      "The left atrium and left ventricle receive oxygen-rich blood and pump it to the body. Filling and emptying are smooth.",
    aorta:
      "The aorta carries oxygen-rich blood from the left ventricle out to the body. In a normal circuit this vessel is open and the pressure is the familiar body blood pressure.",
    body:
      "In the body capillaries, oxygen-rich blood delivers oxygen to the tissues and turns oxygen-poor again before returning to the right heart.",
    "vena-cava":
      "The vena cava brings used, oxygen-poor blood back to the right atrium so the right heart can send it through the lungs again.",
  },
  precapillary: {
    "right-heart":
      "The right ventricle has to push against high lung-artery pressure. It works harder and can enlarge or strain, even though the left heart is fine.",
    "pulmonary-artery":
      "Pressure builds here because blood cannot pass easily through the narrowed lung arterioles downstream.",
    "lung-arterioles":
      "This is the bottleneck. The arterioles before the capillaries are narrowed and thickened, which is why this pattern is called pre-capillary.",
    "lung-capillaries":
      "The capillaries themselves are not the starting problem. Blood that does get through can still pick up oxygen, but less blood arrives.",
    "pulmonary-veins":
      "After the capillaries, the veins stay relatively calm. Pressure has not backed up from the left heart.",
    "left-heart":
      "The left heart looks normal. It is filling and pumping as usual; the high pressure is confined to the lung arteries and right heart.",
    aorta:
      "The aorta and body circuit are not the starting problem. Less blood may leave the left heart if the strained right heart cannot send enough blood through the lungs.",
    body:
      "Body capillaries still deliver oxygen, but flow can be lower because the bottleneck is upstream in the lung arteries.",
    "vena-cava":
      "Blood still returns to the right heart. If the right ventricle is straining, return can back up and patients may notice swelling.",
  },
  postcapillary: {
    "right-heart":
      "Backup from the left side eventually reaches the right heart. The right ventricle sees higher pulmonary pressure even though the lung arteries themselves are not the first problem.",
    "pulmonary-artery":
      "Pulmonary artery pressure rises because pressure is transmitted backward from congested veins and capillaries.",
    "lung-arterioles":
      "The arterioles are not the main bottleneck in isolated post-capillary PH. Resistance stays relatively low; the vessels may look full because of the backup.",
    "lung-capillaries":
      "Capillaries become congested as pressure backs up from the left heart. Patients may feel short of breath because the lungs are wetter and stiffer.",
    "pulmonary-veins":
      "This is where the backup first shows. Pulmonary veins distend after the capillaries because the left heart cannot accept blood easily.",
    "left-heart":
      "A stiff or weakened left heart, or a valve problem, is the source. Blood waits in the left atrium and pressure travels backward into the lungs.",
    aorta:
      "The aorta still carries blood to the body, but a weak or stiff left ventricle may not pump as strongly as usual.",
    body:
      "The body still receives oxygen, yet congestion that started in the left heart can leave patients tired and short of breath.",
    "vena-cava":
      "Return blood still reaches the right atrium. If backup has traveled all the way around, the right heart also sees higher pressure.",
  },
  combined: {
    "right-heart":
      "The right ventricle faces a double load: backup from the left heart plus narrowed lung arteries. Strain and enlargement are often more pronounced.",
    "pulmonary-artery":
      "Pulmonary artery pressure is high from both directions — resistance before the capillaries and backup after them.",
    "lung-arterioles":
      "Over time these pre-capillary vessels narrow and stiffen, adding a second bottleneck on top of the left-heart backup.",
    "lung-capillaries":
      "Capillaries sit between two problems: congested from the left-heart backup, and fed through narrowed arterioles.",
    "pulmonary-veins":
      "Veins stay distended because the left heart is still the original source of the backup.",
    "left-heart":
      "The left heart remains stiff or weak. Combined PH starts here, then the lung arteries remodel and make the circuit harder still.",
    aorta:
      "Forward flow to the body can fall because both the left heart and the lung vessels are limiting the circuit.",
    body:
      "Tissues may get less flow because blood is held up in the lungs by two bottlenecks, not just one.",
    "vena-cava":
      "The vena cava still returns blood to a strained right heart that is pumping against high lung pressure.",
  },
};

export function isPhMode(value: string): value is PhMode {
  return (PH_MODES as readonly string[]).includes(value);
}

export function isCircuitSegment(value: string): value is CircuitSegment {
  return (CIRCUIT_SEGMENTS as readonly string[]).includes(value);
}

export function pvrFromPressures(mPap: number, pawp: number, co: number): number {
  if (co <= 0) return Number.POSITIVE_INFINITY;
  return (mPap - pawp) / co;
}

/**
 * 2022 ESC/ERS resting hemodynamic classification.
 * PH requires mPAP > 20 mmHg. PAWP > 15 marks a post-capillary component.
 * PVR > 2 WU marks a pre-capillary component.
 */
export function classifyHemodynamics(hemo: Pick<Hemodynamics, "mPap" | "pawp" | "pvr">): PhClass {
  const ph = hemo.mPap > ESC_ERS_2022.mPapPhMmHg;
  if (!ph) return "normal";
  const post = hemo.pawp > ESC_ERS_2022.pawpPostMmHg;
  const pre = hemo.pvr > ESC_ERS_2022.pvrPreWu;
  if (post && pre) return "cpcph";
  if (post) return "ipcph";
  if (pre) return "precapillary";
  return "unclassified";
}

export function classifyMode(mode: PhMode): PhClass {
  return classifyHemodynamics(MODE_HEMODYNAMICS[mode]);
}

export function definitionForMode(mode: PhMode) {
  return HEMODYNAMIC_DEFINITIONS[MODE_COPY[mode].classification];
}

export function segmentExplanation(mode: PhMode, segment: CircuitSegment): string {
  return SEGMENT_COPY[mode][segment];
}

export function modeVisual(mode: PhMode): ModeVisual {
  switch (mode) {
    case "normal":
      return {
        arterioleLumen: 1,
        arterioleWall: 1,
        veinLumen: 1,
        capillaryCongestion: 0,
        rvScale: 1,
        leftHeartStiffness: 0,
        segments: {
          "right-heart": { pressure: 0.12, flow: 1 },
          "pulmonary-artery": { pressure: 0.14, flow: 1 },
          "lung-arterioles": { pressure: 0.12, flow: 1 },
          "lung-capillaries": { pressure: 0.1, flow: 1 },
          "pulmonary-veins": { pressure: 0.1, flow: 1 },
          "left-heart": { pressure: 0.12, flow: 1 },
          aorta: { pressure: 0.12, flow: 1 },
          body: { pressure: 0.1, flow: 1 },
          "vena-cava": { pressure: 0.12, flow: 1 },
        },
      };
    case "precapillary":
      return {
        arterioleLumen: 0.28,
        arterioleWall: 2.1,
        veinLumen: 1,
        capillaryCongestion: 0.12,
        rvScale: 1.38,
        leftHeartStiffness: 0,
        segments: {
          "right-heart": { pressure: 0.86, flow: 0.55 },
          "pulmonary-artery": { pressure: 0.92, flow: 0.5 },
          "lung-arterioles": { pressure: 0.95, flow: 0.28 },
          "lung-capillaries": { pressure: 0.22, flow: 0.48 },
          "pulmonary-veins": { pressure: 0.16, flow: 0.7 },
          "left-heart": { pressure: 0.14, flow: 0.78 },
          aorta: { pressure: 0.14, flow: 0.78 },
          body: { pressure: 0.12, flow: 0.76 },
          "vena-cava": { pressure: 0.28, flow: 0.7 },
        },
      };
    case "postcapillary":
      return {
        arterioleLumen: 1.02,
        arterioleWall: 1.05,
        veinLumen: 1.85,
        capillaryCongestion: 0.95,
        rvScale: 1.18,
        leftHeartStiffness: 0.9,
        segments: {
          "right-heart": { pressure: 0.62, flow: 0.62 },
          "pulmonary-artery": { pressure: 0.7, flow: 0.6 },
          "lung-arterioles": { pressure: 0.68, flow: 0.58 },
          "lung-capillaries": { pressure: 0.84, flow: 0.42 },
          "pulmonary-veins": { pressure: 0.9, flow: 0.36 },
          "left-heart": { pressure: 0.88, flow: 0.5 },
          aorta: { pressure: 0.2, flow: 0.55 },
          body: { pressure: 0.16, flow: 0.55 },
          "vena-cava": { pressure: 0.4, flow: 0.58 },
        },
      };
    case "combined":
      return {
        arterioleLumen: 0.26,
        arterioleWall: 2.15,
        veinLumen: 1.9,
        capillaryCongestion: 1,
        rvScale: 1.42,
        leftHeartStiffness: 0.95,
        segments: {
          "right-heart": { pressure: 0.94, flow: 0.4 },
          "pulmonary-artery": { pressure: 0.97, flow: 0.36 },
          "lung-arterioles": { pressure: 0.98, flow: 0.22 },
          "lung-capillaries": { pressure: 0.9, flow: 0.3 },
          "pulmonary-veins": { pressure: 0.93, flow: 0.28 },
          "left-heart": { pressure: 0.92, flow: 0.42 },
          aorta: { pressure: 0.22, flow: 0.44 },
          body: { pressure: 0.16, flow: 0.44 },
          "vena-cava": { pressure: 0.48, flow: 0.46 },
        },
      };
  }
}

export function formatHemo(hemo: Hemodynamics) {
  return {
    mPap: `${hemo.mPap} mmHg`,
    pawp: `${hemo.pawp} mmHg`,
    pvr: `${hemo.pvr.toFixed(1)} WU`,
    co: `${hemo.co.toFixed(1)} L/min`,
  };
}

export const EDUCATION_TOPICS = [
  {
    slug: "pulmonary-hypertension",
    to: "/patient-education/pulmonary-hypertension" as const,
    title: "Pulmonary Hypertension",
    blurb:
      "See how blood moves from the right heart, through the lungs, and into the left heart — and how pre-capillary, post-capillary, and combined PH change that path.",
  },
  {
    slug: "dyspnea-hyperinflation",
    to: "/patient-education/dyspnea-hyperinflation" as const,
    title: "Dyspnea & Pulmonary Hyperinflation",
    blurb:
      "See why shortness of breath worsens with walking or stairs when lungs trap air — and how slowing down with pursed-lip breathing lets that trapped air escape.",
  },
] as const;
