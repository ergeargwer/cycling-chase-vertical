import type { RouteId } from '../routes/routes';

export type AchievementId =
  | 'first-ride'
  | 'first-overtake'
  | 'combo-10'
  | 'workout-complete'
  | 'tss-25'
  | 'tss-50'
  | 'tss-100'
  | 'tss-lifetime-250'
  | 'first-draft'
  | 'first-escort'
  | 'first-catchup'
  | 'distance-5'
  | 'distance-lifetime-20'
  | 'all-routes'
  | 'yangming-climb'
  | 'compliance-90'
  | 'first-sprint'
  | 'hour-ride';

export interface AchievementDef {
  id: AchievementId;
  name: string;
  description: string;
  category: '騎乘' | '訓練' | '路線' | '文化';
}

export interface LifetimeProgress {
  totalRides: number;
  totalDistanceKm: number;
  totalTss: number;
  maxCombo: number;
  maxOvertakesInRide: number;
  routesCompleted: RouteId[];
  workoutsCompleted: string[];
  achievements: Record<string, number>;
  tutorialDone: boolean;
  tutorialSkipped: boolean;
  sprints: number;
  drafts: number;
  escorts: number;
  catchups: number;
  overtakes: number;
}

export interface SessionUnlockContext {
  elapsedSec: number;
  distanceKm: number;
  tss: number;
  overtakes: number;
  drafts: number;
  escorts: number;
  catchups: number;
  maxCombo: number;
  workoutCompleted: boolean;
  workoutName: string;
  compliance: number;
  sprinted: boolean;
  routeId: RouteId;
  routeCompleted: boolean;
}

export const ACHIEVEMENTS: readonly AchievementDef[] = [
  { id: 'first-ride', name: '啟程', description: '完成第一節騎乘。', category: '騎乘' },
  { id: 'first-overtake', name: '首超', description: '第一次超越路跑或單車集團。', category: '騎乘' },
  { id: 'combo-10', name: '連超十', description: '單節連續超越路跑／集團達 10 次。', category: '騎乘' },
  { id: 'workout-complete', name: '課表完成', description: '完成任一預設間歇課表。', category: '訓練' },
  { id: 'tss-25', name: 'TSS 25', description: '單節 TSS 達到 25。', category: '訓練' },
  { id: 'tss-50', name: 'TSS 50', description: '單節 TSS 達到 50。', category: '訓練' },
  { id: 'tss-100', name: 'TSS 100', description: '單節 TSS 達到 100。', category: '訓練' },
  { id: 'tss-lifetime-250', name: '累積 TSS 250', description: '生涯累積 TSS 達到 250。', category: '訓練' },
  { id: 'first-draft', name: '咬住集團', description: '第一次成功吸入單車集團。', category: '騎乘' },
  { id: 'first-escort', name: '同行護送', description: '與白沙屯繞境隊伍同行護送。', category: '文化' },
  { id: 'first-catchup', name: '追回', description: '掉隊後重新追上前方人群。', category: '騎乘' },
  { id: 'distance-5', name: '五公里', description: '單節騎乘達 5 km。', category: '騎乘' },
  { id: 'distance-lifetime-20', name: '累積二十公里', description: '生涯累積距離達 20 km。', category: '騎乘' },
  { id: 'all-routes', name: '北台灣四線', description: '完成鶯歌、淡水、北海岸、陽明山四條路線。', category: '路線' },
  { id: 'yangming-climb', name: '陽明山完攀', description: '完成陽明山爬坡路線一圈。', category: '路線' },
  { id: 'compliance-90', name: '達標九成', description: '課表達成功率達 90%。', category: '訓練' },
  { id: 'first-sprint', name: '第一次衝刺', description: '觸發一次衝刺判定。', category: '騎乘' },
  { id: 'hour-ride', name: '一小時', description: '單節騎乘達 60 分鐘。', category: '訓練' },
] as const;

export const DEFAULT_LIFETIME: LifetimeProgress = {
  totalRides: 0,
  totalDistanceKm: 0,
  totalTss: 0,
  maxCombo: 0,
  maxOvertakesInRide: 0,
  routesCompleted: [],
  workoutsCompleted: [],
  achievements: {},
  tutorialDone: false,
  tutorialSkipped: false,
  sprints: 0,
  drafts: 0,
  escorts: 0,
  catchups: 0,
  overtakes: 0,
};

export function getAchievement(id: AchievementId): AchievementDef {
  return ACHIEVEMENTS.find((a) => a.id === id)!;
}

export function isUnlocked(lifetime: LifetimeProgress, id: AchievementId): boolean {
  return Number.isFinite(lifetime.achievements[id]);
}

