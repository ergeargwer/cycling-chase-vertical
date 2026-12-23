import {
  DEFAULT_ROUTE_ID,
  getRoute,
  gradeAtKm,
  landmarkAtKm,
  routeProgress,
  type RouteDefinition,
  type RouteId,
} from './routes';
import { formatGradePct } from './gradePhysics';

export interface RouteSnapshot {
  routeId: RouteId;
  routeName: string;
  scenery: RouteDefinition['scenery'];
  distanceKm: number;
  gradePct: number;
  gradeLabel: string;
  landmarkName: string;
  lengthKm: number;
  remainKm: number;
  kmOnLap: number;
  lap: number;
  progress: number;
  completedOnce: boolean;
  palette: RouteDefinition['palette'];
}

export class RouteTracker {
  route: RouteDefinition = getRoute(DEFAULT_ROUTE_ID);
  distanceKm = 0;
  completedOnce = false;

  setRoute(id: RouteId | string): void {
    this.route = getRoute(id);
  }

  reset(keepRoute = true): void {
    if (!keepRoute) this.route = getRoute(DEFAULT_ROUTE_ID);
    this.distanceKm = 0;
    this.completedOnce = false;
  }

  update(distanceKm: number): RouteSnapshot {
    this.distanceKm = Math.max(0, distanceKm);
    const snap = this.snapshot();
    if (snap.completedOnce) this.completedOnce = true;
    return snap;
  }

  snapshot(): RouteSnapshot {
    const gradePct = gradeAtKm(this.route, this.distanceKm);
    const mark = landmarkAtKm(this.route, this.distanceKm);
    const prog = routeProgress(this.route, this.distanceKm);
    return {
      routeId: this.route.id,
      routeName: this.route.name,
      scenery: this.route.scenery,
      distanceKm: this.distanceKm,
      gradePct,
      gradeLabel: formatGradePct(gradePct),
      landmarkName: mark.name,
      lengthKm: this.route.lengthKm,
      remainKm: prog.remainKm,
      kmOnLap: prog.kmOnLap,
      lap: prog.lap,
      progress: prog.ratio,
      completedOnce: this.completedOnce || prog.completedOnce,
      palette: this.route.palette,
    };
  }
}
