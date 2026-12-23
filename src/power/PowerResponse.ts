/**
 * 功率反應曲線：先經純延遲（BLE／生理反應），再做一階指數平滑。
 * 顯示與人群物理使用 smoothedWatts；raw 仍保留給峰值與 BLE 診斷。
 */

export interface PowerResponseSample {
  rawWatts: number;
  delayedWatts: number;
  smoothedWatts: number;
}

interface DelayPoint {
  t: number;
  watts: number;
}

export class PowerResponseModel {
  delayedWatts: number;
  smoothedWatts: number;
  private timeSec = 0;
  private buffer: DelayPoint[] = [];

  constructor(
    initialWatts: number,
    readonly delaySec = 0.08,
    readonly tauSec = 0.22,
  ) {
    this.delayedWatts = initialWatts;
    this.smoothedWatts = initialWatts;
    this.buffer.push({ t: 0, watts: initialWatts });
  }

  reset(watts: number): void {
    this.timeSec = 0;
    this.delayedWatts = watts;
    this.smoothedWatts = watts;
    this.buffer = [{ t: 0, watts }];
  }

  update(dt: number, rawWatts: number): PowerResponseSample {
    const raw = Number.isFinite(rawWatts) ? Math.max(0, rawWatts) : 0;
    const step = Number.isFinite(dt) ? Math.max(0, dt) : 0;
    this.timeSec += step;
    this.buffer.push({ t: this.timeSec, watts: raw });
    this.trimBuffer();
    this.delayedWatts = this.sampleDelayed(this.timeSec - this.delaySec);

    if (step > 0 && this.tauSec > 0) {
      const alpha = 1 - Math.exp(-step / this.tauSec);
      this.smoothedWatts += (this.delayedWatts - this.smoothedWatts) * alpha;
    } else if (step > 0) {
      this.smoothedWatts = this.delayedWatts;
    }

    return {
      rawWatts: raw,
      delayedWatts: this.delayedWatts,
      smoothedWatts: this.smoothedWatts,
    };
  }

  private trimBuffer(): void {
    const keepAfter = this.timeSec - this.delaySec - 0.5;
    while (this.buffer.length > 2 && (this.buffer[1]?.t ?? 0) < keepAfter) {
      this.buffer.shift();
    }
  }

  private sampleDelayed(targetT: number): number {
    if (this.buffer.length === 0) return this.delayedWatts;
    const first = this.buffer[0];
    if (!first) return this.delayedWatts;
    if (targetT <= first.t) return first.watts;
    for (let i = 1; i < this.buffer.length; i++) {
      const prev = this.buffer[i - 1];
      const next = this.buffer[i];
      if (!prev || !next) continue;
      if (targetT <= next.t) {
        const span = next.t - prev.t;
        if (span <= 1e-9) return next.watts;
        const u = (targetT - prev.t) / span;
        return prev.watts + (next.watts - prev.watts) * u;
      }
    }
    return this.buffer[this.buffer.length - 1]?.watts ?? this.delayedWatts;
  }
}
