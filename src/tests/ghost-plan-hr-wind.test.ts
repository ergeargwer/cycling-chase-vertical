import { describe, expect, it } from 'vitest';
import { parseHeartRateMeasurement } from '../ble/parsers';
import { CrowdSimulation } from '../crowds/CrowdSimulation';
import { describeUnknownError, showFatalError } from '../errors/errorBoundary';
import { eventBanner } from '../events/PassDetector';
import {
  GhostRecorder,
  detectGhostRaceEvent,
  ghostGapFromDistances,
  ghostRaceBanner,
  interpolateGhost,
  isBetterGhost,
  sanitizeGhostRide,
} from '../ghost/GhostRide';
import {
  HeartRateSource,
  analyzeDecoupling,
  classifyHeartRateZone,
  simulatedTargetHr,
} from '../heart/heartRate';
import { DEFAULT_PREFS, memoryStorage, SaveStore } from '../storage/SaveStore';
import {
  clampDaysPerWeek,
  formatPlanMarkdown,
  generateFourWeekPlan,
  markPlanDayComplete,
  nextOpenPlanDay,
  planCompletion,
  sanitizePlanProgress,
  trainingWeekdays,
} from '../training/periodization';
import { formatRideHud, ghostHudLine } from '../world/rideHud';
import {
  crowdWindFactor,
  getWeather,
  riderWindFactor,
  weatherHudLabel,
  windAdjustedDisplayKmh,
  windEventSuffix,
} from '../weather/windModel';
import { renderPlanHtml, renderSummaryHtml } from '../ui/domPanels';

function view(bytes: number[]): DataView {
  return new DataView(Uint8Array.from(bytes).buffer);
}

describe('幽靈車手', () => {
  it('錄製後可依時間內插距離', () => {
    const rec = new GhostRecorder();
    rec.reset('tamsui-riverside', 200);
    rec.note(0.3, 0.1, 140, 0.7);
    rec.note(0.3, 0.2, 160, 0.8);
    const ride = rec.snapshot(155);
    expect(ride.samples.length).toBeGreaterThanOrEqual(2);
    const mid = interpolateGhost(ride, ride.samples[0]!.t);
    expect(mid?.distanceKm).toBeCloseTo(ride.samples[0]!.distanceKm, 5);
  });

  it('幽靈在前方時 gap 為正，追上後為負', () => {
    expect(ghostGapFromDistances(1.0, 1.12)).toBeGreaterThan(0);
    expect(ghostGapFromDistances(1.2, 1.12)).toBeLessThan(0);
  });

  it('較長距離可取代舊幽靈，過短騎乘不存', () => {
    const rec = new GhostRecorder();
    rec.reset('north-coast', 210);
    for (let i = 0; i < 40; i++) rec.note(0.25, 0.02 * (i + 1), 150, 0.75);
    const a = rec.snapshot(160);
    expect(isBetterGhost(a, null)).toBe(true);
    const better = { ...a, distanceKm: a.distanceKm + 0.2, npWatts: a.npWatts };
    expect(isBetterGhost(better, a)).toBe(true);
    expect(isBetterGhost({ ...a, elapsedSec: 3, distanceKm: 0.01, samples: a.samples.slice(0, 1) }, a)).toBe(false);
  });

  it('競速事件與橫幅文案', () => {
    expect(detectGhostRaceEvent(0.2, 0.01)).toBe('ghost-pass');
    expect(detectGhostRaceEvent(-0.1, 0)).toBe('ghost-caught');
    expect(ghostRaceBanner('ghost-pass')).toContain('幽靈');
    expect(ghostHudLine({ racing: true, hasGhost: true, gap: 0.2, ghostWatts: 180 })).toContain('前方');
  });

  it('壞幽靈資料會被丟棄，存檔可讀回最佳騎乘', () => {
    expect(sanitizeGhostRide({ routeId: 'nope' })).toBeNull();
    const store = new SaveStore(memoryStorage());
    const rec = new GhostRecorder();
    rec.reset('tamsui-riverside', 200);
    for (let i = 0; i < 40; i++) rec.note(0.25, 0.03 * (i + 1), 155, 0.77);
    store.saveGhost(rec.snapshot(160));
    expect(store.load().ghosts['tamsui-riverside']?.samples.length).toBeGreaterThan(0);
    store.clearGhost('tamsui-riverside');
    expect(store.load().ghosts['tamsui-riverside']).toBeUndefined();
  });
});

