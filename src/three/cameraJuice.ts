import type { JuiceQuality } from '../perf/FrameRateMonitor';
import type { ShakeLevel } from '../storage/SaveStore';

export const BASE_CHASE_FOV = 62;
export const MAX_CHASE_FOV = 76;

export function fovForSpeed(kmh: number, sprinting: boolean): number {
  const v = Number.isFinite(kmh) ? Math.max(0, kmh) : 0;
  const t = Math.max(0, Math.min(1, (v - 16) / 24));
  const extra = sprinting ? 4.5 : 0;
  return Math.min(MAX_CHASE_FOV, BASE_CHASE_FOV + t * 9 + extra);
}

export function overtakeShakeSpec(
  level: ShakeLevel,
  reduceMotion: boolean,
  juiceEnabled: boolean,
  quality: JuiceQuality,
): { durationMs: number; amplitude: number } | null {
  if (!juiceEnabled || reduceMotion || level === 'off' || quality === 'minimal') return null;
  const scale = level === 'low' ? 0.45 : level === 'high' ? 1.45 : 1;
  const qualityScale = quality === 'reduced' ? 0.55 : 1;
  return { durationMs: 110, amplitude: 0.055 * scale * qualityScale };
}

export function shakeOffset(
  elapsedMs: number,
  durationMs: number,
  amplitude: number,
): { x: number; y: number } {
  if (!(durationMs > 0) || !(amplitude > 0) || elapsedMs < 0 || elapsedMs >= durationMs) {
    return { x: 0, y: 0 };
  }
  const falloff = 1 - elapsedMs / durationMs;
  const wave = Math.sin(elapsedMs * 0.085);
  const wave2 = Math.cos(elapsedMs * 0.11);
  return { x: wave * amplitude * falloff, y: wave2 * amplitude * 0.65 * falloff };
}

export function speedLineCount3d(
  quality: JuiceQuality,
  reduceMotion: boolean,
  juiceEnabled: boolean,
  sprinting: boolean,
  kmh: number,
): number {
  if (!juiceEnabled || reduceMotion || quality === 'minimal') return 0;
  const v = Number.isFinite(kmh) ? kmh : 0;
  if (!sprinting && v < 26) return 0;
  if (quality === 'reduced') return sprinting ? 8 : 4;
  return sprinting ? 18 : 8;
}
