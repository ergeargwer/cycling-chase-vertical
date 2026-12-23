export type RouteId = 'yingge-old-street' | 'tamsui-riverside' | 'north-coast' | 'yangmingshan-climb';

export type SceneryKind = 'old-street' | 'riverside' | 'coast' | 'climb';

export interface GradeSample {
  km: number;
  gradePct: number;
}

export interface RoutePalette {
  sky: number;
  skyHorizon: number;
  ground: number;
  road: number;
  roadEdge: number;
  lane: number;
  accent: number;
  silhouette: number;
}

export interface RouteLandmark {
  km: number;
  name: string;
}

export interface RouteDefinition {
  id: RouteId;
  name: string;
  region: string;
  summary: string;
  lengthKm: number;
  scenery: SceneryKind;
  palette: RoutePalette;
  gradeProfile: GradeSample[];
  landmarks: RouteLandmark[];
}

export const DEFAULT_ROUTE_ID: RouteId = 'tamsui-riverside';

export const ROUTE_DEFINITIONS: readonly RouteDefinition[] = [
  {
    id: 'yingge-old-street',
    name: '鶯歌老街',
    region: '新北鶯歌',
    summary: '陶瓷老街緩坡與巷弄，坡度輕微起伏。',
    lengthKm: 6.4,
    scenery: 'old-street',
    palette: {
      sky: 0xf2c9a0,
      skyHorizon: 0xe8b07a,
      ground: 0x8a6a4f,
      road: 0x4a4038,
      roadEdge: 0xc4a574,
      lane: 0xf4efe4,
      accent: 0xc45c26,
      silhouette: 0x6b3f2a,
    },
    gradeProfile: [
      { km: 0, gradePct: 0.4 },
      { km: 1.2, gradePct: 1.6 },
      { km: 2.4, gradePct: -0.8 },
      { km: 3.6, gradePct: 2.2 },
      { km: 4.8, gradePct: 0.6 },
      { km: 6.4, gradePct: 0.2 },
    ],
    landmarks: [
      { km: 0, name: '鶯歌陶瓷老街口' },
      { km: 1.6, name: '尖山埔路緩坡' },
      { km: 3.2, name: '鶯歌石遠眺' },
      { km: 4.8, name: '老街尾巷弄' },
    ],
  },
  {
    id: 'tamsui-riverside',
    name: '淡水河濱',
    region: '新北淡水',
    summary: '河濱自行車道幾乎平坦，適合作為預設練習路線。',
    lengthKm: 8.0,
    scenery: 'riverside',
    palette: {
      sky: 0x8ecae6,
      skyHorizon: 0xb8dcec,
      ground: 0x6a994e,
      road: 0x3a3f44,
      roadEdge: 0xd9c27a,
      lane: 0xf4efe4,
      accent: 0x2a9d8f,
      silhouette: 0x3d4a3a,
    },
    gradeProfile: [
      { km: 0, gradePct: 0 },
      { km: 2.0, gradePct: 0.2 },
      { km: 4.0, gradePct: -0.2 },
      { km: 6.0, gradePct: 0.1 },
      { km: 8.0, gradePct: 0 },
    ],
    landmarks: [
      { km: 0, name: '淡水河濱練習道' },
      { km: 2.0, name: '關渡橋遠端' },
      { km: 4.2, name: '紅樹林河岸' },
      { km: 6.4, name: '漁人碼頭前' },
    ],
  },
  {
    id: 'north-coast',
    name: '北海岸',
    region: '新北萬里／金山',
    summary: '濱海公路起伏明顯，上坡與下坡交替。',
    lengthKm: 10.5,
    scenery: 'coast',
    palette: {
      sky: 0x6eb5d8,
      skyHorizon: 0xf0d9a0,
      ground: 0xc2b280,
      road: 0x3d4450,
      roadEdge: 0xe8dcc0,
      lane: 0xf7f1de,
      accent: 0x1d6a8a,
      silhouette: 0x2c4a5a,
    },
    gradeProfile: [
      { km: 0, gradePct: 0.5 },
      { km: 1.8, gradePct: 3.4 },
      { km: 3.4, gradePct: -2.6 },
      { km: 5.2, gradePct: 4.1 },
      { km: 7.0, gradePct: -3.2 },
      { km: 8.8, gradePct: 2.0 },
      { km: 10.5, gradePct: 0.4 },
    ],
    landmarks: [
      { km: 0, name: '萬里濱海起點' },
      { km: 2.6, name: '野柳岬上坡' },
      { km: 5.4, name: '金山海岸起伏' },
      { km: 8.2, name: '石門風稜' },
    ],
  },
  {
    id: 'yangmingshan-climb',
    name: '陽明山爬坡',
    region: '台北陽明山',
    summary: '長坡持續爬升，同 %FTP 需要更高出力才能咬住人群。',
    lengthKm: 7.2,
    scenery: 'climb',
    palette: {
      sky: 0x9bb7c9,
      skyHorizon: 0xc5d5c0,
      ground: 0x4f6b45,
      road: 0x3a4038,
      roadEdge: 0xb7c4a0,
      lane: 0xe8efe0,
      accent: 0x6b8f71,
      silhouette: 0x2f3d32,
    },
    gradeProfile: [
      { km: 0, gradePct: 3.2 },
      { km: 1.4, gradePct: 5.6 },
      { km: 2.8, gradePct: 7.4 },
      { km: 4.2, gradePct: 8.8 },
      { km: 5.6, gradePct: 6.2 },
      { km: 7.2, gradePct: 4.0 },
    ],
    landmarks: [
      { km: 0, name: '仰德大道入口' },
      { km: 1.8, name: '文化大學前坡' },
      { km: 3.6, name: '竹子湖長坡' },
      { km: 5.4, name: '小油坑接近' },
    ],
  },
] as const;

