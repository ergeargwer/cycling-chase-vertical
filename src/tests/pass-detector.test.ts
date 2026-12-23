import { describe, expect, it } from 'vitest';
import { detectPassEvents, type CrowdTrackState } from '../events/PassDetector';

function track(partial: Partial<CrowdTrackState> = {}): CrowdTrackState {
  return {
    id: 'marathon-1',
    kind: 'marathon',
    gap: 0.01,
    prevGap: 0.05,
    matchHoldSec: 0,
    escortFired: false,
    resolved: false,
    ...partial,
  };
}

describe('超越／被超越事件', () => {
  it('前方人群被追上且功率高於同速錨點 → 超越', () => {
    const crowd = track();
    const events = detectPassEvents(crowd, 0.82, 0.016, 1000);
    expect(events.some((e) => e.type === 'overtake')).toBe(true);
  });

  it('後方人群追上且選手低於同速 → 被超越', () => {
    const crowd = track({ prevGap: -0.05, gap: -0.01, kind: 'peloton', id: 'peloton-1' });
    const events = detectPassEvents(crowd, 0.38, 0.016, 1000);
    expect(events.some((e) => e.type === 'overtaken')).toBe(true);
  });

  it('55% 維持足夠時間 → 同行護送', () => {
    const crowd = track({ gap: 0.3, prevGap: 0.3, matchHoldSec: 1.9 });
    const events = detectPassEvents(crowd, 0.55, 0.2, 2000);
    expect(events.some((e) => e.type === 'escort')).toBe(true);
  });
});
