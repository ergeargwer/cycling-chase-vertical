import type { RouteId } from '../routes/routes';
import { DEFAULT_ROUTE_ID, isRouteId } from '../routes/routes';

export interface GhostSample {
  t: number;
  distanceKm: number;
  watts: number;
  ftpRatio: number;
}

export interface GhostRide {
  version: 1;
  routeId: RouteId;
  recordedAt: number;
  elapsedSec: number;
  distanceKm: number;
  avgWatts: number;
  npWatts: number;
  ftpWatts: number;
  samples: GhostSample[];
}

export const GHOST_SAMPLE_DT = 0.25;
export const GHOST_MAX_SAMPLES = 2400;
/** 距離差換成道路 gap：0.12 km ≈ 一個前方可視間距。 */
export const GHOST_GAP_KM = 0.12;

export function emptyGhostRide(routeId: RouteId = DEFAULT_ROUTE_ID): GhostRide {
  return {
    version: 1,
    routeId,
    recordedAt: 0,
    elapsedSec: 0,
    distanceKm: 0,
    avgWatts: 0,
    npWatts: 0,
    ftpWatts: 200,
    samples: [],
  };
}

export class GhostRecorder {
  private samples: GhostSample[] = [];
  private acc = 0;
  private elapsedSec = 0;
  private distanceKm = 0;
  private wattSeconds = 0;
  routeId: RouteId = DEFAULT_ROUTE_ID;
  ftpWatts = 200;

  reset(routeId: RouteId, ftpWatts: number): void {
    this.samples = [];
    this.acc = 0;
    this.elapsedSec = 0;
    this.distanceKm = 0;
    this.wattSeconds = 0;
    this.routeId = routeId;
    this.ftpWatts = ftpWatts;
  }

  note(dt: number, distanceKm: number, watts: number, ftpRatio: number): void {
    const step = Math.max(0, dt);
    this.elapsedSec += step;
    this.distanceKm = Number.isFinite(distanceKm) ? Math.max(0, distanceKm) : this.distanceKm;
    const w = Number.isFinite(watts) ? Math.max(0, watts) : 0;
    this.wattSeconds += w * step;
    this.acc += step;
    if (this.acc + 1e-9 < GHOST_SAMPLE_DT) return;
    this.acc = 0;
    if (this.samples.length >= GHOST_MAX_SAMPLES) return;
    this.samples.push({
      t: this.elapsedSec,
      distanceKm: this.distanceKm,
      watts: w,
      ftpRatio: Number.isFinite(ftpRatio) ? Math.max(0, ftpRatio) : 0,
    });
  }

  snapshot(npWatts: number): GhostRide {
    const avgWatts = this.elapsedSec > 0 ? this.wattSeconds / this.elapsedSec : 0;
    return {
      version: 1,
      routeId: this.routeId,
      recordedAt: Date.now(),
      elapsedSec: this.elapsedSec,
      distanceKm: this.distanceKm,
      avgWatts,
      npWatts: Number.isFinite(npWatts) ? Math.max(0, npWatts) : avgWatts,
      ftpWatts: this.ftpWatts,
      samples: this.samples.map((s) => ({ ...s })),
    };
  }

  get sampleCount(): number {
    return this.samples.length;
  }
}

export function interpolateGhost(ride: GhostRide, t: number): GhostSample | null {
  if (ride.samples.length === 0) return null;
  const time = Math.max(0, t);
  const first = ride.samples[0]!;
  if (time <= first.t) return { ...first, t: time };
  const last = ride.samples[ride.samples.length - 1]!;
  if (time >= last.t) return { ...last };
  let lo = 0;
  let hi = ride.samples.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (ride.samples[mid]!.t <= time) lo = mid;
    else hi = mid;
  }
  const a = ride.samples[lo]!;
  const b = ride.samples[hi]!;
  const span = Math.max(1e-6, b.t - a.t);
  const u = (time - a.t) / span;
  return {
    t: time,
    distanceKm: a.distanceKm + (b.distanceKm - a.distanceKm) * u,
    watts: a.watts + (b.watts - a.watts) * u,
    ftpRatio: a.ftpRatio + (b.ftpRatio - a.ftpRatio) * u,
  };
}

