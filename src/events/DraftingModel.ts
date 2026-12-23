import type { CrowdKind } from '../config/crowds';

/** 單車集團吸入：同等速度下約可節省的功率比例。 */
export const DRAFT_SAVINGS_RATIO = 0.28;
export const DRAFT_GAP_MIN = 0.02;
export const DRAFT_GAP_MAX = 0.22;
export const DRAFT_HOLD_SEC = 1.4;

export function isDraftingEligible(
  kind: CrowdKind,
  gap: number,
  playerRatio: number,
  anchorRatio: number,
): boolean {
  if (kind !== 'peloton') return false;
  if (gap <= DRAFT_GAP_MIN || gap >= DRAFT_GAP_MAX) return false;
  return playerRatio >= anchorRatio - 0.06 && playerRatio <= anchorRatio + 0.08;
}

/** 吸入中：實際輸出 watts 對應的「無吸入等效功率」。 */
export function draftedEquivalentWatts(actualWatts: number, savings = DRAFT_SAVINGS_RATIO): number {
  const w = Math.max(0, actualWatts);
  const s = Math.min(0.6, Math.max(0, savings));
  if (s >= 1) return w;
  return w / (1 - s);
}

export function draftSavedWatts(actualWatts: number, savings = DRAFT_SAVINGS_RATIO): number {
  return draftedEquivalentWatts(actualWatts, savings) - Math.max(0, actualWatts);
}

export function draftHudLine(actualWatts: number, drafting: boolean): string {
  if (!drafting) return '';
  const saved = Math.round(draftSavedWatts(actualWatts));
  const eq = Math.round(draftedEquivalentWatts(actualWatts));
  return `集團吸入 · 節省 ${saved} W · 等效 ${eq} W`;
}
