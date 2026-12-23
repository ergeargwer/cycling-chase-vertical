import { describe, expect, it } from 'vitest';
import { bgmLayerForCadence, cueForEvent } from '../audio/audioCues';
import { AudioEngine } from '../audio/AudioEngine';
import { ComboTracker, MilestoneTracker, shakeSpec, speedLineIntensity } from '../juice/JuiceFx';
import {
  intensityFactor,
  normalizedPowerFromSeries,
  TrainingMetrics,
  trainingStressScore,
} from '../metrics/TrainingMetrics';
import { DEFAULT_PREFS, HISTORY_LIMIT, memoryStorage, SaveStore } from '../storage/SaveStore';

describe('訓練數據 NP / IF / TSS', () => {
  it('穩定功率的 NP 接近平均功率', () => {
    const series = Array.from({ length: 60 }, () => 200);
    expect(normalizedPowerFromSeries(series)).toBeCloseTo(200, 5);
  });

  it('間歇功率的 NP 高於平均功率', () => {
    const series = [...Array.from({ length: 30 }, () => 300), ...Array.from({ length: 30 }, () => 100)];
    const avg = 200;
    expect(normalizedPowerFromSeries(series)).toBeGreaterThan(avg);
  });

  it('IF 與 TSS：一小時 FTP 騎乘 TSS 約 100', () => {
    expect(intensityFactor(200, 200)).toBeCloseTo(1, 6);
    expect(trainingStressScore(3600, 200, 200)).toBeCloseTo(100, 5);
  });

  it('Metrics 累積區間時間、最大功率與卡路里', () => {
    const m = new TrainingMetrics();
    for (let i = 0; i < 40; i++) m.update(0.5, 200, 200);
    const snap = m.snapshot(200, 70);
    expect(snap.maxWatts).toBe(200);
    expect(snap.avgWatts).toBeCloseTo(200, 5);
    expect(snap.zoneTimes.Z4).toBeGreaterThan(10);
    expect(snap.caloriesKcal).toBeGreaterThan(0);
    expect(snap.npWatts).toBeGreaterThan(0);
  });
});

describe('存檔與設定', () => {
  it('寫入 FTP／體重／偏好後可讀回', () => {
    const store = new SaveStore(memoryStorage());
    store.save({
      ftpWatts: 245,
      weightKg: 68,
      prefs: { ...DEFAULT_PREFS, muted: true, shake: 'off', juiceEnabled: false, defaultErg: true },
      history: [],
      progress: store.load().progress,
      ghosts: {},
      plan: null,
    });
    const loaded = store.load();
    expect(loaded.ftpWatts).toBe(245);
    expect(loaded.weightKg).toBe(68);
    expect(loaded.prefs.muted).toBe(true);
    expect(loaded.prefs.shake).toBe('off');
  });

  it('歷史只保留最近 10 次', () => {
    const store = new SaveStore(memoryStorage());
    for (let i = 0; i < 12; i++) {
      store.pushHistory({
        at: i,
        elapsedSec: 60,
        distanceKm: 1,
        avgWatts: 150,
        maxWatts: 200,
        npWatts: 155,
        intensityFactor: 0.7,
        tss: 10,
        caloriesKcal: 20,
        ftpWatts: 200,
        workoutName: '自由騎',
        compliance: 0,
      });
    }
    expect(store.load().history).toHaveLength(HISTORY_LIMIT);
    expect(store.load().history[0]!.at).toBe(11);
  });

  it('壞資料回退預設值', () => {
    const store = new SaveStore(memoryStorage({ 'cycling-chase-vertical:v1': '{not json' }));
    expect(store.load().ftpWatts).toBe(200);
  });
});

describe('Juice 與音效對照', () => {
  it('震動可關閉，速度線隨時速上升', () => {
    expect(shakeSpec('off', 'overtake')).toBeNull();
    expect(shakeSpec('high', 'overtake')!.intensity).toBeGreaterThan(shakeSpec('low', 'overtake')!.intensity);
    expect(speedLineIntensity(32, false)).toBeGreaterThan(speedLineIntensity(16, false));
    expect(speedLineIntensity(22, true)).toBeGreaterThan(speedLineIntensity(22, false));
  });

  it('連續超越累積 combo，繞境不計入戰鬥 combo', () => {
    const combo = new ComboTracker();
    expect(combo.note({ type: 'overtake', crowdId: '1', kind: 'marathon', atMs: 0 }, 0)).toBe(1);
    expect(combo.note({ type: 'overtake', crowdId: '2', kind: 'peloton', atMs: 0 }, 1000)).toBe(2);
    expect(combo.note({ type: 'overtake', crowdId: '3', kind: 'baishatun', atMs: 0 }, 1500)).toBe(2);
    combo.note({ type: 'dropped', crowdId: '4', kind: 'marathon', atMs: 0 }, 2000);
    expect(combo.count).toBe(0);
  });

  it('里程碑只觸發一次', () => {
    const m = new MilestoneTracker();
    expect(m.check(0.9)).toBeNull();
    expect(m.check(1.01)?.km).toBe(1);
    expect(m.check(1.2)).toBeNull();
  });

  it('繞境超越使用輕聲音效，踏頻對應 BGM 層', () => {
    expect(cueForEvent('overtake', 'baishatun')).toBe('overtake-soft');
    expect(cueForEvent('overtake', 'peloton')).toBe('overtake');
    expect(bgmLayerForCadence(60).id).toBe('idle');
    expect(bgmLayerForCadence(88).bpm).toBe(120);
    expect(bgmLayerForCadence(100).id).toBe('drive');
  });

  it('靜音時仍記錄 cue，且無 AudioContext 不丟錯', () => {
    const audio = new AudioEngine();
    audio.setMuted(true);
    audio.playCue('overtake');
    expect(audio.lastCue).toBe('overtake');
    audio.setCadence(90);
    expect(audio.currentLayer.id).toBe('tempo');
  });
});
