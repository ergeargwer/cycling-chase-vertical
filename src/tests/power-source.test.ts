import { describe, expect, it } from 'vitest';
import { PowerSource } from '../power/PowerSource';

describe('PowerSource 模擬／BLE 優先', () => {
  it('無 BLE 時使用模擬功率', () => {
    const src = new PowerSource();
    src.simulator.setWatts(160);
    const snap = src.update(1);
    expect(snap.source).toBe('simulation');
    expect(snap.bleLive).toBe(false);
    expect(snap.powerWatts).toBe(160);
    expect(snap.ftpRatio).toBeGreaterThan(0.7);
  });

  it('新鮮 BLE 樣本覆蓋模擬，過期後回退模擬', () => {
    const src = new PowerSource();
    src.simulator.setWatts(110);
    src.ingestBle({ powerWatts: 240, timestamp: 1000, source: 'ftms' });
    const live = src.update(1, 1200);
    expect(live.bleLive).toBe(true);
    expect(live.source).toBe('ftms');
    const stale = src.update(1, 5000);
    expect(stale.bleLive).toBe(false);
    expect(stale.stale).toBe(true);
    expect(stale.source).toBe('simulation');
  });

  it('dt=0 不推進平滑，供除錯讀取', () => {
    const src = new PowerSource();
    src.simulator.setWatts(110);
    const first = src.update(0.2);
    src.simulator.setWatts(300);
    const peek = src.update(0);
    expect(peek.smoothedWatts).toBeCloseTo(first.smoothedWatts, 6);
  });
});
