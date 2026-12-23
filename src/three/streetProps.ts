import * as THREE from 'three';
import { farthestAheadZ, recyclePassedZ, type ScrollSlot } from './poolRecycle';
import { ROAD_HALF_WIDTH } from './street';

interface RecycledProp extends ScrollSlot {
  object: THREE.Object3D;
}

const TREE_SPACING = 11;
const POLE_SPACING = 16;
const VEHICLE_SPACING = 18;
const SIGN_SPACING = 9;

function enableCull(object: THREE.Object3D): void {
  object.traverse((child) => {
    child.frustumCulled = true;
  });
}

function makeTree(): THREE.Group {
  const group = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.09, 0.13, 1.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x5a3a24, roughness: 0.9 }),
  );
  trunk.position.y = 0.75;
  const canopy = new THREE.Mesh(
    new THREE.SphereGeometry(0.72, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x3f7a3a, roughness: 0.85 }),
  );
  canopy.position.y = 1.85;
  group.add(trunk, canopy);
  enableCull(group);
  return group;
}

function makePole(): THREE.Group {
  const group = new THREE.Group();
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.07, 0.09, 6.2, 6),
    new THREE.MeshStandardMaterial({ color: 0x4a433c, roughness: 0.8 }),
  );
  pole.position.y = 3.1;
  const arm = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.07, 0.07),
    new THREE.MeshStandardMaterial({ color: 0x3a342e, roughness: 0.75 }),
  );
  arm.position.set(0, 5.7, 0);
  group.add(pole, arm);
  enableCull(group);
  return group;
}

function makeScooter(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.42, 1.15),
    new THREE.MeshStandardMaterial({ color: 0xc45c26, roughness: 0.55 }),
  );
  body.position.y = 0.42;
  const seat = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.1, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 }),
  );
  seat.position.set(0, 0.68, 0.12);
  group.add(body, seat);
  enableCull(group);
  return group;
}

function makeCar(): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.55, 3.1),
    new THREE.MeshStandardMaterial({ color: 0x3d5a73, roughness: 0.5, metalness: 0.15 }),
  );
  body.position.y = 0.48;
  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(1.28, 0.48, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x8fb4c9, roughness: 0.35, metalness: 0.2 }),
  );
  cabin.position.set(0, 0.95, -0.15);
  group.add(body, cabin);
  enableCull(group);
  return group;
}

const SIGN_COLORS = [0xff4d6d, 0xffd166, 0x4cc9f0, 0xf72585, 0x80ed99];

function makeSign(color: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.85, 0.38, 0.12),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 1.15,
      roughness: 0.4,
    }),
  );
  mesh.position.y = 3.4;
  mesh.frustumCulled = true;
  return mesh;
}

export class StreetFurniture {
  readonly root = new THREE.Group();
  private readonly trees: RecycledProp[] = [];
  private readonly poles: RecycledProp[] = [];
  private readonly vehicles: RecycledProp[] = [];
  private readonly signs: RecycledProp[] = [];
  private readonly wires: THREE.LineSegments;
  private readonly wirePositions: Float32Array;
  lampBoost = 1;

