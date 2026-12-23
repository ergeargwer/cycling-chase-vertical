import type { RideEvent } from '../events/PassDetector';
import { DEFAULT_ROUTE_ID, getRoute, landmarkAtKm, type RouteId } from '../routes/routes';

export interface SessionStats {
  elapsedSec: number;
  distanceKm: number;
  avgWatts: number;
  overtakes: number;
  overtaken: number;
  dropped: number;
  escorts: number;
  drafts: number;
  catchups: number;
  stageName: string;
}

export class SessionProgress {
  elapsedSec = 0;
  distanceKm = 0;
  wattSeconds = 0;
  overtakes = 0;
  overtaken = 0;
  dropped = 0;
  escorts = 0;
  drafts = 0;
  catchups = 0;
  routeId: RouteId = DEFAULT_ROUTE_ID;

  setRoute(id: RouteId): void {
    this.routeId = id;
  }

  reset(): void {
    this.elapsedSec = 0;
    this.distanceKm = 0;
    this.wattSeconds = 0;
    this.overtakes = 0;
    this.overtaken = 0;
    this.dropped = 0;
    this.escorts = 0;
    this.drafts = 0;
    this.catchups = 0;
  }

  update(dt: number, watts: number, displayKmh: number): void {
    this.elapsedSec += dt;
    this.distanceKm += (displayKmh * dt) / 3600;
    this.wattSeconds += watts * dt;
  }

  applyEvents(events: RideEvent[]): void {
    for (const event of events) {
      if (event.type === 'overtake') this.overtakes += 1;
      if (event.type === 'overtaken') this.overtaken += 1;
      if (event.type === 'dropped') this.dropped += 1;
      if (event.type === 'escort') this.escorts += 1;
      if (event.type === 'draft') this.drafts += 1;
      if (event.type === 'catchup') this.catchups += 1;
    }
  }

  snapshot(): SessionStats {
    const route = getRoute(this.routeId);
    const stageName = `${route.name} · ${landmarkAtKm(route, this.distanceKm).name}`;
    return {
      elapsedSec: this.elapsedSec,
      distanceKm: this.distanceKm,
      avgWatts: this.elapsedSec > 0 ? this.wattSeconds / this.elapsedSec : 0,
      overtakes: this.overtakes,
      overtaken: this.overtaken,
      dropped: this.dropped,
      escorts: this.escorts,
      drafts: this.drafts,
      catchups: this.catchups,
      stageName,
    };
  }
}
