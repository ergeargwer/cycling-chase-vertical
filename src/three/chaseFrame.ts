/**
 * 後追視角的唯一空間約定（Three.js Y-up、右手系）：
 * - 騎士在原點，面向 −Z（道路前方）
 * - 相機在騎士 +Z 後方、+Y 上方
 * - 畫面右 = 世界 +X
 */
export const RIDER_FORWARD = { x: 0, y: 0, z: -1 } as const;
export const WORLD_UP = { x: 0, y: 1, z: 0 } as const;

export const CHASE_CAMERA = {
  height: 2.45,
  back: 6.1,
  lookAhead: 11,
  lookHeight: 1.15,
} as const;

export interface Vec3Like {
  x: number;
  y: number;
  z: number;
}

export function chaseCameraPosition(rider: Vec3Like, out: Vec3Like = { x: 0, y: 0, z: 0 }): Vec3Like {
  out.x = rider.x;
  out.y = rider.y + CHASE_CAMERA.height;
  out.z = rider.z + CHASE_CAMERA.back;
  return out;
}

export function chaseLookTarget(rider: Vec3Like, out: Vec3Like = { x: 0, y: 0, z: 0 }): Vec3Like {
  out.x = rider.x + RIDER_FORWARD.x * CHASE_CAMERA.lookAhead;
  out.y = rider.y + CHASE_CAMERA.lookHeight;
  out.z = rider.z + RIDER_FORWARD.z * CHASE_CAMERA.lookAhead;
  return out;
}

/** 相機在騎士後方：相機 Z 大於騎士 Z。 */
export function cameraIsBehindRider(camera: Vec3Like, rider: Vec3Like): boolean {
  return camera.z > rider.z + 0.5 && camera.y > rider.y;
}