describe('四周訓練計畫', () => {
  it('依可用天數排出基礎／強化／巔峰／恢復', () => {
    expect(clampDaysPerWeek(9)).toBe(6);
    expect(trainingWeekdays(3)).toEqual([2, 4, 6]);
    const plan = generateFourWeekPlan(220, 3, 1);
    expect(plan.days).toHaveLength(28);
    expect(plan.days.filter((d) => d.week === 1)[0]?.phase).toBe('base');
    expect(plan.days.find((d) => d.week === 2 && !d.rest)?.phase).toBe('build');
    expect(plan.days.find((d) => d.week === 3 && !d.rest)?.phase).toBe('peak');
    expect(plan.days.find((d) => d.week === 4 && !d.rest)?.phase).toBe('recovery');
    expect(plan.days.filter((d) => !d.rest)).toHaveLength(12);
  });

  it('進度追蹤可完成下一堂並輸出文件', () => {
    const progress = { plan: generateFourWeekPlan(200, 3, 1), completedIds: [] as string[] };
    const next = nextOpenPlanDay(progress);
    expect(next?.workoutId).toBeTruthy();
    const after = markPlanDayComplete(progress, next!.id);
    expect(planCompletion(after).done).toBe(1);
    expect(formatPlanMarkdown(after)).toContain('四周訓練計畫');
    expect(renderPlanHtml(after)).toContain('第 1 週');
  });

  it('壞計畫資料會重建，完成清單只保留有效訓練日', () => {
    const cleaned = sanitizePlanProgress({
      plan: { ftpWatts: 180, daysPerWeek: 4, createdAt: 9 },
      completedIds: ['w1d1', 'nope', 'w1d2'],
    });
    expect(cleaned?.plan.daysPerWeek).toBe(4);
    expect(cleaned?.completedIds.every((id) => cleaned.plan.days.some((d) => d.id === id && !d.rest))).toBe(true);
    expect(sanitizePlanProgress(null)).toBeNull();
  });
});

describe('心率解析、區間與脫鉤', () => {
  it('Heart Rate 0x2A37 UINT8 與 UINT16', () => {
    const u8 = parseHeartRateMeasurement(view([0x00, 142]));
    expect(u8?.heartRateBpm).toBe(142);
    const u16 = parseHeartRateMeasurement(view([0x01, 0x2c, 0x01]));
    expect(u16?.heartRateBpm).toBe(300);
    expect(parseHeartRateMeasurement(view([0x00]))).toBeNull();
    const rr = parseHeartRateMeasurement(view([0x10, 88, 0x00, 0x04]));
    expect(rr?.heartRateBpm).toBe(88);
    expect(rr?.rrIntervalsSec?.[0]).toBeCloseTo(1, 5);
  });

  it('心率區間依最大心率切分', () => {
    expect(classifyHeartRateZone(110, 190).id).toBe('HR1');
    expect(classifyHeartRateZone(150, 190).id).toBe('HR3');
    expect(classifyHeartRateZone(180, 190).id).toBe('HR5');
    expect(simulatedTargetHr(1, 60, 190)).toBeGreaterThan(simulatedTargetHr(0.5, 60, 190));
  });

  it('模擬心率會延遲追上目標， live 樣本優先', () => {
    const src = new HeartRateSource();
    src.setProfile(190, 60);
    const first = src.update(1, 0.9, 1000);
    expect(first.live).toBe(false);
    expect(first.bpm).toBeGreaterThan(60);
    src.ingestLive(155, 2000, 'ble-hr');
    expect(src.update(0.2, 0.5, 2100).bpm).toBe(155);
  });

  it('後半心率相對上升判定有氧脫鉤', () => {
    const samples = [];
    for (let t = 0; t <= 600; t += 10) {
      const hr = t < 300 ? 140 : 155;
      samples.push({ t, watts: 180, hr });
    }
    const result = analyzeDecoupling(samples, 480);
    expect(result.ready).toBe(true);
    expect(result.decouplingPct).toBeGreaterThan(5);
    expect(result.label).toBe('有氧脫鉤');
    expect(analyzeDecoupling(samples.slice(0, 4)).ready).toBe(false);
  });
});

describe('天氣風阻', () => {
  it('無風係數為 1，逆風降低騎士有效速度', () => {
    expect(riderWindFactor(0)).toBeCloseTo(1, 8);
    expect(crowdWindFactor(0)).toBeCloseTo(1, 8);
    expect(riderWindFactor(5)).toBeLessThan(1);
    expect(riderWindFactor(-4)).toBeGreaterThan(1);
    expect(crowdWindFactor(5)).toBeGreaterThan(riderWindFactor(5));
    expect(windAdjustedDisplayKmh(20, 5)).toBeLessThan(20);
    expect(getWeather('headwind').headwindMs).toBeGreaterThan(0);
    expect(weatherHudLabel('tailwind')).toContain('順風');
  });

  it('逆風時 55% 路跑會被拉開，事件文案帶風況', () => {
    const sim = new CrowdSimulation();
    sim.reset();
    const crowd = sim.spawn('marathon', 0.6);
    for (let i = 0; i < 40; i++) sim.update(1 / 40, 0.55, 0, 5);
    expect(sim.snapshots().find((c) => c.id === crowd.id)!.gap).toBeGreaterThan(0.6);
    expect(windEventSuffix(5)).toContain('逆風');
    expect(eventBanner({ type: 'overtake', crowdId: '1', kind: 'marathon', atMs: 0 }, windEventSuffix(5))).toContain(
      '逆風中',
    );
    expect(eventBanner({ type: 'escort', crowdId: '2', kind: 'baishatun', atMs: 0 }, windEventSuffix(-4))).toContain(
      '順風助推',
    );
  });

  it('順風時 55% 可追上原本同速的路跑', () => {
    const sim = new CrowdSimulation();
    sim.reset();
    const crowd = sim.spawn('marathon', 0.6);
    for (let i = 0; i < 40; i++) sim.update(1 / 40, 0.55, 0, -4);
    expect(sim.snapshots().find((c) => c.id === crowd.id)!.gap).toBeLessThan(0.6);
  });
});

