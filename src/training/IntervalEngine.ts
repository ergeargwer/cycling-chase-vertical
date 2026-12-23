import {
  getWorkout,
  isRatioInBand,
  segmentMidRatio,
  workoutDurationSec,
  type WorkoutId,
  type WorkoutPlan,
  type WorkoutSegment,
} from './workouts';

export type TrainerMode = 'free' | 'erg';

export interface IntervalSnapshot {
  active: boolean;
  planId: WorkoutId | null;
  planName: string;
  mode: TrainerMode;
  segmentIndex: number;
  segmentName: string;
  segmentKind: WorkoutSegment['kind'] | 'idle';
  segmentRemainSec: number;
  elapsedSec: number;
  totalSec: number;
  progress: number;
  lowRatio: number;
  highRatio: number;
  targetRatio: number;
  targetWatts: number;
  inBand: boolean;
  compliance: number;
  workCompliance: number;
  completed: boolean;
}

export class IntervalEngine {
  plan: WorkoutPlan | null = null;
  mode: TrainerMode = 'free';
  elapsedSec = 0;
  inBandSec = 0;
  workSec = 0;
  workInBandSec = 0;
  completed = false;

  start(id: WorkoutId, mode: TrainerMode = this.mode): void {
    this.plan = getWorkout(id);
    this.mode = mode;
    this.elapsedSec = 0;
    this.inBandSec = 0;
    this.workSec = 0;
    this.workInBandSec = 0;
    this.completed = false;
  }

  stop(): void {
    this.plan = null;
    this.elapsedSec = 0;
    this.inBandSec = 0;
    this.workSec = 0;
    this.workInBandSec = 0;
    this.completed = false;
  }

  setMode(mode: TrainerMode): void {
    this.mode = mode;
  }

  update(dt: number, ftpRatio: number, ftpWatts: number): IntervalSnapshot {
    if (!this.plan || this.completed) return this.snapshot(ftpRatio, ftpWatts);
    const step = Math.max(0, dt);
    const total = workoutDurationSec(this.plan);
    const segment = this.currentSegment();
    const inBand = segment ? isRatioInBand(ftpRatio, segment) : false;
    if (segment) {
      this.inBandSec += inBand ? step : 0;
      if (segment.kind === 'work') {
        this.workSec += step;
        this.workInBandSec += inBand ? step : 0;
      }
    }
    this.elapsedSec += step;
    if (this.elapsedSec >= total) {
      this.elapsedSec = total;
      this.completed = true;
    }
    return this.snapshot(ftpRatio, ftpWatts);
  }

  snapshot(ftpRatio = 0, ftpWatts = 200): IntervalSnapshot {
    if (!this.plan) {
      return idleSnapshot(this.mode);
    }
    const total = workoutDurationSec(this.plan);
    const { segment, index, remain } = locateSegment(this.plan, this.elapsedSec);
    const inBand = segment ? isRatioInBand(ftpRatio, segment) : false;
    const targetRatio = segment ? segmentMidRatio(segment) : 0;
    return {
      active: true,
      planId: this.plan.id,
      planName: this.plan.name,
      mode: this.mode,
      segmentIndex: index,
      segmentName: segment?.name ?? '完成',
      segmentKind: segment?.kind ?? 'idle',
      segmentRemainSec: remain,
      elapsedSec: this.elapsedSec,
      totalSec: total,
      progress: total > 0 ? this.elapsedSec / total : 0,
      lowRatio: segment?.lowRatio ?? 0,
      highRatio: segment?.highRatio ?? 0,
      targetRatio,
      targetWatts: targetRatio * ftpWatts,
      inBand,
      compliance: this.elapsedSec > 0 ? this.inBandSec / this.elapsedSec : 0,
      workCompliance: this.workSec > 0 ? this.workInBandSec / this.workSec : 0,
      completed: this.completed,
    };
  }

  private currentSegment(): WorkoutSegment | null {
    if (!this.plan) return null;
    return locateSegment(this.plan, this.elapsedSec).segment;
  }
}

function idleSnapshot(mode: TrainerMode): IntervalSnapshot {
  return {
    active: false,
    planId: null,
    planName: '自由騎',
    mode,
    segmentIndex: -1,
    segmentName: '自由騎',
    segmentKind: 'idle',
    segmentRemainSec: 0,
    elapsedSec: 0,
    totalSec: 0,
    progress: 0,
    lowRatio: 0,
    highRatio: 0,
    targetRatio: 0,
    targetWatts: 0,
    inBand: true,
    compliance: 0,
    workCompliance: 0,
    completed: false,
  };
}

function locateSegment(
  plan: WorkoutPlan,
  elapsedSec: number,
): { segment: WorkoutSegment | null; index: number; remain: number } {
  let t = 0;
  for (let i = 0; i < plan.segments.length; i++) {
    const seg = plan.segments[i];
    if (!seg) continue;
    const end = t + seg.durationSec;
    if (elapsedSec < end || i === plan.segments.length - 1) {
      return { segment: seg, index: i, remain: Math.max(0, end - elapsedSec) };
    }
    t = end;
  }
  return { segment: null, index: plan.segments.length, remain: 0 };
}
