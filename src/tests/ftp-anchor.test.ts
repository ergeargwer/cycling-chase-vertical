import { describe, expect, it } from 'vitest';
import { GAP_RATE } from '../config/constants';
import {
  classifyEffort,
  computeFtpRatio,
  FTP_ANCHORS,
  gapDelta,
  isMatchingCrowd,
  ratioToDisplayKmh,
  relativeClosingRatio,
} from '../power/ftpAnchor';
import { projectGapToScreen } from '../world/projection';
import { CrowdSimulation } from '../crowds/CrowdSimulation';

describe('%FTP 錨定相對位移', () => {
  it('同一 %FTP 不因絕對瓦數改變', () => {
    expect(computeFtpRatio(110, 200)).toBeCloseTo(0.55, 6);
    expect(computeFtpRatio(165, 300)).toBeCloseTo(0.55, 6);
    expect(computeFtpRatio(110, 200)).toBeCloseTo(computeFtpRatio(165, 300), 6);
  });

  it('55%FTP 與人群同速，相對接近率為 0', () => {
    expect(relativeClosingRatio(0.55, FTP_ANCHORS.match)).toBeCloseTo(0, 8);
    expect(gapDelta(0.55, 0.55, GAP_RATE, 1)).toBeCloseTo(0, 8);
    expect(isMatchingCrowd(0.55, 0.55)).toBe(true);
    expect(classifyEffort(0.55)).toBe('match');
  });

  it('80%+ 相對接近率為正，人群間距縮小', () => {
    expect(relativeClosingRatio(0.8, 0.55)).toBeGreaterThan(0);
    expect(gapDelta(0.8, 0.55, GAP_RATE, 1)).toBeLessThan(0);
    expect(classifyEffort(0.8)).toBe('overtake');
    expect(classifyEffort(0.95)).toBe('overtake');
  });

  it('40%- 相對接近率為負，人群間距拉開', () => {
    expect(relativeClosingRatio(0.4, 0.55)).toBeLessThan(0);
    expect(gapDelta(0.4, 0.55, GAP_RATE, 1)).toBeGreaterThan(0);
    expect(classifyEffort(0.4)).toBe('dropped');
    expect(classifyEffort(0.25)).toBe('dropped');
  });

  it('顯示時速只跟 %FTP，不跟 FTP 瓦數', () => {
    expect(ratioToDisplayKmh(computeFtpRatio(110, 200))).toBeCloseTo(ratioToDisplayKmh(computeFtpRatio(165, 300)), 6);
    expect(ratioToDisplayKmh(1)).toBeCloseTo(36, 6);
  });
});

describe('直式投影符號', () => {
  it('gap 變小（追上）時畫面 y 變大，人群往騎士方向移動', () => {
    const far = projectGapToScreen(0.8, 0);
    const near = projectGapToScreen(0.3, 0);
    expect(near.y).toBeGreaterThan(far.y);
    expect(near.scale).toBeGreaterThan(far.scale);
  });

  it('gap=0 落在騎士附近，大地平線 gap 在畫面上方', () => {
    const alongside = projectGapToScreen(0, 0);
    const horizon = projectGapToScreen(1, 0);
    expect(alongside.y).toBeGreaterThan(horizon.y);
    expect(horizon.y).toBeLessThan(alongside.y);
  });
});

describe('人群模擬方向', () => {
  it('80% 時前方人群 gap 下降、畫面 y 上升', () => {
    const sim = new CrowdSimulation();
    sim.reset();
    const crowd = sim.spawn('marathon', 0.7);
    const y0 = sim.snapshots().find((c) => c.id === crowd.id)!.pose.y;
    for (let i = 0; i < 30; i++) sim.update(1 / 30, 0.8);
    const after = sim.snapshots().find((c) => c.id === crowd.id)!;
    expect(after.gap).toBeLessThan(0.7);
    expect(after.pose.y).toBeGreaterThan(y0);
  });

  it('40% 時前方人群 gap 上升、畫面 y 下降（往地平線拉開）', () => {
    const sim = new CrowdSimulation();
    sim.reset();
    const crowd = sim.spawn('peloton', 0.5);
    const y0 = sim.snapshots().find((c) => c.id === crowd.id)!.pose.y;
    for (let i = 0; i < 30; i++) sim.update(1 / 30, 0.4);
    const after = sim.snapshots().find((c) => c.id === crowd.id)!;
    expect(after.gap).toBeGreaterThan(0.5);
    expect(after.pose.y).toBeLessThan(y0);
  });

  it('55% 時路跑人群 gap 維持', () => {
    const sim = new CrowdSimulation();
    sim.reset();
    const crowd = sim.spawn('marathon', 0.6);
    for (let i = 0; i < 45; i++) sim.update(1 / 30, 0.55);
    const after = sim.snapshots().find((c) => c.id === crowd.id)!;
    expect(after.gap).toBeCloseTo(0.6, 5);
  });
});
