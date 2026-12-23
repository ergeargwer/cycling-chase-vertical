import type { SessionStats } from '../progress/SessionProgress';

export type RidePhase = 'riding' | 'paused' | 'summary';

export interface SessionSummary extends SessionStats {
  peakWatts: number;
  ftpWatts: number;
  npWatts: number;
  intensityFactor: number;
  tss: number;
  caloriesKcal: number;
  kilojoules: number;
  weightKg: number;
  workoutName: string;
  compliance: number;
  workCompliance: number;
  zoneTimes: Record<string, number>;
}

/**
 * 單節狀態機：騎乘、暫停、摘要。
 * 暫停與摘要時世界積分凍結；功率讀取仍可繼續，方便恢復後立刻跟上。
 */
export class RideSession {
  phase: RidePhase = 'riding';
  peakWatts = 0;
  lastSummary: SessionSummary | null = null;

  get frozen(): boolean {
    return this.phase !== 'riding';
  }

  get paused(): boolean {
    return this.phase === 'paused';
  }

  get showingSummary(): boolean {
    return this.phase === 'summary';
  }

  noteWatts(watts: number): void {
    if (this.phase !== 'riding') return;
    if (Number.isFinite(watts)) this.peakWatts = Math.max(this.peakWatts, watts);
  }

  pause(): boolean {
    if (this.phase !== 'riding') return false;
    this.phase = 'paused';
    return true;
  }

  resume(): boolean {
    if (this.phase !== 'paused') return false;
    this.phase = 'riding';
    return true;
  }

  togglePause(): RidePhase {
    if (this.phase === 'riding') this.pause();
    else if (this.phase === 'paused') this.resume();
    return this.phase;
  }

  end(
    stats: SessionStats,
    ftpWatts: number,
    extra?: Partial<Omit<SessionSummary, keyof SessionStats | 'peakWatts' | 'ftpWatts'>>,
  ): SessionSummary | null {
    if (this.phase === 'summary') return this.lastSummary;
    this.phase = 'summary';
    this.lastSummary = {
      ...stats,
      peakWatts: this.peakWatts,
      ftpWatts,
      npWatts: extra?.npWatts ?? stats.avgWatts,
      intensityFactor: extra?.intensityFactor ?? 0,
      tss: extra?.tss ?? 0,
      caloriesKcal: extra?.caloriesKcal ?? 0,
      kilojoules: extra?.kilojoules ?? 0,
      weightKg: extra?.weightKg ?? 70,
      workoutName: extra?.workoutName ?? '自由騎',
      compliance: extra?.compliance ?? 0,
      workCompliance: extra?.workCompliance ?? 0,
      zoneTimes: extra?.zoneTimes ?? {},
    };
    return this.lastSummary;
  }

  restart(): void {
    this.phase = 'riding';
    this.peakWatts = 0;
    this.lastSummary = null;
  }
}

export function formatDuration(elapsedSec: number): string {
  const total = Math.max(0, Math.floor(elapsedSec));
  const mm = Math.floor(total / 60)
    .toString()
    .padStart(2, '0');
  const ss = (total % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
}
