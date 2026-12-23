import { POWER_ZONES, type PowerZone, type PowerZoneId } from '../power/powerZones';

export type ColorVision = 'default' | 'colorblind';

/**
 * 色盲友善區間色：Okabe–Ito 為底，避免僅靠紅綠區分。
 * 預設色維持既有 HUD 風格。
 */
export const COLORBLIND_ZONE_COLORS: Record<PowerZoneId, string> = {
  Z1: '#0072B2',
  Z2: '#009E73',
  Z3: '#F0E442',
  Z4: '#E69F00',
  Z5: '#D55E00',
  Z6: '#CC79A7',
  Z7: '#56B4E9',
};

export function zoneColor(zoneId: PowerZoneId, vision: ColorVision = 'default'): string {
  if (vision === 'colorblind') return COLORBLIND_ZONE_COLORS[zoneId];
  return POWER_ZONES.find((z) => z.id === zoneId)?.color ?? '#f4efe4';
}

export function zonesForVision(vision: ColorVision): PowerZone[] {
  return POWER_ZONES.map((z) => ({ ...z, color: zoneColor(z.id, vision) }));
}

export function hexToNumber(hex: string): number {
  const clean = hex.replace('#', '');
  return Number.parseInt(clean, 16);
}
