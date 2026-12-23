export type DayPhase = 'sunset' | 'dusk' | 'night' | 'dawn' | 'day';

export interface DayCycleLook {
  phase: DayPhase;
  cycleT: number;
  zenith: readonly [number, number, number];
  mid: readonly [number, number, number];
  horizon: readonly [number, number, number];
  ground: readonly [number, number, number];
  fog: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  fillColor: number;
  fillIntensity: number;
  lampBoost: number;
}

/** 騎乘時間壓縮成約 8 分鐘一輪的日夜進程，開局維持夕陽。 */
export const DAY_CYCLE_SEC = 480;

const LOOKS: Record<DayPhase, Omit<DayCycleLook, 'phase' | 'cycleT' | 'lampBoost'>> = {
  sunset: {
    zenith: [0.22, 0.24, 0.52],
    mid: [0.95, 0.42, 0.28],
    horizon: [1.0, 0.62, 0.28],
    ground: [0.28, 0.14, 0.1],
    fog: 0xe08958,
    fogNear: 28,
    fogFar: 118,
    sunColor: 0xffb070,
    sunIntensity: 1.55,
    hemiSky: 0xffc8a0,
    hemiGround: 0x3a2418,
    hemiIntensity: 0.72,
    fillColor: 0x88a0c8,
    fillIntensity: 0.28,
  },
  dusk: {
    zenith: [0.1, 0.12, 0.32],
    mid: [0.55, 0.24, 0.28],
    horizon: [0.72, 0.32, 0.22],
    ground: [0.12, 0.08, 0.1],
    fog: 0x6a3a42,
    fogNear: 22,
    fogFar: 96,
    sunColor: 0xff7a4a,
    sunIntensity: 0.72,
    hemiSky: 0x6a5080,
    hemiGround: 0x1a1014,
    hemiIntensity: 0.42,
    fillColor: 0x405070,
    fillIntensity: 0.22,
  },
  night: {
    zenith: [0.03, 0.05, 0.12],
    mid: [0.08, 0.1, 0.22],
    horizon: [0.12, 0.14, 0.24],
    ground: [0.04, 0.04, 0.06],
    fog: 0x121826,
    fogNear: 16,
    fogFar: 78,
    sunColor: 0x8aa0d0,
    sunIntensity: 0.22,
    hemiSky: 0x243050,
    hemiGround: 0x08080c,
    hemiIntensity: 0.28,
    fillColor: 0x304060,
    fillIntensity: 0.18,
  },
  dawn: {
    zenith: [0.28, 0.38, 0.62],
    mid: [0.92, 0.55, 0.42],
    horizon: [0.98, 0.72, 0.48],
    ground: [0.22, 0.16, 0.12],
    fog: 0xd8a888,
    fogNear: 26,
    fogFar: 112,
    sunColor: 0xffc090,
    sunIntensity: 1.05,
    hemiSky: 0xffd0b0,
    hemiGround: 0x3a2a20,
    hemiIntensity: 0.58,
    fillColor: 0x90a8c8,
    fillIntensity: 0.26,
  },
  day: {
    zenith: [0.38, 0.62, 0.92],
    mid: [0.62, 0.78, 0.92],
    horizon: [0.78, 0.86, 0.92],
    ground: [0.32, 0.3, 0.24],
    fog: 0xb8c8d4,
    fogNear: 34,
    fogFar: 130,
    sunColor: 0xfff2d8,
    sunIntensity: 1.7,
    hemiSky: 0xd8ecff,
    hemiGround: 0x4a4030,
    hemiIntensity: 0.82,
    fillColor: 0xa8c0d8,
    fillIntensity: 0.32,
  },
};

const PHASE_STOPS: { t: number; phase: DayPhase }[] = [
  { t: 0, phase: 'sunset' },
  { t: 0.16, phase: 'dusk' },
  { t: 0.3, phase: 'night' },
  { t: 0.58, phase: 'dawn' },
  { t: 0.72, phase: 'day' },
  { t: 0.9, phase: 'sunset' },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerp3(
  a: readonly [number, number, number],
  b: readonly [number, number, number],
  t: number,
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

function lerpHex(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(lerp(ar, br, t));
  const g = Math.round(lerp(ag, bg, t));
  const bl = Math.round(lerp(ab, bb, t));
  return (r << 16) | (g << 8) | bl;
}

export function wrapCycleT(elapsedSec: number, cycleSec = DAY_CYCLE_SEC): number {
  const cycle = cycleSec > 0 ? cycleSec : DAY_CYCLE_SEC;
  const t = Number.isFinite(elapsedSec) ? Math.max(0, elapsedSec) : 0;
  return (t % cycle) / cycle;
}

export function phaseAtCycleT(cycleT: number): DayPhase {
  const t = ((cycleT % 1) + 1) % 1;
  let current: DayPhase = 'sunset';
  for (const stop of PHASE_STOPS) {
    if (t >= stop.t) current = stop.phase;
  }
  return current;
}

function nextStop(cycleT: number): { from: DayPhase; to: DayPhase; localT: number } {
  const t = ((cycleT % 1) + 1) % 1;
  for (let i = 0; i < PHASE_STOPS.length; i++) {
    const cur = PHASE_STOPS[i]!;
    const nxt = PHASE_STOPS[i + 1] ?? { t: 1, phase: 'sunset' as DayPhase };
    if (t >= cur.t && t < nxt.t) {
      const span = Math.max(1e-6, nxt.t - cur.t);
      return { from: cur.phase, to: nxt.phase, localT: (t - cur.t) / span };
    }
  }
  return { from: 'sunset', to: 'sunset', localT: 0 };
}

export function rideDayCycle(elapsedSec: number): DayCycleLook {
  const cycleT = wrapCycleT(elapsedSec);
  const { from, to, localT } = nextStop(cycleT);
  const a = LOOKS[from];
  const b = LOOKS[to];
  const phase = phaseAtCycleT(cycleT);
  const lampBoost = phase === 'night' ? 1.8 : phase === 'dusk' || phase === 'dawn' ? 1.25 : 1;
  return {
    phase,
    cycleT,
    zenith: lerp3(a.zenith, b.zenith, localT),
    mid: lerp3(a.mid, b.mid, localT),
    horizon: lerp3(a.horizon, b.horizon, localT),
    ground: lerp3(a.ground, b.ground, localT),
    fog: lerpHex(a.fog, b.fog, localT),
    fogNear: lerp(a.fogNear, b.fogNear, localT),
    fogFar: lerp(a.fogFar, b.fogFar, localT),
    sunColor: lerpHex(a.sunColor, b.sunColor, localT),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, localT),
    hemiSky: lerpHex(a.hemiSky, b.hemiSky, localT),
    hemiGround: lerpHex(a.hemiGround, b.hemiGround, localT),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, localT),
    fillColor: lerpHex(a.fillColor, b.fillColor, localT),
    fillIntensity: lerp(a.fillIntensity, b.fillIntensity, localT),
    lampBoost,
  };
}

export function zenithLuma(look: DayCycleLook): number {
  return 0.2126 * look.zenith[0] + 0.7152 * look.zenith[1] + 0.0722 * look.zenith[2];
}
