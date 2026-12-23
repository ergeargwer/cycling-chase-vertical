import type { FontScale, UserPrefs } from '../storage/SaveStore';

export const FONT_SCALE_PX: Record<FontScale, number> = {
  small: 13,
  medium: 15,
  large: 18,
};

export function fontScaleFactor(scale: FontScale): number {
  if (scale === 'small') return 0.9;
  if (scale === 'large') return 1.22;
  return 1;
}

export function hudFontSizePx(scale: FontScale): number {
  return FONT_SCALE_PX[scale];
}

export function applyA11yToDocument(prefs: UserPrefs, root?: HTMLElement | Document): void {
  const target = root ?? (typeof document !== 'undefined' ? document : null);
  if (!target) return;
  const el =
    typeof Document !== 'undefined' && target instanceof Document ? target.documentElement : (target as HTMLElement);
  el.dataset.fontScale = prefs.fontScale;
  el.dataset.colorVision = prefs.colorVision;
  el.dataset.reduceMotion = prefs.reduceMotion ? 'true' : 'false';
  el.style.setProperty('--font-scale', String(fontScaleFactor(prefs.fontScale)));
  el.style.setProperty('--hud-font', `${hudFontSizePx(prefs.fontScale)}px`);
}

export function prefersReducedMotion(prefs: UserPrefs, mediaMatches = false): boolean {
  return prefs.reduceMotion || mediaMatches;
}
