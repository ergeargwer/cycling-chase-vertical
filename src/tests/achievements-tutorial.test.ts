import { describe, expect, it } from 'vitest';
import {
  ACHIEVEMENTS,
  DEFAULT_LIFETIME,
  applyUnlocks,
  evaluateUnlocks,
  isUnlocked,
  mergeLifetime,
  unlockedCount,
  type LifetimeProgress,
  type SessionUnlockContext,
} from '../achievements/achievements';
import { memoryStorage, SaveStore } from '../storage/SaveStore';
import { TutorialDirector, tutorialNeeded } from '../tutorial/TutorialDirector';

const baseSession = (patch: Partial<SessionUnlockContext> = {}): SessionUnlockContext => ({
  elapsedSec: 600,
  distanceKm: 2,
  tss: 12,
  overtakes: 0,
  drafts: 0,
  escorts: 0,
  catchups: 0,
  maxCombo: 0,
  workoutCompleted: false,
  workoutName: '自由騎',
  compliance: 0,
  sprinted: false,
  routeId: 'tamsui-riverside',
  routeCompleted: false,
  ...patch,
});

describe('成就定義與解鎖', () => {
  it('至少 12 項成就，含首超、連超 10、完成課表、TSS 里程碑', () => {
    expect(ACHIEVEMENTS.length).toBeGreaterThanOrEqual(12);
    const ids = ACHIEVEMENTS.map((a) => a.id);
    expect(ids).toContain('first-overtake');
    expect(ids).toContain('combo-10');
    expect(ids).toContain('workout-complete');
    expect(ids).toContain('tss-50');
    expect(ids).toContain('tss-100');
  });

  it('首超與完成課表會解鎖，且不重複發放', () => {
    const session = baseSession({ overtakes: 1, workoutCompleted: true, workoutName: '耐力 Z2', compliance: 0.8 });
    const merged = mergeLifetime(DEFAULT_LIFETIME, session);
    const first = evaluateUnlocks(merged, session);
    expect(first).toContain('first-ride');
    expect(first).toContain('first-overtake');
    expect(first).toContain('workout-complete');
    const saved = applyUnlocks(merged, first, 1);
    expect(isUnlocked(saved, 'first-overtake')).toBe(true);
    expect(evaluateUnlocks(saved, session)).not.toContain('first-overtake');
  });

  it('連超 10、TSS 與四路線完成可判定', () => {
    let life: LifetimeProgress = { ...DEFAULT_LIFETIME, achievements: {}, routesCompleted: [], workoutsCompleted: [] };
    const combo = baseSession({ maxCombo: 10, tss: 55, routeCompleted: true, routeId: 'tamsui-riverside' });
    life = mergeLifetime(life, combo);
    expect(evaluateUnlocks(life, combo)).toEqual(expect.arrayContaining(['combo-10', 'tss-25', 'tss-50']));

    for (const routeId of ['yingge-old-street', 'north-coast', 'yangmingshan-climb'] as const) {
      const s = baseSession({ routeId, routeCompleted: true });
      life = mergeLifetime(life, s);
    }
    const last = baseSession({ routeId: 'yangmingshan-climb', routeCompleted: true });
    const unlocks = evaluateUnlocks(life, last);
    expect(life.routesCompleted).toHaveLength(4);
    expect(unlocks).toContain('all-routes');
    expect(unlocks).toContain('yangming-climb');
  });

  it('成就寫入存檔後可讀回', () => {
    const store = new SaveStore(memoryStorage());
    const session = baseSession({ overtakes: 2, sprinted: true });
    const merged = mergeLifetime(store.load().progress, session);
    const ids = evaluateUnlocks(merged, session);
    store.saveProgress(applyUnlocks(merged, ids, 99));
    const loaded = store.load();
    expect(loaded.progress.totalRides).toBe(1);
    expect(loaded.progress.achievements['first-sprint']).toBe(99);
    expect(unlockedCount(loaded.progress)).toBeGreaterThan(0);
  });
});

describe('新手教學', () => {
  it('首次需要引導，完成或跳過後不再需要', () => {
    expect(tutorialNeeded({ tutorialDone: false, tutorialSkipped: false })).toBe(true);
    expect(tutorialNeeded({ tutorialDone: true, tutorialSkipped: false })).toBe(false);
    expect(tutorialNeeded({ tutorialDone: true, tutorialSkipped: true })).toBe(false);
  });

  it('三步驟涵蓋功率、超越、課表，可跳過', () => {
    const t = new TutorialDirector();
    const start = t.startIfNeeded(false);
    expect(start.active).toBe(true);
    expect(start.step?.id).toBe('power');
    expect(start.total).toBe(3);
    t.notePowerChanged();
    expect(t.current()?.id).toBe('overtake');
    t.noteOvertake();
    expect(t.current()?.id).toBe('workout');
    t.noteWorkoutSelect();
    expect(t.completed).toBe(true);
    expect(t.active).toBe(false);

    const skip = new TutorialDirector();
    skip.startIfNeeded(false);
    skip.skip();
    expect(skip.skipped).toBe(true);
    expect(skip.active).toBe(false);
  });

  it('已完成教學時 startIfNeeded 不啟動', () => {
    const t = new TutorialDirector();
    const snap = t.startIfNeeded(true);
    expect(snap.active).toBe(false);
    expect(snap.completed).toBe(true);
  });
});
