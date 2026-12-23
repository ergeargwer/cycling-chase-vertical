import { describe, expect, it } from 'vitest';
import { SessionProgress } from '../progress/SessionProgress';
import { formatDuration, RideSession } from '../session/RideSession';

describe('單節暫停與摘要', () => {
  it('暫停後凍結，繼續後回到騎乘', () => {
    const session = new RideSession();
    expect(session.phase).toBe('riding');
    expect(session.togglePause()).toBe('paused');
    expect(session.frozen).toBe(true);
    expect(session.togglePause()).toBe('riding');
    expect(session.frozen).toBe(false);
  });

  it('Esc 式 pause 在摘要畫面無效', () => {
    const session = new RideSession();
    const progress = new SessionProgress();
    progress.update(10, 150, 20);
    session.end(progress.snapshot(), 200);
    expect(session.pause()).toBe(false);
    expect(session.phase).toBe('summary');
  });

  it('結束本節產出摘要，重開後清空峰值', () => {
    const session = new RideSession();
    const progress = new SessionProgress();
    session.noteWatts(180);
    session.noteWatts(240);
    progress.update(65, 200, 28);
    progress.applyEvents([{ type: 'overtake', crowdId: 'm1', kind: 'marathon', atMs: 1 }]);
    const summary = session.end(progress.snapshot(), 200);
    expect(summary).not.toBeNull();
    expect(summary!.elapsedSec).toBeCloseTo(65, 6);
    expect(summary!.peakWatts).toBe(240);
    expect(summary!.overtakes).toBe(1);
    expect(formatDuration(summary!.elapsedSec)).toBe('01:05');
    session.restart();
    progress.reset();
    expect(session.phase).toBe('riding');
    expect(session.peakWatts).toBe(0);
    expect(progress.snapshot().distanceKm).toBe(0);
  });

  it('暫停期間不累計峰值功率', () => {
    const session = new RideSession();
    session.noteWatts(160);
    session.pause();
    session.noteWatts(300);
    expect(session.peakWatts).toBe(160);
  });
});
