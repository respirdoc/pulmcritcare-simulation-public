import { useEffect } from "react";

export type AlarmLevel = "crisis" | "arrest";

type AlarmInput = {
  alarms: string[];
  arrested?: boolean;
  outcome?: string;
  map?: number;
};

/**
 * Bedside-monitor crisis vs arrest. High-priority IEC-style tone for
 * pre-arrest / tension / air lock; faster burst once the patient has arrested.
 */
export function arrestAlarmFromState(input: AlarmInput): { active: boolean; level: AlarmLevel } {
  const playing = input.outcome == null || input.outcome === "playing";
  if (!playing) return { active: false, level: "crisis" };
  if (input.arrested || input.alarms.includes("CODE BLUE")) {
    return { active: true, level: "arrest" };
  }
  if (
    input.alarms.includes("PRE-ARREST") ||
    input.alarms.includes("AIR EMBOLUS") ||
    input.alarms.includes("TENSION")
  ) {
    return { active: true, level: "crisis" };
  }
  if (typeof input.map === "number" && input.map <= 45) {
    return { active: true, level: "crisis" };
  }
  return { active: false, level: "crisis" };
}

export function useMonitorAlarm(active: boolean, level: AlarmLevel = "crisis", muted = false) {
  useEffect(() => {
    armAudioUnlock();
  }, []);

  useEffect(() => {
    if (active && !muted) startMonitorAlarm(level);
    else stopMonitorAlarm();
    return () => stopMonitorAlarm();
  }, [active, level, muted]);
}

const CRISIS_HZ = 988;
const ARREST_HZ = 1175;
const PULSE_SEC = 0.1;
const PULSE_GAP = 0.1;
const MID_GAP = 0.3;
const CRISIS_PERIOD = 2.55;
const ARREST_PERIOD = 1.15;

let audio: AudioContext | null = null;
let master: GainNode | null = null;
let timer: number | null = null;
let playing = false;
let currentLevel: AlarmLevel = "crisis";
let unlockArmed = false;
let visibilityBound = false;

function getAudio(): { ctx: AudioContext; master: GainNode } | null {
  if (typeof window === "undefined") return null;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AC) return null;
  if (!audio) {
    audio = new AC();
    master = audio.createGain();
    master.gain.value = 0.085;
    master.connect(audio.destination);
  }
  return { ctx: audio, master: master! };
}

function armAudioUnlock() {
  if (unlockArmed || typeof window === "undefined") return;
  unlockArmed = true;
  const resume = () => {
    const a = getAudio();
    if (a && a.ctx.state === "suspended") void a.ctx.resume();
  };
  window.addEventListener("pointerdown", resume);
  window.addEventListener("keydown", resume);
}

function beep(ctx: AudioContext, dest: GainNode, when: number, freq: number, dur: number) {
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = "square";
  osc.frequency.value = freq;
  osc2.type = "triangle";
  osc2.frequency.value = freq * 2;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(0.55, when + 0.008);
  g.gain.setValueAtTime(0.55, when + Math.max(0.02, dur - 0.025));
  g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
  osc.connect(g);
  osc2.connect(g);
  g.connect(dest);
  osc.start(when);
  osc2.start(when);
  osc.stop(when + dur + 0.02);
  osc2.stop(when + dur + 0.02);
}

function scheduleBurst(ctx: AudioContext, dest: GainNode, level: AlarmLevel) {
  const t0 = ctx.currentTime + 0.02;
  const freq = level === "arrest" ? ARREST_HZ : CRISIS_HZ;
  const times = [
    0,
    PULSE_SEC + PULSE_GAP,
    2 * (PULSE_SEC + PULSE_GAP),
    2 * (PULSE_SEC + PULSE_GAP) + PULSE_SEC + MID_GAP,
    2 * (PULSE_SEC + PULSE_GAP) + PULSE_SEC + MID_GAP + PULSE_SEC + PULSE_GAP,
  ];
  for (const dt of times) beep(ctx, dest, t0 + dt, freq, PULSE_SEC);
}

function loop() {
  if (!playing) return;
  const a = getAudio();
  if (!a) return;
  if (typeof document !== "undefined" && document.hidden) {
    timer = window.setTimeout(loop, 400);
    return;
  }
  if (a.ctx.state === "running") scheduleBurst(a.ctx, a.master, currentLevel);
  const period = currentLevel === "arrest" ? ARREST_PERIOD : CRISIS_PERIOD;
  timer = window.setTimeout(loop, period * 1000);
}

export function startMonitorAlarm(level: AlarmLevel) {
  currentLevel = level;
  if (playing) return;
  playing = true;
  const a = getAudio();
  if (a && a.ctx.state === "suspended") void a.ctx.resume();
  if (!visibilityBound && typeof document !== "undefined") {
    visibilityBound = true;
    document.addEventListener("visibilitychange", () => {
      if (!playing) return;
      if (!document.hidden) {
        const again = getAudio();
        if (again && again.ctx.state === "suspended") void again.ctx.resume();
      }
    });
  }
  if (timer != null) window.clearTimeout(timer);
  loop();
}

export function stopMonitorAlarm() {
  playing = false;
  if (timer != null) {
    window.clearTimeout(timer);
    timer = null;
  }
}