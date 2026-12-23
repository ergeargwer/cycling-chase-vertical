export type JuiceQuality = 'full' | 'reduced' | 'minimal';

export interface FrameRateSnapshot {
  fps: number;
  avgFps: number;
  quality: JuiceQuality;
  degraded: boolean;
  sampleCount: number;
}

/**
 * 以指數移動平均追蹤幀率。
 * 連續低於門檻則自動降 juice 等級；回升後可恢復。
 */
export class FrameRateMonitor {
  fps = 60;
  avgFps = 60;
  quality: JuiceQuality = 'full';
  autoDegrade = true;
  private sampleCount = 0;
  private lowSec = 0;
  private highSec = 0;
  readonly lowFps = 42;
  readonly recoverFps = 54;
  readonly holdSec = 1.6;

  setAutoDegrade(enabled: boolean): void {
    this.autoDegrade = enabled;
    if (!enabled) this.quality = 'full';
  }

  reset(): void {
    this.fps = 60;
    this.avgFps = 60;
    this.quality = 'full';
    this.sampleCount = 0;
    this.lowSec = 0;
    this.highSec = 0;
  }

  noteFrame(dtSec: number): FrameRateSnapshot {
    const dt = Number.isFinite(dtSec) ? Math.max(1 / 240, Math.min(0.25, dtSec)) : 1 / 60;
    this.fps = 1 / dt;
    this.avgFps = this.sampleCount === 0 ? this.fps : this.avgFps * 0.9 + this.fps * 0.1;
    this.sampleCount += 1;
    if (this.autoDegrade) this.evaluate(dt);
    return this.snapshot();
  }

  snapshot(): FrameRateSnapshot {
    return {
      fps: this.fps,
      avgFps: this.avgFps,
      quality: this.quality,
      degraded: this.quality !== 'full',
      sampleCount: this.sampleCount,
    };
  }

  private evaluate(dt: number): void {
    if (this.avgFps < this.lowFps) {
      this.lowSec += dt;
      this.highSec = 0;
      if (this.lowSec >= this.holdSec) {
        this.quality = this.quality === 'full' ? 'reduced' : 'minimal';
        this.lowSec = 0;
      }
    } else if (this.avgFps > this.recoverFps) {
      this.highSec += dt;
      this.lowSec = 0;
      if (this.highSec >= this.holdSec * 1.5) {
        this.quality = this.quality === 'minimal' ? 'reduced' : 'full';
        this.highSec = 0;
      }
    } else {
      this.lowSec = Math.max(0, this.lowSec - dt * 0.5);
      this.highSec = Math.max(0, this.highSec - dt * 0.5);
    }
  }
}

export function speedLineBudget(quality: JuiceQuality, reduceMotion: boolean): number {
  if (reduceMotion) return 0;
  if (quality === 'minimal') return 0;
  if (quality === 'reduced') return 6;
  return 16;
}

export function flashAllowed(quality: JuiceQuality, reduceMotion: boolean, juiceEnabled: boolean): boolean {
  if (!juiceEnabled || reduceMotion) return false;
  return quality !== 'minimal';
}

export function shakeAllowed(quality: JuiceQuality, reduceMotion: boolean): boolean {
  if (reduceMotion) return false;
  return quality !== 'minimal';
}
