export type PacKind =
  | "normal"
  | "tamponade"
  | "largeV"
  | "overwedge"
  | "strain"
  | "low"
  | "largeA"
  | "afib"
  | "stillPa"
  | "high"
  | "constrict"
  | "cannon";

/** Kept as an alias so the live console can import the same union. */
export type WaveKind = PacKind;

export type PacChannel = "ra" | "rv" | "pa" | "pcwp";

export function bump(t: number, center: number, width: number, amp: number) {
  const d = (t - center) / width;
  return amp * Math.exp(-d * d);
}

export function wrap01(t: number) {
  return ((t % 1) + 1) % 1;
}

export function raShape(t: number, kind: PacKind): number {
  const u = wrap01(t);
  const a = bump(u, 0.16, 0.055, 1);
  const c = bump(u, 0.3, 0.035, 0.28);
  const v = bump(u, 0.62, 0.07, 0.72);
  const x = -bump(u, 0.4, 0.06, 0.42);
  const y = -bump(u, 0.78, 0.06, 0.48);
  if (kind === "tamponade") {
    return 0.62 + a * 0.22 + c * 0.08 + v * 0.2 + x * 0.22 + y * 0.04;
  }
  if (kind === "largeV") {
    return 0.38 + a * 0.22 + c * 0.08 + v * 0.55 + x * 0.12 + y * 0.28;
  }
  if (kind === "cannon") {
    return 0.36 + a * 0.78 + c * 0.06 + v * 0.18 + x * 0.14 + y * 0.12;
  }
  if (kind === "afib") {
    return 0.38 + v * 0.34 + y * 0.16 + Math.sin(u * 18) * 0.015;
  }
  if (kind === "constrict") {
    return 0.5 + a * 0.2 + v * 0.22 + x * 0.18 + y * 0.38;
  }
  if (kind === "low") {
    return 0.18 + a * 0.16 + v * 0.12 + x * 0.06 + y * 0.06;
  }
  if (kind === "high") {
    return 0.52 + a * 0.28 + c * 0.08 + v * 0.26 + x * 0.12 + y * 0.14;
  }
  return 0.4 + a * 0.38 + c * 0.1 + v * 0.28 + x * 0.16 + y * 0.2;
}

export function rvShape(t: number, kind: PacKind): number {
  const u = wrap01(t);
  const sys = bump(u, 0.34, 0.09, 1);
  const a = bump(u, 0.12, 0.04, 0.12);
  if (kind === "tamponade") {
    return 0.38 + sys * 0.42 + a * 0.08;
  }
  if (kind === "strain") {
    return 0.12 + sys * 0.86 + a * 0.1;
  }
  if (kind === "constrict") {
    return 0.36 + sys * 0.48 + a * 0.06 + bump(u, 0.55, 0.08, 0.08);
  }
  if (kind === "low") {
    return 0.08 + sys * 0.28;
  }
  if (kind === "high") {
    return 0.18 + sys * 0.72 + a * 0.1;
  }
  return 0.08 + sys * 0.82 + a * 0.08;
}

export function paShape(t: number, kind: PacKind): number {
  const u = wrap01(t);
  const sys = bump(u, 0.36, 0.08, 1);
  const notch = bump(u, 0.5, 0.03, 0.18);
  const dias = 0.28 + (1 - u) * 0.08;
  if (kind === "strain") {
    return 0.22 + sys * 0.72 + notch * 0.08;
  }
  if (kind === "tamponade") {
    return 0.42 + sys * 0.28 + notch * 0.06;
  }
  if (kind === "constrict") {
    return 0.4 + sys * 0.32 + notch * 0.08;
  }
  if (kind === "low") {
    return 0.12 + sys * 0.22 + notch * 0.04;
  }
  if (kind === "high") {
    return 0.34 + sys * 0.48 + notch * 0.1 + dias * 0.12;
  }
  return 0.22 + sys * 0.55 + notch * 0.1 + dias * 0.15;
}

export function pcwpShape(t: number, kind: PacKind): number {
  const u = wrap01(t);
  const a = bump(u, 0.2, 0.055, 0.85);
  const v = bump(u, 0.66, 0.075, 0.7);
  const x = -bump(u, 0.42, 0.055, 0.3);
  const y = -bump(u, 0.82, 0.055, 0.32);
  if (kind === "largeV") {
    return 0.32 + a * 0.18 + v * 0.78 + x * 0.08 + y * 0.22;
  }
  if (kind === "largeA") {
    return 0.34 + a * 0.7 + v * 0.2 + x * 0.1 + y * 0.08;
  }
  if (kind === "cannon") {
    return 0.32 + a * 0.88 + v * 0.16 + x * 0.1 + y * 0.1;
  }
  if (kind === "afib") {
    const jitter = bump(u, 0.58 + Math.sin(t * 3.1) * 0.04, 0.08, 0.62);
    return 0.36 + jitter * 0.42 + y * 0.12;
  }
  if (kind === "overwedge") {
    return 0.78 + Math.sin(u * Math.PI * 2) * 0.025;
  }
  if (kind === "stillPa") {
    return paShape(t, "normal") * 0.92;
  }
  if (kind === "tamponade") {
    return 0.6 + a * 0.16 + v * 0.16 + x * 0.14 + y * 0.03;
  }
  if (kind === "constrict") {
    return 0.52 + a * 0.16 + v * 0.18 + x * 0.14 + y * 0.4 + bump(u, 0.92, 0.08, 0.08);
  }
  if (kind === "strain") {
    return 0.22 + a * 0.18 + v * 0.14 + x * 0.08 + y * 0.08;
  }
  if (kind === "low") {
    return 0.14 + a * 0.12 + v * 0.1;
  }
  if (kind === "high") {
    return 0.58 + a * 0.26 + v * 0.3 + x * 0.1 + y * 0.12;
  }
  return 0.38 + a * 0.32 + v * 0.28 + x * 0.12 + y * 0.14;
}

export function shapeFor(channel: PacChannel) {
  if (channel === "ra") return raShape;
  if (channel === "rv") return rvShape;
  if (channel === "pa") return paShape;
  return pcwpShape;
}

export function pathFor(
  channel: PacChannel,
  kind: PacKind,
  cycles: number,
  w: number,
  h: number,
  samples = 220,
): string {
  const fn = shapeFor(channel);
  let d = "";
  for (let i = 0; i <= samples; i++) {
    const x = (i / samples) * w;
    const t = (i / samples) * cycles;
    const y = h - fn(t, kind) * (h - 8) - 4;
    d += i === 0 ? `M ${x.toFixed(1)} ${y.toFixed(1)}` : ` L ${x.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}
