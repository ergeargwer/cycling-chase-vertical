import {
  DEFAULT_LIFETIME,
  sanitizeLifetime,
  type LifetimeProgress,
} from '../achievements/achievements';
import type { ColorVision } from '../a11y/zonePalette';
import { sanitizeGhostRide, type GhostRide } from '../ghost/GhostRide';
import { DEFAULT_MAX_HR, DEFAULT_REST_HR } from '../heart/heartRate';
import { DEFAULT_ROUTE_ID, isRouteId, type RouteId } from '../routes/routes';
import { sanitizePlanProgress, type PlanProgress } from '../training/periodization';
import { DEFAULT_THREE_QUALITY, sanitizeThreeQuality, type ThreeQualityPreset } from '../three/quality';
import { DEFAULT_WEATHER_ID, isWeatherId, type WeatherId } from '../weather/windModel';

export type ShakeLevel = 'off' | 'low' | 'medium' | 'high';
export type FontScale = 'small' | 'medium' | 'large';
export type { ThreeQualityPreset };

export interface UserPrefs {
  muted: boolean;
  shake: ShakeLevel;
  juiceEnabled: boolean;
  defaultErg: boolean;
  hapticEnabled: boolean;
  colorVision: ColorVision;
  fontScale: FontScale;
  reduceMotion: boolean;
  autoDegrade: boolean;
  gradeErg: boolean;
  routeId: RouteId;
  weatherId: WeatherId;
  ghostRace: boolean;
  maxHr: number;
  restHr: number;
  threeQuality: ThreeQualityPreset;
}

export interface HistoryEntry {
  at: number;
  elapsedSec: number;
  distanceKm: number;
  avgWatts: number;
  maxWatts: number;
  npWatts: number;
  intensityFactor: number;
  tss: number;
  caloriesKcal: number;
  ftpWatts: number;
  workoutName: string;
  compliance: number;
  routeId?: RouteId;
  routeName?: string;
}

export type GhostBook = Partial<Record<RouteId, GhostRide>>;

export interface SaveData {
  ftpWatts: number;
  weightKg: number;
  prefs: UserPrefs;
  history: HistoryEntry[];
  progress: LifetimeProgress;
  ghosts: GhostBook;
  plan: PlanProgress | null;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export const SAVE_KEY = 'cycling-chase-vertical:v1';
export const HISTORY_LIMIT = 10;

export const DEFAULT_PREFS: UserPrefs = {
  muted: false,
  shake: 'medium',
  juiceEnabled: true,
  defaultErg: false,
  hapticEnabled: true,
  colorVision: 'default',
  fontScale: 'medium',
  reduceMotion: false,
  autoDegrade: true,
  gradeErg: true,
  routeId: DEFAULT_ROUTE_ID,
  weatherId: DEFAULT_WEATHER_ID,
  ghostRace: true,
  maxHr: DEFAULT_MAX_HR,
  restHr: DEFAULT_REST_HR,
  threeQuality: DEFAULT_THREE_QUALITY,
};

export const DEFAULT_SAVE: SaveData = {
  ftpWatts: 200,
  weightKg: 70,
  prefs: { ...DEFAULT_PREFS },
  history: [],
  progress: { ...DEFAULT_LIFETIME, achievements: {}, routesCompleted: [], workoutsCompleted: [] },
  ghosts: {},
  plan: null,
};

export function memoryStorage(seed?: Record<string, string>): StorageLike {
  const map = new Map<string, string>(Object.entries(seed ?? {}));
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
  };
}

export function browserStorage(): StorageLike {
  try {
    if (typeof localStorage !== 'undefined') return localStorage;
  } catch {
    /* 隱私模式可能丟錯 */
  }
  return memoryStorage();
}

export class SaveStore {
  constructor(private readonly storage: StorageLike = browserStorage()) {}

  load(): SaveData {
    const raw = this.storage.getItem(SAVE_KEY);
    if (!raw) return cloneSave(DEFAULT_SAVE);
    try {
      return sanitizeSave(JSON.parse(raw) as Partial<SaveData>);
    } catch {
      return cloneSave(DEFAULT_SAVE);
    }
  }

  save(data: SaveData): SaveData {
    const clean = sanitizeSave(data);
    this.storage.setItem(SAVE_KEY, JSON.stringify(clean));
    return clean;
  }

  update(patch: Partial<SaveData>): SaveData {
    const current = this.load();
    return this.save({
      ...current,
      ...patch,
      prefs: { ...current.prefs, ...(patch.prefs ?? {}) },
      history: patch.history ?? current.history,
      progress: patch.progress ? sanitizeLifetime({ ...current.progress, ...patch.progress }) : current.progress,
      ghosts: patch.ghosts ?? current.ghosts,
      plan: patch.plan === undefined ? current.plan : patch.plan,
    });
  }