  constructor() {
    this.root.name = 'street-furniture';

    for (let i = 0; i < 10; i++) {
      for (const side of [-1, 1] as const) {
        const tree = makeTree();
        tree.position.set(side * (ROAD_HALF_WIDTH + 2.35), 0, 6 - i * TREE_SPACING);
        this.root.add(tree);
        this.trees.push({ z: tree.position.z, object: tree });
      }
    }

    for (let i = 0; i < 8; i++) {
      for (const side of [-1, 1] as const) {
        const pole = makePole();
        pole.position.set(side * (ROAD_HALF_WIDTH + 2.7), 0, 4 - i * POLE_SPACING);
        this.root.add(pole);
        this.poles.push({ z: pole.position.z, object: pole });
      }
    }

    for (let i = 0; i < 6; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const vehicle = i % 3 === 0 ? makeCar() : makeScooter();
      vehicle.position.set(side * (ROAD_HALF_WIDTH + 1.55), 0, 2 - i * VEHICLE_SPACING);
      vehicle.rotation.y = side < 0 ? 0.08 : -0.08;
      this.root.add(vehicle);
      this.vehicles.push({ z: vehicle.position.z, object: vehicle });
    }

    for (let i = 0; i < 10; i++) {
      const side: -1 | 1 = i % 2 === 0 ? -1 : 1;
      const sign = makeSign(SIGN_COLORS[i % SIGN_COLORS.length]!);
      sign.position.set(side * (ROAD_HALF_WIDTH + 3.55), 3.4, 8 - i * SIGN_SPACING);
      this.root.add(sign);
      this.signs.push({ z: sign.position.z, object: sign });
    }

    const wireCount = 8 * 3;
    this.wirePositions = new Float32Array(wireCount * 2 * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.wirePositions, 3));
    this.wires = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color: 0x2a2420, transparent: true, opacity: 0.85 }),
    );
    this.wires.frustumCulled = false;
    this.wires.name = 'utility-wires';
    this.root.add(this.wires);
    this.rebuildWires();
  }

  setQualityVisible(showDetail: boolean): void {
    this.wires.visible = showDetail;
    for (const sign of this.signs) sign.object.visible = showDetail;
    for (const vehicle of this.vehicles) vehicle.object.visible = showDetail;
  }

  setLampBoost(boost: number): void {
    this.lampBoost = boost;
    for (const sign of this.signs) {
      const mesh = sign.object as THREE.Mesh;
      const mat = mesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = 1.15 * boost;
    }
  }

  update(travelZ: number): void {
    this.recyclePairs(this.trees, travelZ, TREE_SPACING);
    this.recyclePairs(this.poles, travelZ, POLE_SPACING);
    this.recycleLane(this.vehicles, travelZ, VEHICLE_SPACING);
    this.recycleLane(this.signs, travelZ, SIGN_SPACING);
    this.rebuildWires();
  }

  private recyclePairs(slots: RecycledProp[], travelZ: number, spacing: number): void {
    const left = slots.filter((_, i) => i % 2 === 0);
    const right = slots.filter((_, i) => i % 2 === 1);
    this.recycleLane(left, travelZ, spacing);
    this.recycleLane(right, travelZ, spacing);
  }

  private recycleLane(slots: RecycledProp[], travelZ: number, spacing: number): void {
    for (const slot of slots) slot.z += travelZ;
    const ordered = [...slots].sort((a, b) => b.z - a.z);
    for (const slot of ordered) {
      if (slot.z <= 16) continue;
      slot.z = recyclePassedZ(slot.z, 16, farthestAheadZ(slots), spacing);
    }
    for (const slot of slots) slot.object.position.z = slot.z;
  }

  private rebuildWires(): void {
    const left = this.poles.filter((_, i) => i % 2 === 0);
    const right = this.poles.filter((_, i) => i % 2 === 1);
    const leftSorted = [...left].sort((a, b) => b.z - a.z);
    const rightSorted = [...right].sort((a, b) => b.z - a.z);
    let o = 0;
    const write = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
      this.wirePositions[o++] = x1;
      this.wirePositions[o++] = y1;
      this.wirePositions[o++] = z1;
      this.wirePositions[o++] = x2;
      this.wirePositions[o++] = y2;
      this.wirePositions[o++] = z2;
    };

    for (let i = 0; i < leftSorted.length; i++) {
      const a = leftSorted[i];
      const b = leftSorted[i + 1];
      if (a && b) {
        write(a.object.position.x, 5.85, a.z, b.object.position.x, 5.55, b.z);
      }
    }
    for (let i = 0; i < rightSorted.length; i++) {
      const a = rightSorted[i];
      const b = rightSorted[i + 1];
      if (a && b) {
        write(a.object.position.x, 5.85, a.z, b.object.position.x, 5.55, b.z);
      }
    }
    for (let i = 0; i < Math.min(leftSorted.length, rightSorted.length); i++) {
      const a = leftSorted[i];
      const b = rightSorted[i];
      if (a && b) {
        write(a.object.position.x, 5.7, a.z, b.object.position.x, 5.7, b.z);
      }
    }
    const attr = this.wires.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }
}
