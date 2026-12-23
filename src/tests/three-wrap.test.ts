import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TrainingMetrics } from '../metrics/TrainingMetrics';
import { SessionProgress } from '../progress/SessionProgress';
import { RideSession } from '../session/RideSession';
import { sessionEndExtras } from '../session/summaryExtras';
import { DEFAULT_PREFS, memoryStorage, SaveStore } from '../storage/SaveStore';
import { IntervalEngine } from '../training/IntervalEngine';
import { renderSummaryHtml } from '../ui/domPanels';
import {
  buildingLoadRatio,
  emptyBuildingLoadProgress,
  formatBuildingLoadProgress,
  loadStreetModels,
  nextBuildingLoadProgress,
} from '../three/buildingLoad';
import { BuildingStreetPool, preparePrototype } from '../three/buildings';
import { STREET_MODEL_FILES } from '../three/buildingCatalog';
import {
  createProceduralStreetHouse,
  proceduralBuildingSpec,
} from '../three/proceduralBuilding';
import {
  scaledSpeedLineCount,
  sanitizeThreeQuality,
  threeQualitySpec,
} from '../three/quality';
import { clampPixelRatio } from '../three/poolRecycle';

function fakeHouse(): THREE.Group {
  const group = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(6, 8, 4), new THREE.MeshStandardMaterial());
  mesh.position.y = 4;
  group.add(mesh);
  return group;
}

describe('3D 街屋載入進度與 fallback', () => {
  it('進度比例夾在 0–1，完成後文案標示盒體回退', () => {
    expect(buildingLoadRatio(0, 6)).toBe(0);
    expect(buildingLoadRatio(3, 6)).toBe(0.5);
    expect(buildingLoadRatio(9, 6)).toBe(1);
    const mid = nextBuildingLoadProgress(emptyBuildingLoadProgress(), STREET_MODEL_FILES[0]!, true);
    expect(formatBuildingLoadProgress(mid)).toContain('1 / 6');
    const done = {
      loaded: 6,
      total: 6,
      failed: 2,
      currentFile: null,
      ratio: 1,
      done: true,
      usingFallback: true,
    };
    expect(formatBuildingLoadProgress(done)).toContain('盒體建築');
  });

  it('單件 GLB 失敗時該槽改用程序化盒體，其餘仍載入', async () => {
    const result = await loadStreetModels({
      loadScene: async (_url, file) => {
        if (file === '05-grocery-store.glb') throw new Error('missing');
        return fakeHouse();
      },
      prepare: (scene) => ({
        prototype: preparePrototype(scene, 9.2),
        facadeAlongZ: true,
      }),
    });
    expect(result.models).toHaveLength(6);
    expect(result.failed).toEqual(['05-grocery-store.glb']);
    expect(result.models.filter((m) => m.fallback)).toHaveLength(1);
    expect(result.models.find((m) => m.file === '05-grocery-store.glb')?.prototype.userData.procedural).toBe(
      true,
    );
  });

  it('全部失敗時六件都是盒體街屋，池仍能種下兩側建築', async () => {
    const pool = new BuildingStreetPool(async () => {
      throw new Error('offline');
    });
    const seen: number[] = [];
    await pool.load((p) => seen.push(p.loaded));
    expect(pool.loaded).toBe(true);
    expect(pool.fallbackCount).toBe(6);
    expect(pool.loadError).toContain('盒體建築');
    expect(pool.liveCount()).toBe(10);
    expect(seen.at(-1)).toBe(6);
    expect(pool.progress.usingFallback).toBe(true);
  });

  it('程序化街屋是盒體組合，高度接近目標且含門窗', () => {
    const spec = proceduralBuildingSpec(2);
    const house = createProceduralStreetHouse(2);
    const size = new THREE.Box3().setFromObject(house).getSize(new THREE.Vector3());
    expect(house.userData.procedural).toBe(true);
    expect(house.children.length).toBeGreaterThan(4);
    expect(size.y).toBeGreaterThan(spec.height);
    expect(spec.width).toBeGreaterThan(4);
  });
});

describe('3D 畫質檔位', () => {
  it('未知值回退高畫質，三檔像素比上限遞減', () => {
    expect(sanitizeThreeQuality('ultra')).toBe('high');
    expect(sanitizeThreeQuality('low')).toBe('low');
    expect(threeQualitySpec('high').pixelRatioCap).toBe(1.5);
    expect(threeQualitySpec('medium').pixelRatioCap).toBe(1.25);
    expect(threeQualitySpec('low').pixelRatioCap).toBe(1);
    expect(threeQualitySpec('low').antialias).toBe(false);
    expect(threeQualitySpec('low').showDetailProps).toBe(false);
    expect(clampPixelRatio(3, threeQualitySpec('medium').pixelRatioCap)).toBe(1.25);
  });

  it('中低畫質會減少速度線，低畫質關閉', () => {
    expect(scaledSpeedLineCount(18, 'high')).toBe(18);
    expect(scaledSpeedLineCount(18, 'medium')).toBe(11);
    expect(scaledSpeedLineCount(18, 'low')).toBe(0);
  });

  it('畫質寫入 localStorage，舊存檔缺欄位回退高', () => {
    const store = new SaveStore(memoryStorage());
    store.update({ prefs: { ...DEFAULT_PREFS, threeQuality: 'low' } });
    expect(store.load().prefs.threeQuality).toBe('low');

    const legacy = new SaveStore(
      memoryStorage({
        'cycling-chase-vertical:v1': JSON.stringify({ ftpWatts: 200, prefs: { muted: true } }),
      }),
    );
    expect(legacy.load().prefs.threeQuality).toBe('high');
  });
});

describe('3D 結算與 2D 同一套 NP／TSS／區間', () => {
  it('3D 騎乘 metrics 經共用 extra 進入結算，HTML 含 NP、TSS 與區間', () => {
    const metrics = new TrainingMetrics();
    const progress = new SessionProgress();
    const intervals = new IntervalEngine();
    for (let i = 0; i < 80; i++) {
      metrics.update(0.5, 180, 200);
      progress.update(0.5, 180, 19.8);
    }
    const ride = {
      metricsSnapshot: () => metrics.snapshot(200, 70),
      intervals,
      weightKg: 70,
    };
    const extras = sessionEndExtras(ride, 200, progress.snapshot().avgWatts);
    const session = new RideSession();
    const summary = session.end(progress.snapshot(), 200, extras);
    expect(summary).not.toBeNull();
    expect(summary!.npWatts).toBeGreaterThan(0);
    expect(summary!.tss).toBeGreaterThan(0);
    expect(summary!.zoneTimes.Z3 ?? 0).toBeGreaterThan(10);

    const html = renderSummaryHtml(summary!, 'default');
    expect(html).toContain('NP');
    expect(html).toContain(`${Math.round(summary!.npWatts)} W`);
    expect(html).toContain('TSS');
    expect(html).toContain(summary!.tss.toFixed(1));
    expect(html).toContain('Z3');
    expect(html).toContain('Z1');
  });

  it('缺少 ride 時結算仍回退平均功率，不讓 3D 結束流程中斷', () => {
    const extras = sessionEndExtras(null, 200, 140);
    expect(extras.npWatts).toBe(140);
    expect(extras.tss).toBe(0);
    expect(extras.zoneTimes).toEqual({});
    expect(extras.workoutName).toBe('自由騎');
  });
});
