import { clampRatio, ratioToDisplayKmh } from '../power/ftpAnchor';

/** 場景世界速度：與 HUD 時速同一套 %FTP 錨定，不跟絕對瓦數走。 */
export function ratioToWorldSpeedMps(ftpRatio: number): number {
  return kmhToMps(ratioToDisplayKmh(ftpRatio));
}

export function kmhToMps(kmh: number): number {
  if (!Number.isFinite(kmh)) return 0;
  return Math.max(0, kmh) / 3.6;
}

export function worldTravelMeters(ftpRatio: number, dtSec: number): number {
  const dt = Number.isFinite(dtSec) ? Math.max(0, dtSec) : 0;
  return ratioToWorldSpeedMps(clampRatio(ftpRatio)) * dt;
}

/**
 * 正規化 gap → 世界 Z。
 * 騎士在原點、面向 −Z：gap>0 在前方（較小的 Z），gap=0 與騎士並排。
 */
export const GAP_TO_METERS = 22;

export function gapToWorldZ(gap: number, metersPerGap = GAP_TO_METERS): number {
  if (!Number.isFinite(gap) || gap === 0) return 0;
  return -gap * metersPerGap;
}

export function laneToWorldX(lane: number, roadHalfWidth = 3.4): number {
  if (!Number.isFinite(lane)) return 0;
  return lane * roadHalfWidth;
}
