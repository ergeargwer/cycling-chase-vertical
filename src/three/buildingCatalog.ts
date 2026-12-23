export const STREET_MODEL_FILES = [
  '01-arcade-street-house.glb',
  '03-retro-sign-shop.glb',
  '05-grocery-store.glb',
  '08-townhouse.glb',
  '13-breakfast-shop.glb',
  '15-tea-shop.glb',
] as const;

export type StreetModelFile = (typeof STREET_MODEL_FILES)[number];

export function streetModelUrl(file: StreetModelFile, base = './models/'): string {
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}${file}`;
}

export const BUILDING_POOL = {
  pairs: 5,
  spacing: 14,
  startZ: -10,
  recycleBehindZ: 14,
  leftX: -8.4,
  rightX: 8.4,
  targetHeight: 9.2,
} as const;

export function buildingSideX(side: -1 | 1): number {
  return side < 0 ? BUILDING_POOL.leftX : BUILDING_POOL.rightX;
}

/** 左側街屋面向道路（+X），右側面向道路（−X）。 */
export function buildingYawForSide(side: -1 | 1, facadeAlongZ: boolean): number {
  if (facadeAlongZ) return side < 0 ? Math.PI / 2 : -Math.PI / 2;
  return side < 0 ? 0 : Math.PI;
}
