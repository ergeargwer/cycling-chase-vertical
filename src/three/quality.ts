export type ThreeQualityPreset = 'high' | 'medium' | 'low';

export interface ThreeQualitySpec {
  id: ThreeQualityPreset;
  label: string;
  pixelRatioCap: number;
  antialias: boolean;
  showDetailProps: boolean;
  speedLineScale: number;
}

export const THREE_QUALITY_PRESETS: Record<ThreeQualityPreset, ThreeQualitySpec> = {
  high: {
    id: 'high',
    label: '高',
    pixelRatioCap: 1.5,
    antialias: true,
    showDetailProps: true,
    speedLineScale: 1,
  },
  medium: {
    id: 'medium',
    label: '中',
    pixelRatioCap: 1.25,
    antialias: true,
    showDetailProps: true,
    speedLineScale: 0.6,
  },
  low: {
    id: 'low',
    label: '低',
    pixelRatioCap: 1,
    antialias: false,
    showDetailProps: false,
    speedLineScale: 0,
  },
};

export const DEFAULT_THREE_QUALITY: ThreeQualityPreset = 'high';

export function isThreeQualityPreset(value: unknown): value is ThreeQualityPreset {
  return value === 'high' || value === 'medium' || value === 'low';
}

export function sanitizeThreeQuality(value: unknown): ThreeQualityPreset {
  return isThreeQualityPreset(value) ? value : DEFAULT_THREE_QUALITY;
}

export function threeQualitySpec(value: unknown): ThreeQualitySpec {
  return THREE_QUALITY_PRESETS[sanitizeThreeQuality(value)];
}

export function scaledSpeedLineCount(count: number, preset: unknown): number {
  const scale = threeQualitySpec(preset).speedLineScale;
  if (!(count > 0) || !(scale > 0)) return 0;
  return Math.max(0, Math.round(count * scale));
}
