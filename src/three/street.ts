import * as THREE from 'three';
import { farthestAheadZ, recyclePassedZ, scrollAndRecycle, type ScrollSlot } from './poolRecycle';

export const ROAD_HALF_WIDTH = 3.6;
export const STREET_LENGTH = 140;

interface RecycledProp extends ScrollSlot {
  object: THREE.Object3D;
}

function enableCull(object: THREE.Object3D): void {
  object.traverse((child) => {
    child.frustumCulled = true;
  });
}

function makeRoad(): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(ROAD_HALF_WIDTH * 2, STREET_LENGTH, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0x6b5f58,
    roughness: 0.88,
    metalness: 0.04,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, 0, -STREET_LENGTH / 2 + 16);
  mesh.receiveShadow = false;
  mesh.frustumCulled = true;
  return mesh;
}

function makeSidewalk(side: -1 | 1): THREE.Mesh {
  const geo = new THREE.PlaneGeometry(3.2, STREET_LENGTH, 1, 1);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xa88468,
    roughness: 0.95,
    metalness: 0.02,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(side * (ROAD_HALF_WIDTH + 1.6), 0.02, -STREET_LENGTH / 2 + 16);
  mesh.frustumCulled = true;
  return mesh;
}

function makeDash(): THREE.Mesh {
  const geo = new THREE.BoxGeometry(0.16, 0.03, 2.2);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xf2e6b8,
    emissive: 0xf2e6b8,
    emissiveIntensity: 0.22,
    roughness: 0.6,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = 0.03;
  mesh.frustumCulled = true;
  return mesh;
}

function makeEdgeLine(side: -1 | 1): THREE.Mesh {
  const geo = new THREE.BoxGeometry(0.1, 0.025, STREET_LENGTH);
  const mat = new THREE.MeshStandardMaterial({
    color: 0xd9c48a,
    emissive: 0xd9c48a,
    emissiveIntensity: 0.18,
    roughness: 0.7,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(side * (ROAD_HALF_WIDTH - 0.18), 0.025, -STREET_LENGTH / 2 + 16);
  mesh.frustumCulled = true;
  return mesh;
}

function makeLamp(): THREE.Group {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 4.4, 6),
    new THREE.MeshStandardMaterial({ color: 0x5a4c40, roughness: 0.7 }),
  );
  pole.position.y = 2.2;
  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.08, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x5a4c40, roughness: 0.7 }),
  );
  arm.position.set(0.4, 4.3, 0);
  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 8, 6),
    new THREE.MeshStandardMaterial({
      color: 0xffd7a0,
      emissive: 0xffb060,
      emissiveIntensity: 1.4,
      roughness: 0.4,
    }),
  );
  bulb.position.set(0.8, 4.15, 0);
  group.add(pole, arm, bulb);
  enableCull(group);
  return group;
}

export class InfiniteStreet {
  readonly root = new THREE.Group();
  private readonly dashes: RecycledProp[] = [];
  private readonly lamps: RecycledProp[] = [];
  private readonly dashSpacing = 4.4;
  private readonly lampSpacing = 14;

  constructor() {
    this.root.name = 'infinite-street';
    this.root.add(makeRoad(), makeSidewalk(-1), makeSidewalk(1), makeEdgeLine(-1), makeEdgeLine(1));

    const dashCount = 28;
    for (let i = 0; i < dashCount; i++) {
      const mesh = makeDash();
      mesh.position.z = 10 - i * this.dashSpacing;
      this.root.add(mesh);
      this.dashes.push({ z: mesh.position.z, object: mesh });
    }

    const lampCount = 10;
    for (let i = 0; i < lampCount; i++) {
      for (const side of [-1, 1] as const) {
        const lamp = makeLamp();
        lamp.position.set(side * (ROAD_HALF_WIDTH + 0.55), 0, 8 - i * this.lampSpacing);
        if (side > 0) lamp.rotation.y = Math.PI;
        this.root.add(lamp);
        this.lamps.push({ z: lamp.position.z, object: lamp });
      }
    }
  }

  update(travelZ: number): void {
    scrollAndRecycle(this.dashes, travelZ, 16, this.dashSpacing);
    for (const dash of this.dashes) dash.object.position.z = dash.z;

    const left = this.lamps.filter((_, i) => i % 2 === 0);
    const right = this.lamps.filter((_, i) => i % 2 === 1);
    this.recycleLane(left, travelZ);
    this.recycleLane(right, travelZ);
  }

  private recycleLane(slots: RecycledProp[], travelZ: number): void {
    for (const slot of slots) slot.z += travelZ;
    const ordered = [...slots].sort((a, b) => b.z - a.z);
    for (const slot of ordered) {
      if (slot.z <= 16) continue;
      slot.z = recyclePassedZ(slot.z, 16, farthestAheadZ(slots), this.lampSpacing);
    }
    for (const slot of slots) slot.object.position.z = slot.z;
  }
}
