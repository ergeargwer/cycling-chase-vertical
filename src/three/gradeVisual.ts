import { clampGradePct } from '../routes/gradePhysics';

/** 視覺放大，讓 4–8% 坡在後追鏡頭裡看得出來。 */
export const GRADE_VISUAL_SCALE = 4.6;

/**
 * 坡度 → 世界俯仰。
 * 騎士面向 −Z：正坡（上坡）必須讓前方（−Z）升高。
 * Three.js rotation.x = +θ 時，y' = −z·sin(θ)，z=−10、θ>0 ⇒ y'>0。
 */
export function gradeToPitchRad(gradePct: number): number {
  const g = clampGradePct(gradePct);
  return Math.atan((g / 100) * GRADE_VISUAL_SCALE);
}

/** 地面點 (0,0,z) 經 rotation.x = pitch 後的高度。 */
export function pitchedRoadY(z: number, pitchRad: number): number {
  const zz = Number.isFinite(z) ? z : 0;
  const p = Number.isFinite(pitchRad) ? pitchRad : 0;
  return -zz * Math.sin(p);
}

export function pitchedForward(pitchRad: number): { x: number; y: number; z: number } {
  const p = Number.isFinite(pitchRad) ? pitchRad : 0;
  return { x: 0, y: Math.sin(p), z: -Math.cos(p) };
}
