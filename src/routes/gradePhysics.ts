/**
 * 坡度物理：平路（gradePct = 0）時係數為 1，既有 %FTP 同速測試不變。
 * 爬坡時騎士有效出力下降較多，人群巡航下降較少，因此同 %FTP 會被拉開。
 */

export const RIDER_GRADE_K = 0.045;
export const CROWD_GRADE_K = 0.018;
export const ERG_GRADE_K = 0.055;

export function clampGradePct(gradePct: number): number {
  if (!Number.isFinite(gradePct)) return 0;
  return Math.min(18, Math.max(-12, gradePct));
}

/** 騎士：上坡 factor < 1，下坡 factor > 1。 */
export function riderGradeFactor(gradePct: number): number {
  const g = clampGradePct(gradePct);
  return 1 / (1 + RIDER_GRADE_K * g);
}

/** 人群：同樣受坡度影響，但係數較小。 */
export function crowdGradeFactor(gradePct: number): number {
  const g = clampGradePct(gradePct);
  return 1 / (1 + CROWD_GRADE_K * g);
}

export function gradeAdjustedPlayerRatio(playerRatio: number, gradePct: number): number {
  const r = Number.isFinite(playerRatio) ? Math.max(0, playerRatio) : 0;
  return r * riderGradeFactor(gradePct);
}

export function gradeAdjustedAnchor(anchorRatio: number, gradePct: number): number {
  const a = Number.isFinite(anchorRatio) ? Math.max(0, anchorRatio) : 0;
  return a * crowdGradeFactor(gradePct);
}

export function gradeAdjustedDisplayKmh(displayKmh: number, gradePct: number): number {
  const v = Number.isFinite(displayKmh) ? Math.max(0, displayKmh) : 0;
  return v * riderGradeFactor(gradePct);
}

/**
 * ERG 坡度模式：上坡提高目標瓦數，下坡不低於原目標的 70%。
 * 平路回傳原目標。
 */
export function ergWattsForGrade(baseWatts: number, gradePct: number, gradeMode: boolean): number {
  const base = Number.isFinite(baseWatts) ? Math.max(0, baseWatts) : 0;
  if (!gradeMode) return base;
  const g = clampGradePct(gradePct);
  const factor = Math.max(0.7, 1 + ERG_GRADE_K * g);
  return base * factor;
}

export function formatGradePct(gradePct: number): string {
  const g = clampGradePct(gradePct);
  const sign = g > 0.05 ? '+' : '';
  return `${sign}${g.toFixed(1)}%`;
}
