import type { RideEvent } from '../events/PassDetector';
import type { ShakeLevel } from '../storage/SaveStore';

export interface ShakeSpec {
  durationMs: number;
  intensity: number;
}

export interface MilestoneHit {
  km: number;
  label: string;
}

const MILESTONES_KM = [1, 2.5, 5, 10, 20];

export function shakeSpec(level: ShakeLevel, eventType: RideEvent['type'] | 'milestone' | 'combo'): ShakeSpec | null {
  if (level === 'off') return null;
  const scale = level === 'low' ? 0.45 : level === 'high' ? 1.45 : 1;
  const base: Record<string, ShakeSpec> = {
    overtake: { durationMs: 90, intensity: 0.004 },
    overtaken: { durationMs: 70, intensity: 0.003 },
    dropped: { durationMs: 0, intensity: 0 },
    escort: { durationMs: 50, intensity: 0.002 },
    draft: { durationMs: 60, intensity: 0.0022 },
    catchup: { durationMs: 70, intensity: 0.0028 },
    milestone: { durationMs: 80, intensity: 0.003 },
    combo: { durationMs: 100, intensity: 0.0045 },
  };
  const spec = base[eventType] ?? { durationMs: 60, intensity: 0.002 };
  if (spec.durationMs <= 0 || spec.intensity <= 0) return null;
  return { durationMs: spec.durationMs, intensity: spec.intensity * scale };
}

export function speedLineIntensity(displayKmh: number, sprinting: boolean): number {
  const base = Math.max(0, Math.min(1, (displayKmh - 18) / 22));
  return sprinting ? Math.min(1, base + 0.35) : base;
}

export class ComboTracker {
  count = 0;
  lastAtMs = Number.NEGATIVE_INFINITY;
  readonly windowMs = 8000;

  reset(): void {
    this.count = 0;
    this.lastAtMs = Number.NEGATIVE_INFINITY;
  }

  note(event: RideEvent, nowMs: number): number {
    if (event.kind === 'baishatun') {
      return this.count;
    }
    if (event.type === 'overtake') {
      if (nowMs - this.lastAtMs <= this.windowMs) this.count += 1;
      else this.count = 1;
      this.lastAtMs = nowMs;
      return this.count;
    }
    if (event.type === 'overtaken' || event.type === 'dropped') {
      this.count = 0;
    }
    return this.count;
  }
}

export class MilestoneTracker {
  private fired = new Set<number>();

  reset(): void {
    this.fired.clear();
  }

  check(distanceKm: number): MilestoneHit | null {
    for (const km of MILESTONES_KM) {
      if (distanceKm >= km && !this.fired.has(km)) {
        this.fired.add(km);
        return { km, label: `${km} km 里程碑` };
      }
    }
    return null;
  }
}
