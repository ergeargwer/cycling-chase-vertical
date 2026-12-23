export type HapticKind = 'light' | 'medium' | 'heavy';

const PATTERNS: Record<HapticKind, number | number[]> = {
  light: 18,
  medium: 32,
  heavy: [24, 40, 24],
};

export function hapticPattern(kind: HapticKind): number | number[] {
  return PATTERNS[kind];
}

export function pulseHaptic(
  kind: HapticKind,
  enabled: boolean,
  vibrate: ((pattern: number | number[]) => boolean) | undefined = typeof navigator !== 'undefined'
    ? navigator.vibrate?.bind(navigator)
    : undefined,
): boolean {
  if (!enabled) return false;
  if (!vibrate) return false;
  try {
    return vibrate(hapticPattern(kind));
  } catch {
    return false;
  }
}
