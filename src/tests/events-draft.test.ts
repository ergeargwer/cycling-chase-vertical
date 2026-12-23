import { describe, expect, it } from 'vitest';
import { CrowdSimulation } from '../crowds/CrowdSimulation';
import { draftSavedWatts, draftedEquivalentWatts, isDraftingEligible } from '../events/DraftingModel';
import { EventQueue } from '../events/EventQueue';
import { detectPassEvents, eventBanner, type CrowdTrackState } from '../events/PassDetector';

function track(partial: Partial<CrowdTrackState> = {}): CrowdTrackState {
  return {
    id: 'peloton-1',
    kind: 'peloton',
    gap: 0.12,
    prevGap: 0.12,
    matchHoldSec: 0,
    escortFired: false,
    resolved: false,
    anchorRatio: 0.64,
    draftHoldSec: 0,
    draftFired: false,
    droppedFired: false,
    catchupFired: false,
    ...partial,
  };
}

describe('集團吸入', () => {
  it('只有單車集團在近距離咬住時可吸入；繞境永不吸入', () => {
    expect(isDraftingEligible('peloton', 0.12, 0.64, 0.64)).toBe(true);
    expect(isDraftingEligible('baishatun', 0.12, 0.48, 0.48)).toBe(false);
    expect(isDraftingEligible('marathon', 0.12, 0.55, 0.55)).toBe(false);
    expect(isDraftingEligible('peloton', 0.5, 0.64, 0.64)).toBe(false);
  });

  it('節省模型：等效功率高於實際輸出', () => {
    expect(draftedEquivalentWatts(144)).toBeGreaterThan(144);
    expect(draftSavedWatts(144)).toBeGreaterThan(40);
  });

  it('維持吸入足夠時間觸發 draft 事件', () => {
    const crowd = track({ draftHoldSec: 1.3 });
    const events = detectPassEvents(crowd, 0.64, 0.2, 3000);
    expect(events.some((e) => e.type === 'draft')).toBe(true);
  });
});

describe('掉隊與追趕', () => {
  it('拉開後再加速接近可觸發追趕', () => {
    const crowd = track({
      kind: 'marathon',
      id: 'marathon-1',
      anchorRatio: 0.55,
      gap: 0.7,
      prevGap: 0.74,
      resolved: true,
      droppedFired: true,
    });
    const events = detectPassEvents(crowd, 0.8, 0.05, 4000);
    expect(events.some((e) => e.type === 'catchup')).toBe(true);
  });

  it('繞境拉開文案維持非敵對', () => {
    expect(eventBanner({ type: 'dropped', crowdId: 'b', kind: 'baishatun', atMs: 1 })).toContain('緩行');
    expect(eventBanner({ type: 'overtake', crowdId: 'b', kind: 'baishatun', atMs: 1 })).toContain('輕聲超越');
    expect(eventBanner({ type: 'catchup', crowdId: 'b', kind: 'baishatun', atMs: 1 })).toContain('跟上');
  });
});

describe('事件佇列與冷卻', () => {
  it('同類事件在冷卻內被丟棄', () => {
    const q = new EventQueue();
    const a = q.enqueue([{ type: 'overtake', crowdId: 'm1', kind: 'marathon', atMs: 0 }], 0);
    const b = q.enqueue([{ type: 'overtake', crowdId: 'm2', kind: 'marathon', atMs: 100 }], 100);
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(0);
    expect(q.droppedByCooldown).toBe(1);
  });

  it('呈現端一次只吐一則', () => {
    const q = new EventQueue();
    q.enqueue(
      [
        { type: 'overtake', crowdId: 'm1', kind: 'marathon', atMs: 0 },
        { type: 'escort', crowdId: 'p1', kind: 'peloton', atMs: 0 },
      ],
      0,
    );
    expect(q.presentNext(0)?.type).toBe('overtake');
    expect(q.presentNext(100)).toBeNull();
    expect(q.presentNext(500)?.type).toBe('escort');
  });
});

describe('模擬層吸入查詢', () => {
  it('咬住集團近距離時 isDrafting 為真', () => {
    const sim = new CrowdSimulation();
    sim.reset();
    sim.spawn('peloton', 0.12);
    expect(sim.isDrafting(0.64)).toBe(true);
    expect(sim.isDrafting(0.4)).toBe(false);
  });
});
