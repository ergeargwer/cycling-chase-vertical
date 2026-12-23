import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { computeFtpRatio, ratioToDisplayKmh } from '../power/ftpAnchor';
import { createChaseCamera, placeChaseCamera } from '../three/chaseCamera';
import { cameraIsBehindRider, chaseCameraPosition, RIDER_FORWARD } from '../three/chaseFrame';
import { buildingYawForSide, STREET_MODEL_FILES } from '../three/buildingCatalog';
import { modeToggleHref, resolveRenderMode } from '../three/mode';
import {
  clampPixelRatio,
  farthestAheadZ,
  recyclePassedZ,
  scrollAndRecycle,
} from '../three/poolRecycle';
import { gapToWorldZ, kmhToMps, laneToWorldX, ratioToWorldSpeedMps, worldTravelMeters } from '../three/speed';

describe('3D 模式入口', () => {
  it('預設 2D，只有 mode=3d 才進 three.js', () => {
    expect(resolveRenderMode('')).toBe('2d');
    expect(resolveRenderMode('?foo=1')).toBe('2d');
    expect(resolveRenderMode('?mode=2d')).toBe('2d');
    expect(resolveRenderMode('?mode=3d')).toBe('3d');
    expect(resolveRenderMode('mode=3D')).toBe('3d');
  });

  it('切換連結會保留其他查詢參數', () => {
    expect(modeToggleHref('2d', '/', '?foo=1')).toBe('/?foo=1&mode=3d');
    expect(modeToggleHref('3d', '/', '?mode=3d&foo=1')).toBe('/?foo=1');
  });
});

describe('3D 速度換算', () => {
  it('世界速度只跟 %FTP，不跟絕對瓦數', () => {
    const a = ratioToWorldSpeedMps(computeFtpRatio(110, 200));
    const b = ratioToWorldSpeedMps(computeFtpRatio(165, 300));
    expect(a).toBeCloseTo(b, 8);
    expect(ratioToDisplayKmh(0.55)).toBeCloseTo(19.8, 6);
    expect(kmhToMps(19.8)).toBeCloseTo(5.5, 6);
    expect(ratioToWorldSpeedMps(0.55)).toBeCloseTo(5.5, 6);
  });

  it('較高 %FTP 場景移動較快，dt=0 不前進', () => {
    expect(worldTravelMeters(0.8, 1)).toBeGreaterThan(worldTravelMeters(0.4, 1));
    expect(worldTravelMeters(0.55, 0)).toBe(0);
    expect(ratioToWorldSpeedMps(1)).toBeCloseTo(10, 6);
  });
});

describe('3D gap 與車道', () => {
  it('gap 變小（追上）時世界 Z 變大，人群靠近騎士', () => {
    const far = gapToWorldZ(0.8);
    const near = gapToWorldZ(0.2);
    expect(far).toBeLessThan(near);
    expect(gapToWorldZ(0)).toBe(0);
    expect(gapToWorldZ(-0.2)).toBeGreaterThan(0);
  });

  it('左車道為 −X、右車道為 +X', () => {
    expect(laneToWorldX(-0.42)).toBeLessThan(0);
    expect(laneToWorldX(0.38)).toBeGreaterThan(0);
    expect(laneToWorldX(0)).toBe(0);
  });
});

describe('3D 物件池回收', () => {
  it('未過回收線的 Z 保持不變', () => {
    expect(recyclePassedZ(4, 14, -80, 12)).toBe(4);
  });

  it('超過回收線後排到最遠前方之後', () => {
    expect(recyclePassedZ(15, 14, -86, 12)).toBe(-98);
  });

  it('捲動後回收次數正確，最遠點仍在前方', () => {
    const slots = [{ z: 12 }, { z: 0 }, { z: -12 }, { z: -24 }];
    const recycled = scrollAndRecycle(slots, 4, 14, 12);
    expect(recycled).toBe(1);
    expect(slots[0]!.z).toBeLessThan(-24);
    expect(farthestAheadZ(slots)).toBeLessThan(-24);
    expect(Math.max(...slots.map((s) => s.z))).toBeLessThanOrEqual(14);
  });
});

describe('3D 後追相機與效能上限', () => {
  it('相機在騎士後上方，騎士面向 −Z', () => {
    const rider = { x: 0, y: 0, z: 0 };
    const cam = chaseCameraPosition(rider);
    expect(cameraIsBehindRider(cam, rider)).toBe(true);
    expect(cam.z).toBeGreaterThan(rider.z);
    expect(cam.y).toBeGreaterThan(rider.y);
    expect(RIDER_FORWARD.z).toBe(-1);

    const camera = createChaseCamera(540 / 960);
    placeChaseCamera(camera, rider);
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    expect(fwd.z).toBeLessThan(-0.5);
    expect(camera.position.z).toBeGreaterThan(0);
  });

  it('pixelRatio 不超過上限', () => {
    expect(clampPixelRatio(3, 1.75)).toBe(1.75);
    expect(clampPixelRatio(1.25, 1.75)).toBe(1.25);
    expect(clampPixelRatio(0, 1.75)).toBe(1);
  });

  it('六件街屋模型都在目錄裡，左右面向道路', () => {
    expect(STREET_MODEL_FILES).toHaveLength(6);
    expect(buildingYawForSide(-1, true)).toBeCloseTo(Math.PI / 2, 8);
    expect(buildingYawForSide(1, true)).toBeCloseTo(-Math.PI / 2, 8);
  });
});
