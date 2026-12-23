import {
  DESPAWN_AHEAD_GAP,
  GAME_HEIGHT,
  HORIZON_Y,
  MAX_AHEAD_GAP,
  MAX_BEHIND_GAP,
  RIDER_Y,
  ROAD_FAR_HALF,
  ROAD_NEAR_HALF,
  VANISH_X,
} from '../config/constants';

export interface ScreenPose {
  x: number;
  y: number;
  scale: number;
  /** 較大者較靠近鏡頭，供繪製排序。 */
  depth: number;
  visible: boolean;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * 唯一的道路→畫面投影。gap>0 在前方（畫面上方），gap<0 在後方（騎士下方）。
 * 禁止在其他模組重算 y = f(gap)。
 *
 * 校驗：
 * - gap=0 → y ≈ RIDER_Y
 * - gap=MAX_AHEAD_GAP → y ≈ HORIZON_Y
 * - 選手較快使 gap 變小 → y 變大（人群往騎士／畫面下方移動）
 */
export function projectGapToScreen(gap: number, lane: number): ScreenPose {
  if (gap >= 0) {
    const t = clamp(gap / MAX_AHEAD_GAP, 0, 1.15);
    const y = lerp(RIDER_Y, HORIZON_Y, Math.min(t, 1));
    const scale = lerp(1, 0.42, Math.min(t, 1));
    const roadHalf = lerp(ROAD_NEAR_HALF, ROAD_FAR_HALF, Math.min(t, 1));
    return {
      x: VANISH_X + lane * roadHalf,
      y: t > 1 ? HORIZON_Y - (t - 1) * 40 : y,
      scale: t > 1 ? 0.22 : scale,
      depth: 1000 - gap * 400,
      visible: gap <= DESPAWN_AHEAD_GAP && gap >= -0.001,
    };
  }

  const t = clamp(-gap / MAX_BEHIND_GAP, 0, 1.2);
  const y = lerp(RIDER_Y, GAME_HEIGHT - 36, Math.min(t, 1));
  const scale = lerp(1.02, 1.18, Math.min(t, 1));
  const roadHalf = ROAD_NEAR_HALF + 8;
  return {
    x: VANISH_X + lane * roadHalf,
    y: t > 1 ? GAME_HEIGHT + 20 : y,
    scale,
    depth: 1200 + -gap * 200,
    visible: t <= 1.15,
  };
}

export function roadHalfWidthAtY(y: number): number {
  const t = clamp((RIDER_Y - y) / (RIDER_Y - HORIZON_Y), 0, 1);
  return lerp(ROAD_NEAR_HALF, ROAD_FAR_HALF, t);
}
