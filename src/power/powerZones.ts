/**
 * Coggan 功率區間：以 %FTP 判定 Z1–Z7。
 * 邊界採「含下限、不含下一區下限」；55% 起算 Z2。
 */

export type PowerZoneId = 'Z1' | 'Z2' | 'Z3' | 'Z4' | 'Z5' | 'Z6' | 'Z7';

export interface PowerZone {
  id: PowerZoneId;
  name: string;
  /** 含 */
  minRatio: number;
  /** 不含；Z7 為 Infinity */
  maxRatio: number;
  color: string;
}

export const POWER_ZONES: readonly PowerZone[] = [
  { id: 'Z1', name: '恢復', minRatio: 0, maxRatio: 0.55, color: '#94a3b8' },
  { id: 'Z2', name: '耐力', minRatio: 0.55, maxRatio: 0.76, color: '#4ade80' },
  { id: 'Z3', name: '節奏', minRatio: 0.76, maxRatio: 0.91, color: '#facc15' },
  { id: 'Z4', name: '閾值', minRatio: 0.91, maxRatio: 1.06, color: '#fb923c' },
  { id: 'Z5', name: '最大攝氧', minRatio: 1.06, maxRatio: 1.21, color: '#f87171' },
  { id: 'Z6', name: '無氧', minRatio: 1.21, maxRatio: 1.51, color: '#e879f9' },
  { id: 'Z7', name: '神經肌肉', minRatio: 1.51, maxRatio: Number.POSITIVE_INFINITY, color: '#f472b6' },
] as const;

export function classifyPowerZone(ftpRatio: number): PowerZone {
  const r = Number.isFinite(ftpRatio) ? Math.max(0, ftpRatio) : 0;
  for (const zone of POWER_ZONES) {
    if (r >= zone.minRatio && r < zone.maxRatio) return zone;
  }
  return POWER_ZONES[POWER_ZONES.length - 1]!;
}

export function zoneLabel(ftpRatio: number): string {
  const zone = classifyPowerZone(ftpRatio);
  return `${zone.id} ${zone.name}`;
}

export function emptyZoneTimes(): Record<PowerZoneId, number> {
  return { Z1: 0, Z2: 0, Z3: 0, Z4: 0, Z5: 0, Z6: 0, Z7: 0 };
}