export function mergeLifetime(base: LifetimeProgress, session: SessionUnlockContext): LifetimeProgress {
  const routes = new Set(base.routesCompleted);
  if (session.routeCompleted) routes.add(session.routeId);
  const workouts = new Set(base.workoutsCompleted);
  if (session.workoutCompleted && session.workoutName) workouts.add(session.workoutName);
  return {
    ...base,
    totalRides: base.totalRides + 1,
    totalDistanceKm: base.totalDistanceKm + Math.max(0, session.distanceKm),
    totalTss: base.totalTss + Math.max(0, session.tss),
    maxCombo: Math.max(base.maxCombo, session.maxCombo),
    maxOvertakesInRide: Math.max(base.maxOvertakesInRide, session.overtakes),
    routesCompleted: [...routes],
    workoutsCompleted: [...workouts],
    sprints: base.sprints + (session.sprinted ? 1 : 0),
    drafts: base.drafts + Math.max(0, session.drafts),
    escorts: base.escorts + Math.max(0, session.escorts),
    catchups: base.catchups + Math.max(0, session.catchups),
    overtakes: base.overtakes + Math.max(0, session.overtakes),
    achievements: { ...base.achievements },
  };
}

export function evaluateUnlocks(lifetime: LifetimeProgress, session: SessionUnlockContext): AchievementId[] {
  const unlocked: AchievementId[] = [];
  const grant = (id: AchievementId, cond: boolean) => {
    if (cond && !isUnlocked(lifetime, id)) unlocked.push(id);
  };

  grant('first-ride', lifetime.totalRides >= 1);
  grant('first-overtake', lifetime.overtakes >= 1 || session.overtakes >= 1);
  grant('combo-10', lifetime.maxCombo >= 10 || session.maxCombo >= 10);
  grant('workout-complete', lifetime.workoutsCompleted.length >= 1 || session.workoutCompleted);
  grant('tss-25', session.tss >= 25);
  grant('tss-50', session.tss >= 50);
  grant('tss-100', session.tss >= 100);
  grant('tss-lifetime-250', lifetime.totalTss >= 250);
  grant('first-draft', lifetime.drafts >= 1 || session.drafts >= 1);
  grant('first-escort', lifetime.escorts >= 1 || session.escorts >= 1);
  grant('first-catchup', lifetime.catchups >= 1 || session.catchups >= 1);
  grant('distance-5', session.distanceKm >= 5);
  grant('distance-lifetime-20', lifetime.totalDistanceKm >= 20);
  grant('all-routes', lifetime.routesCompleted.length >= 4);
  grant('yangming-climb', lifetime.routesCompleted.includes('yangmingshan-climb') || (session.routeId === 'yangmingshan-climb' && session.routeCompleted));
  grant('compliance-90', session.workoutCompleted && session.compliance >= 0.9);
  grant('first-sprint', lifetime.sprints >= 1 || session.sprinted);
  grant('hour-ride', session.elapsedSec >= 3600);
  return unlocked;
}

export function applyUnlocks(lifetime: LifetimeProgress, ids: AchievementId[], at = Date.now()): LifetimeProgress {
  const achievements = { ...lifetime.achievements };
  for (const id of ids) {
    if (!Number.isFinite(achievements[id])) achievements[id] = at;
  }
  return { ...lifetime, achievements };
}

export function unlockedCount(lifetime: LifetimeProgress): number {
  return ACHIEVEMENTS.filter((a) => isUnlocked(lifetime, a.id)).length;
}

export function sanitizeLifetime(input: Partial<LifetimeProgress> | null | undefined): LifetimeProgress {
  const src = input ?? {};
  const routes = Array.isArray(src.routesCompleted)
    ? src.routesCompleted.filter((id): id is RouteId =>
        id === 'yingge-old-street' || id === 'tamsui-riverside' || id === 'north-coast' || id === 'yangmingshan-climb',
      )
    : [];
  const achievements: Record<string, number> = {};
  if (src.achievements && typeof src.achievements === 'object') {
    for (const [key, value] of Object.entries(src.achievements)) {
      if (ACHIEVEMENTS.some((a) => a.id === key) && Number.isFinite(value)) achievements[key] = Number(value);
    }
  }
  return {
    totalRides: nonNeg(src.totalRides),
    totalDistanceKm: nonNeg(src.totalDistanceKm),
    totalTss: nonNeg(src.totalTss),
    maxCombo: nonNeg(src.maxCombo),
    maxOvertakesInRide: nonNeg(src.maxOvertakesInRide),
    routesCompleted: [...new Set(routes)],
    workoutsCompleted: Array.isArray(src.workoutsCompleted)
      ? src.workoutsCompleted.filter((n) => typeof n === 'string').slice(0, 40)
      : [],
    achievements,
    tutorialDone: Boolean(src.tutorialDone),
    tutorialSkipped: Boolean(src.tutorialSkipped),
    sprints: nonNeg(src.sprints),
    drafts: nonNeg(src.drafts),
    escorts: nonNeg(src.escorts),
    catchups: nonNeg(src.catchups),
    overtakes: nonNeg(src.overtakes),
  };
}

function nonNeg(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n) || n < 0) return 0;
  return n;
}