const ROUTE_MAP = new Map<RouteId, RouteDefinition>(ROUTE_DEFINITIONS.map((r) => [r.id, r]));

export function isRouteId(value: unknown): value is RouteId {
  return typeof value === 'string' && ROUTE_MAP.has(value as RouteId);
}

export function getRoute(id: RouteId | string | null | undefined): RouteDefinition {
  if (id && isRouteId(id)) return ROUTE_MAP.get(id)!;
  return ROUTE_MAP.get(DEFAULT_ROUTE_ID)!;
}

export function listRoutes(): readonly RouteDefinition[] {
  return ROUTE_DEFINITIONS;
}

/** 依里程在坡度剖面上線性內插。超出長度則以路線長度取模，方便長騎。 */
export function gradeAtKm(route: RouteDefinition, distanceKm: number): number {
  const profile = route.gradeProfile;
  if (profile.length === 0) return 0;
  const last = profile[profile.length - 1];
  const first = profile[0];
  if (!last || !first) return 0;
  const len = route.lengthKm > 0 ? route.lengthKm : last.km;
  const wrapped = len > 0 ? ((distanceKm % len) + len) % len : 0;
  if (wrapped <= first.km) return first.gradePct;
  for (let i = 1; i < profile.length; i++) {
    const prev = profile[i - 1];
    const next = profile[i];
    if (!prev || !next) continue;
    if (wrapped <= next.km) {
      const span = next.km - prev.km;
      const t = span > 0 ? (wrapped - prev.km) / span : 0;
      return prev.gradePct + (next.gradePct - prev.gradePct) * t;
    }
  }
  return last.gradePct;
}

export function landmarkAtKm(route: RouteDefinition, distanceKm: number): RouteLandmark {
  const len = route.lengthKm > 0 ? route.lengthKm : 1;
  const wrapped = ((distanceKm % len) + len) % len;
  let current = route.landmarks[0] ?? { km: 0, name: route.name };
  for (const mark of route.landmarks) {
    if (wrapped >= mark.km) current = mark;
  }
  return current;
}

export function routeProgress(route: RouteDefinition, distanceKm: number): {
  lap: number;
  kmOnLap: number;
  remainKm: number;
  ratio: number;
  completedOnce: boolean;
} {
  const len = route.lengthKm > 0 ? route.lengthKm : 1;
  const dist = Math.max(0, distanceKm);
  const lap = Math.floor(dist / len);
  const kmOnLap = dist % len;
  return {
    lap,
    kmOnLap,
    remainKm: Math.max(0, len - kmOnLap),
    ratio: kmOnLap / len,
    completedOnce: dist >= len,
  };
}

export function maxGradePct(route: RouteDefinition): number {
  return route.gradeProfile.reduce((m, s) => Math.max(m, s.gradePct), Number.NEGATIVE_INFINITY);
}

export function minGradePct(route: RouteDefinition): number {
  return route.gradeProfile.reduce((m, s) => Math.min(m, s.gradePct), Number.POSITIVE_INFINITY);
}
