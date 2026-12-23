import type { MetricsSnapshot } from '../metrics/TrainingMetrics';
import type { IntervalSnapshot } from '../training/IntervalEngine';
import type { SessionSummary } from './RideSession';

export interface RideSummarySource {
  metricsSnapshot: () => MetricsSnapshot;
  intervals: { snapshot: (ftpRatio?: number, ftpWatts?: number) => IntervalSnapshot };
  weightKg: number;
}

/** 2D／3D 共用：把本節 metrics 與課表收成結算 extra，確保 NP／TSS／區間一致。 */
export function sessionEndExtras(
  ride: RideSummarySource | null | undefined,
  ftpWatts: number,
  fallbackAvgWatts: number,
): Partial<Omit<SessionSummary, 'peakWatts' | 'ftpWatts'>> {
  const metrics = ride?.metricsSnapshot();
  const interval = ride?.intervals.snapshot(0, ftpWatts);
  return {
    npWatts: metrics?.npWatts ?? fallbackAvgWatts,
    intensityFactor: metrics?.intensityFactor ?? 0,
    tss: metrics?.tss ?? 0,
    caloriesKcal: metrics?.caloriesKcal ?? 0,
    kilojoules: metrics?.kilojoules ?? 0,
    weightKg: ride?.weightKg ?? 70,
    workoutName: interval?.active ? interval.planName : '自由騎',
    compliance: interval?.active ? interval.compliance : 0,
    workCompliance: interval?.active ? interval.workCompliance : 0,
    zoneTimes: metrics?.zoneTimes ?? {},
  };
}
