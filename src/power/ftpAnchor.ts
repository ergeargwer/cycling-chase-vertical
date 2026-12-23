/**
 * %FTP 錨定：人群速度跟選手 FTP 比例走，不跟絕對瓦數或絕對時速走。
 * 同一 %FTP 下，FTP 200 W 與 300 W 的相對位移必須相同。
 */

export const FTP_ANCHORS = {
  /** 與人群同速 */
  match: 0.55,
  /** 明確超越 */
  overtake: 0.8,
  /** 被拉開 */
  dropped: 0.4,
} as const;

export type EffortBand = 'dropped' | 'losing' | 'match' | 'gaining' | 'overtake';

export function computeFtpRatio(powerWatts: number, ftpWatts: number): number {
  if (!Number.isFinite(powerWatts) || !Number.isFinite(ftpWatts) || ftpWatts <= 0) {
    return 0;
  }
  return Math.max(0, powerWatts / ftpWatts);
}

export function clampRatio(ratio: number, max = 2): number {
  if (!Number.isFinite(ratio)) return 0;
  return Math.min(max, Math.max(0, ratio));
}

/**
 * 相對接近率：正值＝選手比人群快、正在追上前方人群。
 * 負值＝人群較快、前方間距拉開。
 */
export function relativeClosingRatio(playerRatio: number, crowdAnchorRatio: number): number {
  return clampRatio(playerRatio) - crowdAnchorRatio;
}

/**
 * 道路間距變化。gap > 0 表示人群在選手前方。
 * d(gap)/dt = crowdAnchor − playerRatio，再乘 GAP_RATE。
 * 選手較快 → gap 變小 → 人群從畫面上方接近。
 */
export function gapDelta(playerRatio: number, crowdAnchorRatio: number, gapRate: number, dt: number): number {
  return (crowdAnchorRatio - clampRatio(playerRatio)) * gapRate * dt;
}

export function classifyEffort(playerRatio: number, matchRatio: number = FTP_ANCHORS.match): EffortBand {
  const r = clampRatio(playerRatio);
  if (r <= FTP_ANCHORS.dropped + 0.005) return 'dropped';
  if (r < matchRatio - 0.015) return 'losing';
  if (r < FTP_ANCHORS.overtake - 1e-9) {
    if (Math.abs(r - matchRatio) <= 0.015) return 'match';
    return 'gaining';
  }
  return 'overtake';
}

/** HUD 顯示用時速：只由 %FTP 映射，與 FTP 絕對瓦數無關。 */
export function ratioToDisplayKmh(playerRatio: number): number {
  return clampRatio(playerRatio) * 36;
}

export function ratioToCadenceRpm(playerRatio: number): number {
  const r = clampRatio(playerRatio);
  if (r <= 0.02) return 0;
  return Math.round(58 + r * 42);
}

export function wattsFromRatio(ratio: number, ftpWatts: number): number {
  return Math.max(0, ratio) * Math.max(0, ftpWatts);
}

export function isMatchingCrowd(playerRatio: number, crowdAnchorRatio: number, epsilon = 0.02): boolean {
  return Math.abs(clampRatio(playerRatio) - crowdAnchorRatio) <= epsilon;
}
