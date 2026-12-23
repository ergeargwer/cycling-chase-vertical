import { classifyPowerZone, emptyZoneTimes, type PowerZoneId } from '../power/powerZones';

export interface MetricsSnapshot {
  elapsedSec: number;
  avgWatts: number;
  maxWatts: number;
  npWatts: number;
  intensityFactor: number;
  tss: number;
  kilojoules: number;
  caloriesKcal: number;
  zoneTimes: Record<PowerZoneId, number>;
}

/**
 * 訓練數據：
 * NP = 30 秒滾動平均的四次方平均再開四次方根。
 * IF = NP / FTP
 * TSS = (秒 × NP × IF) / (FTP × 3600) × 100
 * 卡路里 ≈ 機械功 kJ（單車功率計慣用近似），另加體重相關的輕量基礎代謝。
 */
export class TrainingMetrics {
  elapsedSec = 0;
  wattSeconds = 0;
  maxWatts = 0;
  zoneTimes: Record<PowerZoneId, number> = emptyZoneTimes();
  private bucketWattSeconds = 0;
  private bucketDt = 0;
  private secondAvgs: number[] = [];
  private rollingFourth: number[] = [];

  reset(): void {
    this.elapsedSec = 0;
    this.wattSeconds = 0;
    this.maxWatts = 0;
    this.zoneTimes = emptyZoneTimes();
    this.bucketWattSeconds = 0;
    this.bucketDt = 0;
    this.secondAvgs = [];
    this.rollingFourth = [];
  }

  update(dt: number, watts: number, ftpWatts: number): void {
    const step = Math.max(0, dt);
    const w = Number.isFinite(watts) ? Math.max(0, watts) : 0;
    this.elapsedSec += step;
    this.wattSeconds += w * step;
    this.maxWatts = Math.max(this.maxWatts, w);
    const ratio = ftpWatts > 0 ? w / ftpWatts : 0;
    this.zoneTimes[classifyPowerZone(ratio).id] += step;

    this.bucketWattSeconds += w * step;
    this.bucketDt += step;
    while (this.bucketDt >= 1) {
      const secAvg = this.bucketDt > 0 ? this.bucketWattSeconds / this.bucketDt : w;
      this.pushSecond(secAvg);
      this.bucketWattSeconds = 0;
      this.bucketDt = 0;
    }
  }

  snapshot(ftpWatts: number, weightKg = 70): MetricsSnapshot {
    const avgWatts = this.elapsedSec > 0 ? this.wattSeconds / this.elapsedSec : 0;
    const npWatts = this.normalizedPower(avgWatts);
    const ftp = ftpWatts > 0 ? ftpWatts : 200;
    const intensityFactor = ftp > 0 ? npWatts / ftp : 0;
    const tss = ftp > 0 ? ((this.elapsedSec * npWatts * intensityFactor) / (ftp * 3600)) * 100 : 0;
    const kilojoules = this.wattSeconds / 1000;
    const hours = this.elapsedSec / 3600;
    const caloriesKcal = kilojoules + Math.max(0, weightKg) * hours;
    return {
      elapsedSec: this.elapsedSec,
      avgWatts,
      maxWatts: this.maxWatts,
      npWatts,
      intensityFactor,
      tss,
      kilojoules,
      caloriesKcal,
      zoneTimes: { ...this.zoneTimes },
    };
  }

  normalizedPower(fallbackAvg = 0): number {
    if (this.rollingFourth.length === 0) return fallbackAvg;
    const meanFourth = this.rollingFourth.reduce((a, b) => a + b, 0) / this.rollingFourth.length;
    return meanFourth ** 0.25;
  }

  private pushSecond(secAvg: number): void {
    this.secondAvgs.push(secAvg);
    const window = this.secondAvgs.slice(-30);
    const roll = window.reduce((a, b) => a + b, 0) / window.length;
    this.rollingFourth.push(roll ** 4);
  }
}

/** 純函式：給定 1 Hz 功率序列計算 NP，供單元測試對照。 */
export function normalizedPowerFromSeries(watts1Hz: number[]): number {
  if (watts1Hz.length === 0) return 0;
  const fourth: number[] = [];
  for (let i = 0; i < watts1Hz.length; i++) {
    const start = Math.max(0, i - 29);
    const window = watts1Hz.slice(start, i + 1);
    const roll = window.reduce((a, b) => a + b, 0) / window.length;
    fourth.push(roll ** 4);
  }
  const mean = fourth.reduce((a, b) => a + b, 0) / fourth.length;
  return mean ** 0.25;
}

export function intensityFactor(npWatts: number, ftpWatts: number): number {
  if (ftpWatts <= 0) return 0;
  return npWatts / ftpWatts;
}

export function trainingStressScore(elapsedSec: number, npWatts: number, ftpWatts: number): number {
  const iff = intensityFactor(npWatts, ftpWatts);
  if (ftpWatts <= 0) return 0;
  return ((elapsedSec * npWatts * iff) / (ftpWatts * 3600)) * 100;
}