/** ghost 在前方時 gap > 0，與人群投影同一符號。 */
export function ghostGapFromDistances(playerKm: number, ghostKm: number): number {
  const delta = (Number.isFinite(ghostKm) ? ghostKm : 0) - (Number.isFinite(playerKm) ? playerKm : 0);
  const gap = delta / GHOST_GAP_KM;
  return Math.min(1.08, Math.max(-0.3, gap));
}

export function isBetterGhost(candidate: GhostRide, incumbent: GhostRide | null | undefined): boolean {
  if (!candidate.samples.length || candidate.elapsedSec < 8 || candidate.distanceKm < 0.05) return false;
  if (!incumbent || incumbent.samples.length === 0) return true;
  if (candidate.distanceKm > incumbent.distanceKm + 0.01) return true;
  if (Math.abs(candidate.distanceKm - incumbent.distanceKm) <= 0.01 && candidate.npWatts > incumbent.npWatts + 1) {
    return true;
  }
  return false;
}

export function sanitizeGhostRide(input: unknown): GhostRide | null {
  if (!input || typeof input !== 'object') return null;
  const v = input as Partial<GhostRide>;
  if (!isRouteId(v.routeId)) return null;
  if (!Array.isArray(v.samples) || v.samples.length === 0) return null;
  const samples: GhostSample[] = [];
  for (const raw of v.samples.slice(0, GHOST_MAX_SAMPLES)) {
    if (!raw || typeof raw !== 'object') continue;
    const s = raw as Partial<GhostSample>;
    if (!Number.isFinite(s.t) || !Number.isFinite(s.distanceKm)) continue;
    samples.push({
      t: Math.max(0, s.t as number),
      distanceKm: Math.max(0, s.distanceKm as number),
      watts: Number.isFinite(s.watts) ? Math.max(0, s.watts as number) : 0,
      ftpRatio: Number.isFinite(s.ftpRatio) ? Math.max(0, s.ftpRatio as number) : 0,
    });
  }
  if (samples.length === 0) return null;
  return {
    version: 1,
    routeId: v.routeId,
    recordedAt: Number.isFinite(v.recordedAt) ? (v.recordedAt as number) : 0,
    elapsedSec: Number.isFinite(v.elapsedSec) ? Math.max(0, v.elapsedSec as number) : samples[samples.length - 1]!.t,
    distanceKm: Number.isFinite(v.distanceKm) ? Math.max(0, v.distanceKm as number) : samples[samples.length - 1]!.distanceKm,
    avgWatts: Number.isFinite(v.avgWatts) ? Math.max(0, v.avgWatts as number) : 0,
    npWatts: Number.isFinite(v.npWatts) ? Math.max(0, v.npWatts as number) : 0,
    ftpWatts: Number.isFinite(v.ftpWatts) ? Math.max(80, v.ftpWatts as number) : 200,
    samples,
  };
}

export type GhostRaceEvent = 'ghost-pass' | 'ghost-caught' | 'ghost-lead' | 'ghost-drop';

export function detectGhostRaceEvent(prevGap: number, gap: number): GhostRaceEvent | null {
  if (prevGap > 0.02 && gap <= 0.02) return 'ghost-pass';
  if (prevGap < -0.02 && gap >= -0.02) return 'ghost-caught';
  if (prevGap >= -0.04 && gap < -0.08) return 'ghost-lead';
  if (prevGap <= 0.04 && gap > 0.1) return 'ghost-drop';
  return null;
}

export function ghostRaceBanner(event: GhostRaceEvent): string {
  if (event === 'ghost-pass') return '超越幽靈車手';
  if (event === 'ghost-caught') return '幽靈車手追上了';
  if (event === 'ghost-lead') return '領先幽靈車手';
  return '幽靈車手拉開了';
}
