import type * as THREE from 'three';
import {
  STREET_MODEL_FILES,
  streetModelUrl,
  type StreetModelFile,
} from './buildingCatalog';
import { createProceduralStreetHouse } from './proceduralBuilding';

export interface BuildingLoadProgress {
  loaded: number;
  total: number;
  failed: number;
  currentFile: string | null;
  ratio: number;
  done: boolean;
  usingFallback: boolean;
}

export interface PreparedStreetModel {
  file: StreetModelFile;
  prototype: THREE.Object3D;
  facadeAlongZ: boolean;
  fallback: boolean;
}

export type StreetSceneLoader = (url: string, file: StreetModelFile) => Promise<THREE.Object3D>;

export function emptyBuildingLoadProgress(total: number = STREET_MODEL_FILES.length): BuildingLoadProgress {
  return {
    loaded: 0,
    total,
    failed: 0,
    currentFile: null,
    ratio: 0,
    done: false,
    usingFallback: false,
  };
}

export function buildingLoadRatio(loaded: number, total: number): number {
  if (!(total > 0)) return 1;
  const n = Number.isFinite(loaded) ? Math.max(0, loaded) : 0;
  return Math.min(1, n / total);
}

export function formatBuildingLoadProgress(progress: BuildingLoadProgress): string {
  if (progress.done && progress.usingFallback) {
    return `街屋載入完成 · ${progress.failed} 件改用盒體建築`;
  }
  if (progress.done) return '街屋載入完成';
  const current = progress.currentFile ? ` · ${progress.currentFile}` : '';
  return `載入街屋 ${progress.loaded} / ${progress.total}${current}`;
}

export function nextBuildingLoadProgress(
  prev: BuildingLoadProgress,
  file: StreetModelFile | null,
  ok: boolean,
): BuildingLoadProgress {
  const loaded = prev.loaded + 1;
  const failed = prev.failed + (ok ? 0 : 1);
  const done = loaded >= prev.total;
  return {
    loaded,
    total: prev.total,
    failed,
    currentFile: file,
    ratio: buildingLoadRatio(loaded, prev.total),
    done,
    usingFallback: failed > 0,
  };
}

export async function loadStreetModels(opts: {
  loadScene: StreetSceneLoader;
  prepare: (scene: THREE.Object3D) => { prototype: THREE.Object3D; facadeAlongZ: boolean };
  onProgress?: (progress: BuildingLoadProgress) => void;
  files?: readonly StreetModelFile[];
  baseUrl?: string;
}): Promise<{ models: PreparedStreetModel[]; failed: StreetModelFile[] }> {
  const files = opts.files ?? STREET_MODEL_FILES;
  let progress = emptyBuildingLoadProgress(files.length);
  opts.onProgress?.(progress);

  const models: PreparedStreetModel[] = [];
  const failed: StreetModelFile[] = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i]!;
    progress = { ...progress, currentFile: file };
    opts.onProgress?.(progress);
    try {
      const scene = await opts.loadScene(streetModelUrl(file, opts.baseUrl), file);
      const prepared = opts.prepare(scene);
      models.push({
        file,
        prototype: prepared.prototype,
        facadeAlongZ: prepared.facadeAlongZ,
        fallback: false,
      });
      progress = nextBuildingLoadProgress(progress, file, true);
    } catch {
      failed.push(file);
      models.push({
        file,
        prototype: createProceduralStreetHouse(i),
        facadeAlongZ: true,
        fallback: true,
      });
      progress = nextBuildingLoadProgress(progress, file, false);
    }
    opts.onProgress?.(progress);
  }

  return { models, failed };
}
