import { describe, expect, it } from 'vitest';
import { applyA11yToDocument, fontScaleFactor, hudFontSizePx, prefersReducedMotion } from '../a11y/applyA11y';
import { hapticPattern, pulseHaptic } from '../a11y/haptics';
import { COLORBLIND_ZONE_COLORS, zoneColor, zonesForVision } from '../a11y/zonePalette';
import { csvCell, historyToCsv, historyToJson } from '../export/rideExport';
import { FrameRateMonitor, flashAllowed, shakeAllowed, speedLineBudget } from '../perf/FrameRateMonitor';
import { ObjectPool, createSpeedLinePool } from '../perf/ObjectPool';
import { POWER_ZONES } from '../power/powerZones';
import { DEFAULT_PREFS, memoryStorage, SaveStore } from '../storage/SaveStore';

describe('無障礙設定', () => {
  it('色盲友善色與標準色不同，且七區都有顏色', () => {
    expect(zonesForVision('colorblind')).toHaveLength(7);
    expect(zoneColor('Z2', 'colorblind')).toBe(COLORBLIND_ZONE_COLORS.Z2);
    expect(zoneColor('Z5', 'default')).toBe(POWER_ZONES.find((z) => z.id === 'Z5')!.color);
    expect(zoneColor('Z1', 'colorblind')).not.toBe(zoneColor('Z2', 'colorblind'));
  });

  it('字體大小與減少動態可套用', () => {
    expect(fontScaleFactor('large')).toBeGreaterThan(fontScaleFactor('small'));
    expect(hudFontSizePx('large')).toBeGreaterThan(hudFontSizePx('medium'));
    expect(prefersReducedMotion({ ...DEFAULT_PREFS, reduceMotion: true })).toBe(true);
    const root = { dataset: {} as DOMStringMap, style: { setProperty: (_k: string, _v: string) => undefined } };
    applyA11yToDocument({ ...DEFAULT_PREFS, fontScale: 'large', reduceMotion: true, colorVision: 'colorblind' }, root as unknown as HTMLElement);
    expect(root.dataset.fontScale).toBe('large');
    expect(root.dataset.reduceMotion).toBe('true');
    expect(root.dataset.colorVision).toBe('colorblind');
  });

  it('震動關閉時不呼叫 vibrate，開啟時送出分級波形', () => {
    const calls: Array<number | number[]> = [];
    const vibrate = (pattern: number | number[]) => {
      calls.push(pattern);
      return true;
    };
    expect(pulseHaptic('medium', false, vibrate)).toBe(false);
    expect(calls).toHaveLength(0);
    expect(pulseHaptic('heavy', true, vibrate)).toBe(true);
    expect(calls[0]).toEqual(hapticPattern('heavy'));
  });

  it('新偏好寫入存檔，舊存檔缺欄位時回退預設', () => {
    const store = new SaveStore(memoryStorage());
    store.save({
      ftpWatts: 210,
      weightKg: 66,
      prefs: {
        ...DEFAULT_PREFS,
        colorVision: 'colorblind',
        fontScale: 'large',
        reduceMotion: true,
        hapticEnabled: false,
        muted: true,
      },
      history: [],
      progress: store.load().progress,
      ghosts: {},
      plan: null,
    });
    const loaded = store.load();
    expect(loaded.prefs.colorVision).toBe('colorblind');
    expect(loaded.prefs.fontScale).toBe('large');
    expect(loaded.prefs.reduceMotion).toBe(true);
    expect(loaded.prefs.hapticEnabled).toBe(false);

    const legacy = new SaveStore(
      memoryStorage({
        'cycling-chase-vertical:v1': JSON.stringify({
          ftpWatts: 200,
          weightKg: 70,
          prefs: { muted: true, shake: 'off', juiceEnabled: false, defaultErg: true },
          history: [],
        }),
      }),
    );
    const old = legacy.load();
    expect(old.prefs.muted).toBe(true);
    expect(old.prefs.fontScale).toBe('medium');
    expect(old.prefs.routeId).toBe('tamsui-riverside');
    expect(old.progress.tutorialDone).toBe(false);
  });
});

describe('物件池與幀率降級', () => {
  it('物件池重用已歸還物件', () => {
    const pool = new ObjectPool(() => ({ n: 0 }), (item) => { item.n = 0; }, 8);
    const a = pool.acquire();
    a.n = 7;
    pool.release(a);
    const b = pool.acquire();
    expect(b).toBe(a);
    expect(b.n).toBe(0);
    expect(pool.created).toBe(1);
  });

  it('速度線粒子池可預熱', () => {
    const pool = createSpeedLinePool(16);
    pool.prewarm(4);
    expect(pool.idleCount).toBe(4);
    const p = pool.acquire();
    pool.release(p);
    expect(pool.idleCount).toBe(4);
  });

  it('持續低幀率會降 juice 等級，減少動態時速度線預算為 0', () => {
    const mon = new FrameRateMonitor();
    for (let i = 0; i < 180; i++) mon.noteFrame(1 / 24);
    expect(mon.avgFps).toBeLessThan(42);
    expect(mon.quality === 'reduced' || mon.quality === 'minimal').toBe(true);
    expect(speedLineBudget('full', false)).toBeGreaterThan(speedLineBudget('reduced', false));
    expect(speedLineBudget('full', true)).toBe(0);
    expect(flashAllowed('minimal', false, true)).toBe(false);
    expect(shakeAllowed('full', true)).toBe(false);
  });

  it('關閉自動降級時維持 full', () => {
    const mon = new FrameRateMonitor();
    mon.setAutoDegrade(false);
    for (let i = 0; i < 120; i++) mon.noteFrame(1 / 20);
    expect(mon.quality).toBe('full');
  });
});

describe('騎乘紀錄匯出', () => {
  const rides = [
    {
      at: Date.parse('2026-12-23T04:00:00.000Z'),
      elapsedSec: 120,
      distanceKm: 1.2,
      avgWatts: 150,
      maxWatts: 220,
      npWatts: 160,
      intensityFactor: 0.8,
      tss: 4.2,
      caloriesKcal: 30,
      ftpWatts: 200,
      workoutName: '自由騎',
      compliance: 0,
      routeName: '淡水河濱',
    },
  ];

  it('JSON 含 app 標記與騎乘陣列', () => {
    const json = historyToJson(rides, '0.4.0');
    const parsed = JSON.parse(json) as { app: string; rides: unknown[] };
    expect(parsed.app).toBe('cycling-chase-vertical');
    expect(parsed.rides).toHaveLength(1);
  });

  it('CSV 含 BOM、表頭與路線欄，逗號欄位會跳脫', () => {
    const csv = historyToCsv(rides);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('距離km');
    expect(csv).toContain('淡水河濱');
    expect(csvCell('a,b')).toBe('"a,b"');
  });
});
