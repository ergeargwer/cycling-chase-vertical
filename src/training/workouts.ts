export type WorkoutId = 'sweet-spot' | 'vo2-30-30' | 'threshold-2x20' | 'endurance-z2' | 'tempo-3x8';

export type SegmentKind = 'warmup' | 'work' | 'rest' | 'cooldown';

export interface WorkoutSegment {
  name: string;
  kind: SegmentKind;
  durationSec: number;
  /** 目標帶下限 %FTP */
  lowRatio: number;
  /** 目標帶上限 %FTP */
  highRatio: number;
}

export interface WorkoutPlan {
  id: WorkoutId;
  name: string;
  summary: string;
  segments: WorkoutSegment[];
}

export const WORKOUT_PLANS: WorkoutPlan[] = [
  {
    id: 'sweet-spot',
    name: '甜蜜點 2×12',
    summary: '暖身後兩段 12 分鐘甜蜜點（88–93% FTP），中間恢復。',
    segments: [
      { name: '暖身', kind: 'warmup', durationSec: 180, lowRatio: 0.5, highRatio: 0.65 },
      { name: '甜蜜點 1', kind: 'work', durationSec: 720, lowRatio: 0.88, highRatio: 0.93 },
      { name: '恢復', kind: 'rest', durationSec: 180, lowRatio: 0.5, highRatio: 0.6 },
      { name: '甜蜜點 2', kind: 'work', durationSec: 720, lowRatio: 0.88, highRatio: 0.93 },
      { name: '緩和', kind: 'cooldown', durationSec: 120, lowRatio: 0.45, highRatio: 0.6 },
    ],
  },
  {
    id: 'vo2-30-30',
    name: 'VO2max 30/30',
    summary: '30 秒高強度（115–130%）搭配 30 秒輕踩，共 10 組。',
    segments: [
      { name: '暖身', kind: 'warmup', durationSec: 240, lowRatio: 0.55, highRatio: 0.7 },
      ...vo2Rounds(10),
      { name: '緩和', kind: 'cooldown', durationSec: 180, lowRatio: 0.45, highRatio: 0.6 },
    ],
  },
  {
    id: 'threshold-2x20',
    name: '門檻 2×20',
    summary: '兩段 20 分鐘閾值（95–100% FTP），中間 5 分鐘恢復。',
    segments: [
      { name: '暖身', kind: 'warmup', durationSec: 300, lowRatio: 0.5, highRatio: 0.68 },
      { name: '門檻 1', kind: 'work', durationSec: 1200, lowRatio: 0.95, highRatio: 1.0 },
      { name: '恢復', kind: 'rest', durationSec: 300, lowRatio: 0.5, highRatio: 0.6 },
      { name: '門檻 2', kind: 'work', durationSec: 1200, lowRatio: 0.95, highRatio: 1.0 },
      { name: '緩和', kind: 'cooldown', durationSec: 180, lowRatio: 0.45, highRatio: 0.6 },
    ],
  },
  {
    id: 'endurance-z2',
    name: '耐力 Z2',
    summary: '長時間耐力騎（65–75% FTP），適合堆基礎量。',
    segments: [
      { name: '暖身', kind: 'warmup', durationSec: 180, lowRatio: 0.5, highRatio: 0.65 },
      { name: 'Z2 耐力', kind: 'work', durationSec: 1800, lowRatio: 0.65, highRatio: 0.75 },
      { name: '緩和', kind: 'cooldown', durationSec: 180, lowRatio: 0.45, highRatio: 0.6 },
    ],
  },
  {
    id: 'tempo-3x8',
    name: '節奏 3×8',
    summary: '三段 8 分鐘節奏（80–88% FTP），組間 3 分鐘恢復。',
    segments: [
      { name: '暖身', kind: 'warmup', durationSec: 240, lowRatio: 0.5, highRatio: 0.68 },
      { name: '節奏 1', kind: 'work', durationSec: 480, lowRatio: 0.8, highRatio: 0.88 },
      { name: '恢復 1', kind: 'rest', durationSec: 180, lowRatio: 0.5, highRatio: 0.6 },
      { name: '節奏 2', kind: 'work', durationSec: 480, lowRatio: 0.8, highRatio: 0.88 },
      { name: '恢復 2', kind: 'rest', durationSec: 180, lowRatio: 0.5, highRatio: 0.6 },
      { name: '節奏 3', kind: 'work', durationSec: 480, lowRatio: 0.8, highRatio: 0.88 },
      { name: '緩和', kind: 'cooldown', durationSec: 180, lowRatio: 0.45, highRatio: 0.6 },
    ],
  },
];

function vo2Rounds(count: number): WorkoutSegment[] {
  const segs: WorkoutSegment[] = [];
  for (let i = 1; i <= count; i++) {
    segs.push({
      name: `VO2 ${i}`,
      kind: 'work',
      durationSec: 30,
      lowRatio: 1.15,
      highRatio: 1.3,
    });
    segs.push({
      name: `輕踩 ${i}`,
      kind: 'rest',
      durationSec: 30,
      lowRatio: 0.45,
      highRatio: 0.55,
    });
  }
  return segs;
}

export function getWorkout(id: WorkoutId): WorkoutPlan {
  const plan = WORKOUT_PLANS.find((p) => p.id === id);
  if (!plan) throw new Error(`未知課表 ${id}`);
  return plan;
}

export function workoutDurationSec(plan: WorkoutPlan): number {
  return plan.segments.reduce((sum, seg) => sum + seg.durationSec, 0);
}

export function segmentMidRatio(segment: WorkoutSegment): number {
  return (segment.lowRatio + segment.highRatio) / 2;
}

export function isRatioInBand(ratio: number, segment: WorkoutSegment, slack = 0.01): boolean {
  return ratio + slack >= segment.lowRatio && ratio - slack <= segment.highRatio;
}
