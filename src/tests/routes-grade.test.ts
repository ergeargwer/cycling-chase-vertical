import { describe, expect, it } from 'vitest';
import { CrowdSimulation } from '../crowds/CrowdSimulation';
import { ErgController } from '../training/ErgController';
import {
  crowdGradeFactor,
  ergWattsForGrade,
  formatGradePct,
  gradeAdjustedDisplayKmh,
  gradeAdjustedPlayerRatio,
  riderGradeFactor,
} from '../routes/gradePhysics';
import { RouteTracker } from '../routes/RouteTracker';
import {
  DEFAULT_ROUTE_ID,
  getRoute,
  gradeAtKm,
  landmarkAtKm,
  listRoutes,
  maxGradePct,
  routeProgress,
} from '../routes/routes';

describe('台灣路線與坡度剖面', () => {
  it('四條主題路線皆存在，預設為平坦的淡水河濱', () => {
    const ids = listRoutes().map((r) => r.id);
    expect(ids).toEqual(['yingge-old-street', 'tamsui-riverside', 'north-coast', 'yangmingshan-climb']);
    expect(DEFAULT_ROUTE_ID).toBe('tamsui-riverside');
    expect(Math.abs(gradeAtKm(getRoute('tamsui-riverside'), 0))).toBeLessThan(0.3);
    expect(maxGradePct(getRoute('yangmingshan-climb'))).toBeGreaterThan(7);
    expect(getRoute('unknown').id).toBe('tamsui-riverside');
  });

  it('坡度內插與里程進度可計算剩餘距離', () => {
    const coast = getRoute('north-coast');
    const mid = gradeAtKm(coast, 1.8);
    expect(mid).toBeCloseTo(3.4, 5);
    const between = gradeAtKm(coast, 2.6);
    expect(between).toBeGreaterThan(-2.6);
    expect(between).toBeLessThan(3.4);
    const prog = routeProgress(coast, 3);
    expect(prog.remainKm).toBeCloseTo(7.5, 5);
    expect(prog.completedOnce).toBe(false);
    expect(routeProgress(coast, 10.5).completedOnce).toBe(true);
    expect(landmarkAtKm(getRoute('yingge-old-street'), 0).name).toContain('鶯歌');
  });

  it('平路係數為 1，爬坡降低有效出力與顯示時速', () => {
    expect(riderGradeFactor(0)).toBeCloseTo(1, 8);
    expect(crowdGradeFactor(0)).toBeCloseTo(1, 8);
    expect(gradeAdjustedPlayerRatio(0.55, 0)).toBeCloseTo(0.55, 8);
    expect(riderGradeFactor(8)).toBeLessThan(riderGradeFactor(0));
    expect(crowdGradeFactor(8)).toBeGreaterThan(riderGradeFactor(8));
    expect(gradeAdjustedDisplayKmh(19.8, 8)).toBeLessThan(19.8);
    expect(formatGradePct(5.6)).toBe('+5.6%');
  });

  it('平路 55% 路跑 gap 維持；陽明山坡度下同功率會被拉開', () => {
    const flat = new CrowdSimulation();
    flat.reset();
    const a = flat.spawn('marathon', 0.6);
    for (let i = 0; i < 40; i++) flat.update(1 / 40, 0.55, 0);
    expect(flat.snapshots().find((c) => c.id === a.id)!.gap).toBeCloseTo(0.6, 5);

    const climb = new CrowdSimulation();
    climb.reset();
    const b = climb.spawn('marathon', 0.6);
    for (let i = 0; i < 40; i++) climb.update(1 / 40, 0.55, 8);
    expect(climb.snapshots().find((c) => c.id === b.id)!.gap).toBeGreaterThan(0.6);
  });

  it('ERG 坡度模式在上坡提高目標瓦數，關閉時不變', () => {
    expect(ergWattsForGrade(180, 8, false)).toBe(180);
    expect(ergWattsForGrade(180, 0, true)).toBe(180);
    expect(ergWattsForGrade(180, 8, true)).toBeGreaterThan(180);

    const erg = new ErgController();
    erg.setMode('erg');
    let sim = 0;
    erg.tick({
      nowMs: 0,
      targetWatts: 180,
      workoutActive: true,
      bleHasControlPoint: false,
      gradePct: 8,
      gradeMode: true,
      sink: { setSimWatts: (w) => { sim = w; } },
    });
    expect(sim).toBeGreaterThan(180);
  });

  it('RouteTracker 依距離回報地標與完成一圈', () => {
    const tracker = new RouteTracker();
    tracker.setRoute('yangmingshan-climb');
    const start = tracker.update(0.2);
    expect(start.routeName).toBe('陽明山爬坡');
    expect(start.gradePct).toBeGreaterThan(3);
    const done = tracker.update(7.2);
    expect(done.completedOnce).toBe(true);
    expect(tracker.completedOnce).toBe(true);
  });
});
