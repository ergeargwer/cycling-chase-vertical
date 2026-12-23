import { describe, expect, it } from 'vitest';
import { CROWD_DEFINITIONS, crowdAnchor, PELOTON_CHASE_RATIO } from '../config/crowds';
import { CrowdSimulation } from '../crowds/CrowdSimulation';
import { gapDelta } from '../power/ftpAnchor';
import { GAP_RATE } from '../config/constants';

describe('分組巡航 %FTP', () => {
  it('三組巡航錨點互不相同，且皆為 %FTP 而非絕對時速', () => {
    expect(crowdAnchor('baishatun')).toBeCloseTo(0.48, 6);
    expect(crowdAnchor('marathon')).toBeCloseTo(0.55, 6);
    expect(crowdAnchor('peloton')).toBeCloseTo(0.64, 6);
    expect(CROWD_DEFINITIONS.baishatun.flavorKmh).not.toBe(CROWD_DEFINITIONS.baishatun.anchorRatio);
  });

  it('同一 %FTP 下，繞境比路跑慢、集團比路跑快', () => {
    const player = 0.55;
    expect(gapDelta(player, crowdAnchor('baishatun'), GAP_RATE, 1)).toBeLessThan(0);
    expect(gapDelta(player, crowdAnchor('marathon'), GAP_RATE, 1)).toBeCloseTo(0, 8);
    expect(gapDelta(player, crowdAnchor('peloton'), GAP_RATE, 1)).toBeGreaterThan(0);
  });

  it('各組在自己的巡航功率下 gap 維持', () => {
    for (const kind of ['baishatun', 'marathon', 'peloton'] as const) {
      const sim = new CrowdSimulation();
      sim.reset();
      const crowd = sim.spawn(kind, 0.58);
      const anchor = crowdAnchor(kind);
      for (let i = 0; i < 40; i++) sim.update(1 / 40, anchor);
      const after = sim.snapshots().find((c) => c.id === crowd.id)!;
      expect(after.gap).toBeCloseTo(0.58, 5);
      expect(after.anchorRatio).toBeCloseTo(anchor, 6);
    }
  });

  it('55% 時繞境被追上、集團被拉開', () => {
    const sim = new CrowdSimulation();
    sim.reset();
    const escort = sim.spawn('baishatun', 0.6);
    const pack = sim.spawn('peloton', 0.6);
    for (let i = 0; i < 30; i++) sim.update(1 / 30, 0.55);
    const snaps = sim.snapshots();
    expect(snaps.find((c) => c.id === escort.id)!.gap).toBeLessThan(0.6);
    expect(snaps.find((c) => c.id === pack.id)!.gap).toBeGreaterThan(0.6);
  });

  it('慢於集團巡航時允許後方集團出現', () => {
    expect(PELOTON_CHASE_RATIO).toBeLessThan(crowdAnchor('peloton'));
    expect(0.55).toBeGreaterThan(PELOTON_CHASE_RATIO - 0.05);
    const sim = new CrowdSimulation();
    sim.reset();
    sim.spawn('marathon', 0.7);
    for (let i = 0; i < 90; i++) sim.update(1 / 30, 0.5);
    expect(sim.snapshots().some((c) => c.kind === 'peloton' && c.gap < 0)).toBe(true);
  });
});
