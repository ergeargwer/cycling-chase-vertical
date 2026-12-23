import type { CrowdKind } from '../config/crowds';

export interface AtlasAnimSpec {
  prefix: string;
  start: number;
  end: number;
  zeroPad: number;
  frameRate: number;
}

export interface AtlasCrowdAsset {
  id: CrowdKind;
  available: boolean;
  textureUrl: string;
  atlasUrl: string;
  pivot: { x: number; y: number };
  /** gap=0、pose.scale=1 時把 atlas 內容對齊 1.0Hᵥ 的等比係數。 */
  displayScaleAtRider?: number;
  firstFrame?: string;
  anim?: AtlasAnimSpec;
}

export interface AssetManifest {
  pipeline: string;
  status: string;
  note: string;
  crowds: AtlasCrowdAsset[];
}

export type AssetMode = 'placeholder' | 'atlas';

/**
 * 資產管線介面：正式素材走 Banana v3 背面定裝圖 → 影片 → 抽幀 → 去背 → atlas。
 * 原型階段 available=false，一律 placeholder。之後只要把 PNG+JSON 放進 public/assets
 * 並把 available 設 true，RideScene 即可改走 this.load.atlas。
 * 規格見 docs/ASSET-PIPELINE-VERTICAL.md。
 */
export async function loadAssetManifest(url = './assets/manifest.json'): Promise<AssetManifest> {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`manifest ${res.status}`);
    return (await res.json()) as AssetManifest;
  } catch {
    return {
      pipeline: 'Banana v3 背面定裝圖 → 首幀影片 → 抽幀 → 去背 → atlas',
      status: 'placeholder-only',
      note: 'manifest 讀取失敗，使用內建 placeholder。',
      crowds: [],
    };
  }
}

export function resolveAssetMode(manifest: AssetManifest, kind: CrowdKind): AssetMode {
  const entry = manifest.crowds.find((c) => c.id === kind);
  return entry?.available ? 'atlas' : 'placeholder';
}

export function atlasKey(kind: CrowdKind): string {
  return `crowd-${kind}`;
}

export function atlasAnimKey(kind: CrowdKind): string {
  return `crowd-${kind}-loop`;
}
