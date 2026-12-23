import * as THREE from 'three';
import { BASE_CHASE_FOV } from './cameraJuice';
import { chaseCameraPosition, type Vec3Like } from './chaseFrame';
import { pitchedForward } from './gradeVisual';

const _pos = { x: 0, y: 0, z: 0 };
const _look = { x: 0, y: 0, z: 0 };

export function placeChaseCamera(
  camera: THREE.PerspectiveCamera,
  rider: Vec3Like,
  pitchRad = 0,
  shake: { x: number; y: number } = { x: 0, y: 0 },
): void {
  const pos = chaseCameraPosition(rider, _pos);
  const fwd = pitchedForward(pitchRad);
  _look.x = rider.x + fwd.x * 11;
  _look.y = rider.y + 1.15 + fwd.y * 11;
  _look.z = rider.z + fwd.z * 11;
  camera.position.set(pos.x + shake.x, pos.y + shake.y, pos.z);
  camera.lookAt(_look.x, _look.y, _look.z);
}

export function createChaseCamera(aspect: number): THREE.PerspectiveCamera {
  const camera = new THREE.PerspectiveCamera(BASE_CHASE_FOV, aspect, 0.1, 180);
  camera.name = 'chase-camera';
  placeChaseCamera(camera, { x: 0, y: 0, z: 0 });
  return camera;
}

export function applyChaseFov(camera: THREE.PerspectiveCamera, fov: number): void {
  if (!Number.isFinite(fov) || Math.abs(camera.fov - fov) < 0.02) return;
  camera.fov = fov;
  camera.updateProjectionMatrix();
}
