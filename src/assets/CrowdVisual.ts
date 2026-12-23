import type { CrowdKind } from '../config/crowds';
import { atlasKey, resolveAssetMode, type AssetManifest, type AtlasCrowdAsset } from './AssetCatalog';

export type CrowdVisualMode = 'placeholder' | 'atlas';

export interface CrowdVisualDecision {
  mode: CrowdVisualMode;
  key: string;
  entry: AtlasCrowdAsset | null;
  reason: string;
}

/**
 * Placeholder 替換介面：manifest 宣告 atlas 且執行期貼圖存在才換圖。
 * 缺檔、載入失敗、available=false 一律回退程式繪製，遊戲不停擺。
 */
export function resolveCrowdVisual(
  manifest: AssetManifest,
  kind: CrowdKind,
  textureExists: (key: string) => boolean,
): CrowdVisualDecision {
  const key = atlasKey(kind);
  const entry = manifest.crowds.find((c) => c.id === kind) ?? null;
  if (resolveAssetMode(manifest, kind) !== 'atlas' || !entry) {
    return { mode: 'placeholder', key, entry, reason: 'manifest 未啟用 atlas' };
  }
  if (!textureExists(key)) {
    return { mode: 'placeholder', key, entry, reason: 'atlas 貼圖尚未載入或缺失' };
  }
  return { mode: 'atlas', key, entry, reason: 'atlas 可用' };
}

/** 遠近縮放：投影 pose.scale × 並排對齊係數。禁止非等比拉伸。 */
export function atlasScaleForPose(poseScale: number, displayScaleAtRider = 1): number {
  const pose = Number.isFinite(poseScale) ? Math.max(0, poseScale) : 0;
  const align = Number.isFinite(displayScaleAtRider) && displayScaleAtRider > 0 ? displayScaleAtRider : 1;
  return pose * align;
}

export function shouldShowCrowdLabel(poseScale: number, placeholder: boolean): boolean {
  if (placeholder) return poseScale >= 0.4;
  return poseScale >= 0.4;
}
