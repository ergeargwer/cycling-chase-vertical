import { describe, expect, it } from 'vitest';
import { PowerResponseModel } from '../power/PowerResponse';
import { SprintDetector } from '../power/SprintDetector';
import { classifyPowerZone, zoneLabel } from '../power/powerZones';
import { PowerSource } from '../power/PowerSource';

describe('功率反應曲線', () => {
  it('純延遲：目標跳升後，延遲窗內 delayed 仍接近舊值', () => {
    const model = new PowerResponseModel(100, 0.1, 0.22);
    model.update(0.05, 200);
    expect(model.delayedWatts).toBeLessThan(160);
    for (let i = 0; i < 8; i++) model.update(0.05, 200);
    expect(model.delayedWatts).toBeGreaterThan(180);
  });

  it('一階平滑使輸出落後延遲值，但長時間後收斂', () => {
    const model = new PowerResponseModel(100, 0, 0.22);
    const first = model.update(0.05, 200);
    expect(first.smoothedWatts).toBeGreaterThan(100);
    expect(first.smoothedWatts).toBeLessThan(200);
    for (let i = 0; i < 40; i++) model.update(0.05, 200);
    expect(model.smoothedWatts).toBeGreaterThan(195);
  });

  it('PowerSource 快照含區間與平滑功率', () => {
    const src = new PowerSource();
    src.simulator.setWatts(110);
    const snap = src.update(1);
    expect(snap.zoneId).toBe('Z2');
    expect(snap.smoothedWatts).toBeGreaterThan(100);
    expect(snap.ftpRatio).toBeGreaterThan(0.5);
  });
});

describe('功率區間 Z1–Z7', () => {
  it('依 %FTP 落入正確區間', () => {
    expect(classifyPowerZone(0.4).id).toBe('Z1');
    expect(classifyPowerZone(0.55).id).toBe('Z2');
    expect(classifyPowerZone(0.8).id).toBe('Z3');
    expect(classifyPowerZone(0.95).id).toBe('Z4');
    expect(classifyPowerZone(1.1).id).toBe('Z5');
    expect(classifyPowerZone(1.3).id).toBe('Z6');
    expect(classifyPowerZone(1.6).id).toBe('Z7');
  });

  it('HUD 標籤含區間代號與中文名', () => {
    expect(zoneLabel(0.7)).toContain('Z2');
    expect(zoneLabel(0.7)).toContain('耐力');
  });
});

describe('衝刺偵測', () => {
  it('短窗急升且超過 120% FTP 才判定衝刺', () => {
    const det = new SprintDetector();
    det.update(0.1, 120, 200);
    det.update(0.1, 130, 200);
    expect(det.sprinting).toBe(false);
    det.update(0.1, 260, 200);
    expect(det.sprinting).toBe(true);
  });

  it('僅高功率但無急升不觸發', () => {
    const det = new SprintDetector();
    for (let i = 0; i < 12; i++) det.update(0.1, 250, 200);
    expect(det.sprinting).toBe(false);
  });
});
