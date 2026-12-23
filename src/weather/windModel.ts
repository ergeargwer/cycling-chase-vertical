/**
 * 天氣／風阻：逆風降低騎士有效 %FTP 與顯示時速，人群受風較少。
 * 無風（headwindMs = 0）時係數為 1，既有平路同速測試不變。
 */

export type WeatherId = 'calm' | 'tailwind' | 'headwind' | 'gusty-head';

export interface WeatherPreset {
  id: WeatherId;
  name: string;
  /** 正值逆風、負值順風，單位 m/s */
  headwindMs: number;
  summary: string;
}

export const WEATHER_PRESETS: readonly WeatherPreset[] = [
  { id: 'calm', name: '無風', headwindMs: 0, summary: '風阻不修正相對速度。' },
  { id: 'tailwind', name: '順風', headwindMs: -4, summary: '順風提高有效速度，較容易追上前方。' },
  { id: 'headwind', name: '逆風', headwindMs: 5, summary: '逆風降低有效速度，同 %FTP 較容易被拉開。' },
  { id: 'gusty-head', name: '陣風逆風', headwindMs: 8, summary: '強逆風，顯示時速與相對位移都明顯吃虧。' },
] as const;

export const DEFAULT_WEATHER_ID: WeatherId = 'calm';

export const RIDER_WIND_K = 0.028;
export const CROWD_WIND_K = 0.012;

export function isWeatherId(value: unknown): value is WeatherId {
  return value === 'calm' || value === 'tailwind' || value === 'headwind' || value === 'gusty-head';
}

export function getWeather(id: WeatherId | string | undefined): WeatherPreset {
  return WEATHER_PRESETS.find((w) => w.id === id) ?? WEATHER_PRESETS[0]!;
}

export function clampHeadwindMs(headwindMs: number): number {
  if (!Number.isFinite(headwindMs)) return 0;
  return Math.min(14, Math.max(-10, headwindMs));
}

/** 騎士：逆風 factor < 1，順風 factor > 1。 */
export function riderWindFactor(headwindMs: number): number {
  const w = clampHeadwindMs(headwindMs);
  return 1 / (1 + RIDER_WIND_K * w);
}

/** 人群同樣受風，但係數較小。 */
export function crowdWindFactor(headwindMs: number): number {
  const w = clampHeadwindMs(headwindMs);
  return 1 / (1 + CROWD_WIND_K * w);
}

export function windAdjustedPlayerRatio(playerRatio: number, headwindMs: number): number {
  const r = Number.isFinite(playerRatio) ? Math.max(0, playerRatio) : 0;
  return r * riderWindFactor(headwindMs);
}

export function windAdjustedAnchor(anchorRatio: number, headwindMs: number): number {
  const a = Number.isFinite(anchorRatio) ? Math.max(0, anchorRatio) : 0;
  return a * crowdWindFactor(headwindMs);
}

export function windAdjustedDisplayKmh(displayKmh: number, headwindMs: number): number {
  const v = Number.isFinite(displayKmh) ? Math.max(0, displayKmh) : 0;
  return v * riderWindFactor(headwindMs);
}

export function weatherHudLabel(id: WeatherId): string {
  const w = getWeather(id);
  if (w.headwindMs === 0) return w.name;
  const sign = w.headwindMs > 0 ? '逆' : '順';
  return `${w.name} ${sign}風 ${Math.abs(w.headwindMs).toFixed(0)} m/s`;
}

export function windEventSuffix(headwindMs: number): string {
  const w = clampHeadwindMs(headwindMs);
  if (w >= 3) return ' · 逆風中';
  if (w <= -2) return ' · 順風助推';
  return '';
}
