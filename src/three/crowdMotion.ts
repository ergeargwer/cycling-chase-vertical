import type { CrowdKind } from '../config/crowds';

export interface CrowdMemberPose {
  x: number;
  y: number;
  z: number;
  rotZ: number;
}

export interface CrowdMemberBase {
  x: number;
  z: number;
}

function finite(n: number, fallback = 0): number {
  return Number.isFinite(n) ? n : fallback;
}

/** 繞境隊伍：左右擺動＋輕微踏步，像行進中的隊伍。 */
export function baishatunSway(timeSec: number, index: number, base: CrowdMemberBase): CrowdMemberPose {
  const t = finite(timeSec);
  const i = finite(index);
  const phase = t * 2.15 + i * 0.72;
  return {
    x: finite(base.x) + Math.sin(phase) * 0.11,
    y: Math.abs(Math.sin(phase * 1.35)) * 0.045,
    z: finite(base.z) + Math.cos(phase * 0.5) * 0.03,
    rotZ: Math.sin(phase) * 0.1,
  };
}

/** 路跑：騰空彈跳，落地後再蹬起。 */
export function marathonBounce(timeSec: number, index: number, base: CrowdMemberBase): CrowdMemberPose {
  const t = finite(timeSec);
  const i = finite(index);
  const cycle = (t * 2.35 + i * 0.19) % 1;
  const u = cycle < 0 ? cycle + 1 : cycle;
  let y = 0;
  if (u < 0.42) {
    const k = u / 0.42;
    y = Math.sin(k * Math.PI) * 0.28;
  } else if (u < 0.58) {
    y = 0.22;
  } else {
    const k = (u - 0.58) / 0.42;
    y = Math.max(0, 0.22 * (1 - k) * (1 - k));
  }
  return {
    x: finite(base.x),
    y,
    z: finite(base.z),
    rotZ: 0,
  };
}

/**
 * 集團輪車：成員沿橢圓車陣緩慢輪替，前導定期換人。
 * 回傳的是該 index 在 timeSec 的槽位，不是把別人的座標抄過來。
 */
export function pelotonRotate(
  timeSec: number,
  index: number,
  bases: readonly CrowdMemberBase[],
): CrowdMemberPose {
  const n = bases.length;
  if (n === 0) return { x: 0, y: 0, z: 0, rotZ: 0 };
  const t = finite(timeSec);
  const i = ((Math.floor(finite(index)) % n) + n) % n;
  const turn = t * 0.55;
  const slot = (i + turn) % n;
  const a = Math.floor(slot) % n;
  const b = (a + 1) % n;
  const frac = slot - Math.floor(slot);
  const pa = bases[a] ?? { x: 0, z: 0 };
  const pb = bases[b] ?? pa;
  const bob = Math.sin(t * 6.2 + i) * 0.02;
  return {
    x: pa.x + (pb.x - pa.x) * frac,
    y: bob,
    z: pa.z + (pb.z - pa.z) * frac,
    rotZ: 0,
  };
}

export function crowdMemberPose(
  kind: CrowdKind,
  timeSec: number,
  index: number,
  bases: readonly CrowdMemberBase[],
  reduceMotion: boolean,
): CrowdMemberPose {
  const base = bases[index] ?? { x: 0, z: 0 };
  if (reduceMotion) {
    return { x: base.x, y: 0, z: base.z, rotZ: 0 };
  }
  if (kind === 'baishatun') return baishatunSway(timeSec, index, base);
  if (kind === 'marathon') return marathonBounce(timeSec, index, base);
  return pelotonRotate(timeSec, index, bases);
}
