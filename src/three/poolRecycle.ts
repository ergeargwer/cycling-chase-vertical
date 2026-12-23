export interface ScrollSlot {
  z: number;
}

/**
 * 騎士留在原點、面向 −Z 時，世界物件沿 +Z 捲向鏡頭。
 * 超過回收線就把物件排到目前最遠的前方之後。
 */
export function recyclePassedZ(
  z: number,
  recycleBehindZ: number,
  farthestAheadZ: number,
  spacing: number,
): number {
  if (!Number.isFinite(z) || !Number.isFinite(recycleBehindZ) || !Number.isFinite(spacing)) return z;
  if (z <= recycleBehindZ) return z;
  const gap = Math.max(0.5, spacing);
  const ahead = Number.isFinite(farthestAheadZ) ? farthestAheadZ : recycleBehindZ;
  return ahead - gap;
}

export function farthestAheadZ(slots: readonly ScrollSlot[]): number {
  if (slots.length === 0) return 0;
  let min = slots[0]!.z;
  for (const slot of slots) {
    if (slot.z < min) min = slot.z;
  }
  return min;
}

export function scrollAndRecycle(
  slots: ScrollSlot[],
  travelZ: number,
  recycleBehindZ: number,
  spacing: number,
): number {
  const dz = Number.isFinite(travelZ) ? travelZ : 0;
  for (const slot of slots) slot.z += dz;

  let recycled = 0;
  const ordered = [...slots].sort((a, b) => b.z - a.z);
  for (const slot of ordered) {
    if (slot.z <= recycleBehindZ) continue;
    const ahead = farthestAheadZ(slots);
    slot.z = recyclePassedZ(slot.z, recycleBehindZ, ahead, spacing);
    recycled += 1;
  }
  return recycled;
}

export function nextSlotZ(index: number, startZ: number, spacing: number): number {
  return startZ - index * spacing;
}

export function clampPixelRatio(devicePixelRatio: number, cap = 1.5): number {
  const dpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  const max = Number.isFinite(cap) && cap > 0 ? cap : 1.75;
  return Math.min(dpr, max);
}
