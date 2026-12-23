/**
 * 衝刺偵測：短窗內功率急升，且當下 ≥ 120% FTP。
 * 觸發後維持一小段 hold，避免 HUD 閃爍。
 */

export interface SprintSnapshot {
  sprinting: boolean;
  riseWatts: number;
  peakWatts: number;
}

export class SprintDetector {
  sprinting = false;
  riseWatts = 0;
  peakWatts = 0;
  private holdSec = 0;
  private timeSec = 0;
  private window: Array<{ t: number; watts: number }> = [];

  constructor(
    readonly windowSec = 0.7,
    readonly holdDurationSec = 1.15,
    readonly minRatio = 1.2,
    readonly minRiseWatts = 35,
  ) {}

  reset(): void {
    this.sprinting = false;
    this.riseWatts = 0;
    this.peakWatts = 0;
    this.holdSec = 0;
    this.timeSec = 0;
    this.window = [];
  }

  update(dt: number, watts: number, ftpWatts: number): SprintSnapshot {
    const step = Math.max(0, dt);
    const w = Number.isFinite(watts) ? Math.max(0, watts) : 0;
    const ftp = ftpWatts > 0 ? ftpWatts : 200;
    this.timeSec += step;
    this.window.push({ t: this.timeSec, watts: w });
    while (this.window.length > 0 && this.timeSec - (this.window[0]?.t ?? this.timeSec) > this.windowSec) {
      this.window.shift();
    }

    const oldest = this.window[0]?.watts ?? w;
    this.riseWatts = w - oldest;
    this.peakWatts = Math.max(this.peakWatts, w);

    const riseNeed = Math.max(this.minRiseWatts, ftp * 0.16);
    const triggered = w >= ftp * this.minRatio && this.riseWatts >= riseNeed;
    if (triggered) this.holdSec = this.holdDurationSec;
    else this.holdSec = Math.max(0, this.holdSec - step);

    this.sprinting = this.holdSec > 0;
    return { sprinting: this.sprinting, riseWatts: this.riseWatts, peakWatts: this.peakWatts };
  }
}
