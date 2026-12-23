import { getWorkout, workoutDurationSec, type WorkoutId } from './workouts';

export type PlanPhase = 'base' | 'build' | 'peak' | 'recovery';

export interface PlanDay {
  id: string;
  week: 1 | 2 | 3 | 4;
  weekday: number;
  phase: PlanPhase;
  rest: boolean;
  workoutId: WorkoutId | null;
  title: string;
  targetTss: number;
  durationMin: number;
  notes: string;
}

export interface TrainingPlan {
  createdAt: number;
  ftpWatts: number;
  daysPerWeek: number;
  days: PlanDay[];
}

export interface PlanProgress {
  plan: TrainingPlan;
  completedIds: string[];
}

export const PHASE_LABEL: Record<PlanPhase, string> = {
  base: '基礎',
  build: '強化',
  peak: '巔峰',
  recovery: '恢復',
};

const WEEK_PHASE: PlanPhase[] = ['base', 'build', 'peak', 'recovery'];

const PHASE_WORKOUTS: Record<PlanPhase, WorkoutId[]> = {
  base: ['endurance-z2', 'tempo-3x8', 'endurance-z2', 'sweet-spot'],
  build: ['sweet-spot', 'tempo-3x8', 'endurance-z2', 'threshold-2x20'],
  peak: ['vo2-30-30', 'threshold-2x20', 'sweet-spot', 'vo2-30-30'],
  recovery: ['endurance-z2', 'endurance-z2', 'tempo-3x8'],
};

export function clampDaysPerWeek(days: number): number {
  const n = Math.round(Number(days));
  if (!Number.isFinite(n)) return 3;
  return Math.min(6, Math.max(2, n));
}

export function clampPlanFtp(ftp: number): number {
  const n = Math.round(Number(ftp));
  if (!Number.isFinite(n)) return 200;
  return Math.min(500, Math.max(80, n));
}

/** 把可用天數均勻排進一週（1=一 … 7=日）。 */
export function trainingWeekdays(daysPerWeek: number): number[] {
  const n = clampDaysPerWeek(daysPerWeek);
  const table: Record<number, number[]> = {
    2: [2, 6],
    3: [2, 4, 6],
    4: [1, 3, 5, 6],
    5: [1, 2, 4, 5, 6],
    6: [1, 2, 3, 4, 5, 6],
  };
  return table[n] ?? table[3]!;
}

function estimateTss(workoutId: WorkoutId, ftpWatts: number, phase: PlanPhase): number {
  const plan = getWorkout(workoutId);
  const hours = workoutDurationSec(plan) / 3600;
  const work = plan.segments.filter((s) => s.kind === 'work');
  const mid =
    work.length > 0 ? work.reduce((a, s) => a + (s.lowRatio + s.highRatio) / 2, 0) / work.length : 0.65;
  const phaseScale = phase === 'recovery' ? 0.72 : phase === 'peak' ? 1.08 : 1;
  const ftpScale = Math.min(1.15, Math.max(0.85, ftpWatts / 200));
  return Math.round(hours * mid * mid * 100 * phaseScale * ftpScale);
}

export function generateFourWeekPlan(ftpWatts: number, daysPerWeek: number, createdAt = Date.now()): TrainingPlan {
  const ftp = clampPlanFtp(ftpWatts);
  const daysN = clampDaysPerWeek(daysPerWeek);
  const weekdays = trainingWeekdays(daysN);
  const days: PlanDay[] = [];
  for (let week = 1; week <= 4; week++) {
    const phase = WEEK_PHASE[week - 1]!;
    const pool = PHASE_WORKOUTS[phase];
    for (let weekday = 1; weekday <= 7; weekday++) {
      const trainIndex = weekdays.indexOf(weekday);
      const rest = trainIndex < 0;
      const workoutId = rest ? null : pool[trainIndex % pool.length]!;
      const workout = workoutId ? getWorkout(workoutId) : null;
      const durationMin = workout ? Math.round(workoutDurationSec(workout) / 60) : 0;
      days.push({
        id: `w${week}d${weekday}`,
        week: week as 1 | 2 | 3 | 4,
        weekday,
        phase,
        rest,
        workoutId,
        title: rest ? `${PHASE_LABEL[phase]} · 休息` : `${PHASE_LABEL[phase]} · ${workout!.name}`,
        targetTss: workoutId ? estimateTss(workoutId, ftp, phase) : 0,
        durationMin,
        notes: rest
          ? '完全休息或輕鬆散步，讓前一週刺激被吸收。'
          : `${workout!.summary} 目標依 FTP ${ftp} W 估算 TSS。`,
      });
    }
  }
  return { createdAt, ftpWatts: ftp, daysPerWeek: daysN, days };
}

export function planCompletion(progress: PlanProgress): { done: number; total: number; ratio: number } {
  const total = progress.plan.days.filter((d) => !d.rest).length;
  const done = progress.completedIds.filter((id) => progress.plan.days.some((d) => d.id === id && !d.rest)).length;
  return { done, total, ratio: total > 0 ? done / total : 0 };
}

export function markPlanDayComplete(progress: PlanProgress, dayId: string): PlanProgress {
  const day = progress.plan.days.find((d) => d.id === dayId);
  if (!day || day.rest) return progress;
  if (progress.completedIds.includes(dayId)) return progress;
  return { ...progress, completedIds: [...progress.completedIds, dayId] };
}

export function nextOpenPlanDay(progress: PlanProgress): PlanDay | null {
  return progress.plan.days.find((d) => !d.rest && !progress.completedIds.includes(d.id)) ?? null;
}

export function sanitizePlanProgress(input: unknown): PlanProgress | null {
  if (!input || typeof input !== 'object') return null;
  const v = input as Partial<PlanProgress>;
  if (!v.plan || typeof v.plan !== 'object') return null;
  const planIn = v.plan as Partial<TrainingPlan>;
  const ftp = clampPlanFtp(planIn.ftpWatts ?? 200);
  const daysPerWeek = clampDaysPerWeek(planIn.daysPerWeek ?? 3);
  const rebuilt = generateFourWeekPlan(ftp, daysPerWeek, Number(planIn.createdAt) || Date.now());
  const completed = Array.isArray(v.completedIds)
    ? v.completedIds.filter((id): id is string => typeof id === 'string' && rebuilt.days.some((d) => d.id === id && !d.rest))
    : [];
  return { plan: rebuilt, completedIds: [...new Set(completed)] };
}

export function formatPlanMarkdown(progress: PlanProgress): string {
  const { done, total, ratio } = planCompletion(progress);
  const lines = [
    `# 四周訓練計畫`,
    ``,
    `- FTP：${progress.plan.ftpWatts} W`,
    `- 每週可用天數：${progress.plan.daysPerWeek}`,
    `- 進度：${done} / ${total}（${Math.round(ratio * 100)}%）`,
    ``,
  ];
  for (let week = 1; week <= 4; week++) {
    const phase = WEEK_PHASE[week - 1]!;
    lines.push(`## 第 ${week} 週 · ${PHASE_LABEL[phase]}`);
    lines.push(``);
    for (const day of progress.plan.days.filter((d) => d.week === week)) {
      const mark = day.rest ? '休' : progress.completedIds.includes(day.id) ? '✓' : '○';
      lines.push(`- ${mark} 週${'一二三四五六日'[day.weekday - 1]} ${day.title}　${day.durationMin} 分　TSS ${day.targetTss}`);
    }
    lines.push(``);
  }
  return lines.join('\n');
}