describe('HUD、錯誤邊界與結算面板', () => {
  it('HUD 含心率、天氣與幽靈列', () => {
    const text = formatRideHud({
      smoothedWatts: 140,
      ftpRatio: 0.7,
      displayKmh: 22,
      sprinting: false,
      zoneId: 'Z2',
      zoneName: '耐力',
      cadenceRpm: 85,
      ftpWatts: 200,
      sourceLabel: '模擬',
      phaseLabel: '騎乘',
      matchRatio: 0.55,
      npWatts: 145,
      routeName: '淡水河濱',
      gradeLabel: '+0.1%',
      remainKm: 3.2,
      stageName: '淡水河濱 · 練習道',
      distanceKm: 1.2,
      elapsedSec: 90,
      fpsTag: '',
      overtakes: 1,
      overtaken: 0,
      dropped: 0,
      escorts: 0,
      drafts: 0,
      catchups: 0,
      workoutLine: '自由騎',
      draftLine: '',
      colorVision: 'default',
      heartRateBpm: 148,
      hrZoneId: 'HR3',
      hrZoneName: '節奏',
      hrLive: false,
      decouplingLabel: '需滿 8 分鐘',
      weatherId: 'headwind',
      ghostLine: '幽靈在前方 0.20 · 160 W',
    });
    expect(text).toContain('心率 148');
    expect(text).toContain('逆風');
    expect(text).toContain('幽靈在前方');
  });

  it('錯誤邊界把未知例外轉成可顯示文字', () => {
    expect(describeUnknownError(new Error('boom'))).toBe('boom');
    const overlay = { hidden: true } as HTMLElement;
    const message = { textContent: '' } as HTMLElement;
    showFatalError({ overlay, message }, new Error('場景失敗'));
    expect(overlay.hidden).toBe(false);
    expect(message.textContent).toContain('場景失敗');
  });

  it('結算面板可附加幽靈與脫鉤資訊', () => {
    const html = renderSummaryHtml(
      {
        elapsedSec: 60,
        distanceKm: 1,
        avgWatts: 150,
        overtakes: 1,
        overtaken: 0,
        dropped: 0,
        escorts: 0,
        drafts: 0,
        catchups: 0,
        stageName: '淡水',
        peakWatts: 200,
        ftpWatts: 200,
        npWatts: 155,
        intensityFactor: 0.77,
        tss: 5,
        caloriesKcal: 20,
        kilojoules: 9,
        weightKg: 70,
        workoutName: '自由騎',
        compliance: 0,
        workCompliance: 0,
        zoneTimes: {},
      },
      'default',
      ['已更新本路線最佳幽靈'],
    );
    expect(html).toContain('已更新本路線最佳幽靈');
  });

  it('舊存檔缺新欄位時回退天氣與心率預設', () => {
    const store = new SaveStore(
      memoryStorage({
        'cycling-chase-vertical:v1': JSON.stringify({ ftpWatts: 210, prefs: { muted: true } }),
      }),
    );
    const loaded = store.load();
    expect(loaded.ftpWatts).toBe(210);
    expect(loaded.prefs.weatherId).toBe(DEFAULT_PREFS.weatherId);
    expect(loaded.prefs.maxHr).toBe(DEFAULT_PREFS.maxHr);
    expect(loaded.ghosts).toEqual({});
    expect(loaded.plan).toBeNull();
  });

  it('無風時事件文案不加風況後綴', () => {
    expect(windEventSuffix(0)).toBe('');
    expect(eventBanner({ type: 'dropped', crowdId: '3', kind: 'peloton', atMs: 0 })).toBe('單車集團 拉開了');
  });

  it('幽靈內插超過最後樣本時停在終點', () => {
    const rec = new GhostRecorder();
    rec.reset('yingge-old-street', 200);
    rec.note(0.3, 0.4, 150, 0.75);
    rec.note(0.3, 0.8, 150, 0.75);
    const ride = rec.snapshot(150);
    const last = interpolateGhost(ride, 99);
    expect(last?.distanceKm).toBeCloseTo(ride.samples[ride.samples.length - 1]!.distanceKm, 5);
  });
});
