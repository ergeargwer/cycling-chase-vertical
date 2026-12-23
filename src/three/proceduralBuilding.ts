import * as THREE from 'three';
import { BUILDING_POOL } from './buildingCatalog';

const WALL_COLORS = [0xb08968, 0x9c7a5b, 0xc4a484, 0x8d6e63, 0xa67c52, 0xbfa07a];
const ROOF_COLORS = [0x6b3a2a, 0x4a3728, 0x5c4033, 0x3f2f28, 0x704214, 0x5a4636];

export interface ProceduralBuildingSpec {
  width: number;
  height: number;
  depth: number;
  wallColor: number;
  roofColor: number;
  windowCount: number;
}

export function proceduralBuildingSpec(variant = 0): ProceduralBuildingSpec {
  const i = Math.abs(Math.floor(variant)) % WALL_COLORS.length;
  const height = BUILDING_POOL.targetHeight - (i % 3) * 0.35;
  return {
    width: 5.2 + (i % 2) * 0.4,
    height,
    depth: 6.2,
    wallColor: WALL_COLORS[i]!,
    roofColor: ROOF_COLORS[i]!,
    windowCount: 4 + (i % 3),
  };
}

/** 程序化盒體街屋：牆、屋頂、門與窗，載入 GLB 失敗時使用。立面沿 X，與目錄 yaw 一致。 */
export function createProceduralStreetHouse(variant = 0): THREE.Group {
  const spec = proceduralBuildingSpec(variant);
  const group = new THREE.Group();
  group.name = `procedural-street-house-${Math.abs(Math.floor(variant)) % WALL_COLORS.length}`;
  group.userData.procedural = true;
  group.userData.variant = variant;

  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width, spec.height, spec.depth),
    new THREE.MeshStandardMaterial({ color: spec.wallColor, roughness: 0.86 }),
  );
  wall.position.y = spec.height / 2;
  wall.frustumCulled = true;

  const roof = new THREE.Mesh(
    new THREE.BoxGeometry(spec.width + 0.35, 0.38, spec.depth + 0.35),
    new THREE.MeshStandardMaterial({ color: spec.roofColor, roughness: 0.78 }),
  );
  roof.position.y = spec.height + 0.12;
  roof.frustumCulled = true;

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.7, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.7 }),
  );
  door.position.set(0, 0.85, spec.depth / 2 + 0.02);
  door.frustumCulled = true;

  group.add(wall, roof, door);

  const cols = 2;
  const rows = Math.ceil(spec.windowCount / cols);
  let placed = 0;
  for (let r = 0; r < rows && placed < spec.windowCount; r++) {
    for (let c = 0; c < cols && placed < spec.windowCount; c++) {
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(0.72, 0.85, 0.06),
        new THREE.MeshStandardMaterial({
          color: 0x9ec9d8,
          emissive: 0x1a3340,
          emissiveIntensity: 0.35,
          roughness: 0.35,
        }),
      );
      const x = (c === 0 ? -1 : 1) * spec.width * 0.22;
      const y = 2.6 + r * 1.55;
      win.position.set(x, y, spec.depth / 2 + 0.03);
      win.frustumCulled = true;
      group.add(win);
      placed += 1;
    }
  }

  group.traverse((child) => {
    child.frustumCulled = true;
  });
  return group;
}

export function proceduralFacadeAlongZ(root: THREE.Object3D): boolean {
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  return size.x >= size.z;
}