  pushHistory(entry: HistoryEntry): SaveData {
    const current = this.load();
    const history = [entry, ...current.history].slice(0, HISTORY_LIMIT);
    return this.save({ ...current, history });
  }

  saveProgress(progress: LifetimeProgress): SaveData {
    const current = this.load();
    return this.save({ ...current, progress });
  }

  saveGhost(ride: GhostRide): SaveData {
    const current = this.load();
    return this.save({ ...current, ghosts: { ...current.ghosts, [ride.routeId]: ride } });
  }

  clearGhost(routeId: RouteId): SaveData {
    const current = this.load();
    const ghosts = { ...current.ghosts };
    delete ghosts[routeId];
    return this.save({ ...current, ghosts });
  }

  savePlan(plan: PlanProgress | null): SaveData {
    const current = this.load();
    return this.save({ ...current, plan });
  }
}

export function sanitizeSave(input: Partial<SaveData> | null | undefined): SaveData {
  const ftp = clampNumber(input?.ftpWatts, 80, 500, DEFAULT_SAVE.ftpWatts);
  const weight = clampNumber(input?.weightKg, 35, 180, DEFAULT_SAVE.weightKg);
  const prefsIn = (input?.prefs ?? {}) as Partial<UserPrefs>;
  const shake: ShakeLevel =
    prefsIn.shake === 'off' || prefsIn.shake === 'low' || prefsIn.shake === 'medium' || prefsIn.shake === 'high'
      ? prefsIn.shake
      : 'medium';
  const fontScale: FontScale =
    prefsIn.fontScale === 'small' || prefsIn.fontScale === 'large' || prefsIn.fontScale === 'medium'
      ? prefsIn.fontScale
      : 'medium';
  const colorVision: ColorVision = prefsIn.colorVision === 'colorblind' ? 'colorblind' : 'default';
  const routeId: RouteId = isRouteId(prefsIn.routeId) ? prefsIn.routeId : DEFAULT_ROUTE_ID;
  const weatherId: WeatherId = isWeatherId(prefsIn.weatherId) ? prefsIn.weatherId : DEFAULT_WEATHER_ID;
  const maxHr = clampNumber(prefsIn.maxHr, 120, 220, DEFAULT_MAX_HR);
  const restHr = clampNumber(prefsIn.restHr, 40, maxHr - 20, DEFAULT_REST_HR);
  const history = Array.isArray(input?.history)
    ? input!.history.filter(isHistoryEntry).slice(0, HISTORY_LIMIT)
    : [];
  return {
    ftpWatts: ftp,
    weightKg: weight,
    prefs: {
      muted: Boolean(prefsIn.muted),
      shake,
      juiceEnabled: prefsIn.juiceEnabled !== false,
      defaultErg: Boolean(prefsIn.defaultErg),
      hapticEnabled: prefsIn.hapticEnabled !== false,
      colorVision,
      fontScale,
      reduceMotion: Boolean(prefsIn.reduceMotion),
      autoDegrade: prefsIn.autoDegrade !== false,
      gradeErg: prefsIn.gradeErg !== false,
      routeId,
      weatherId,
      ghostRace: prefsIn.ghostRace !== false,
      maxHr,
      restHr,
      threeQuality: sanitizeThreeQuality(prefsIn.threeQuality),
    },
    history,
    progress: sanitizeLifetime(input?.progress ?? DEFAULT_LIFETIME),
    ghosts: sanitizeGhostBook(input?.ghosts),
    plan: sanitizePlanProgress(input?.plan ?? null),
  };
}

function sanitizeGhostBook(input: unknown): GhostBook {
  if (!input || typeof input !== 'object') return {};
  const out: GhostBook = {};
  for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
    if (!isRouteId(key)) continue;
    const ride = sanitizeGhostRide(value);
    if (ride && ride.routeId === key) out[key] = ride;
  }
  return out;
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== 'object') return false;
  const v = value as HistoryEntry;
  return Number.isFinite(v.at) && Number.isFinite(v.elapsedSec) && Number.isFinite(v.avgWatts);
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function cloneSave(data: SaveData): SaveData {
  return {
    ftpWatts: data.ftpWatts,
    weightKg: data.weightKg,
    prefs: { ...data.prefs },
    history: [...data.history],
    progress: sanitizeLifetime(data.progress),
    ghosts: { ...data.ghosts },
    plan: data.plan
      ? { plan: { ...data.plan.plan, days: data.plan.plan.days.map((d) => ({ ...d })) }, completedIds: [...data.plan.completedIds] }
      : null,
  };
}
