import * as THREE from 'three';
import type { CrowdKind } from '../config/crowds';
import { CROWD_DEFINITIONS } from '../config/crowds';
import { crowdMemberPose, type CrowdMemberBase } from './crowdMotion';
import { createLabelSprite } from './labelSprite';

const KIND_COLOR: Record<CrowdKind, number> = {
  baishatun: 0xe85d8a,
  marathon: 0x38bdf8,
  peloton: 0x4ade80,
};

export interface CrowdPlaceholder {
  root: THREE.Group;
  kind: CrowdKind;
  update(timeSec: number, reduceMotion: boolean): void;
}

function person(kind: CrowdKind, x: number, z: number): THREE.Group {
  const group = new THREE.Group();
  const color = KIND_COLOR[kind];
  if (kind === 'marathon') {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.7, 0.22),
      new THREE.MeshStandardMaterial({ color, roughness: 0.6 }),
    );
    body.position.y = 0.85;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.2),
      new THREE.MeshStandardMaterial({ color: 0xf0c7a0, roughness: 0.55 }),
    );
    head.position.y = 1.32;
    group.add(body, head);
  } else {
    const body = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.16, 0.55, 4, 8),
      new THREE.MeshStandardMaterial({ color, roughness: 0.55 }),
    );
    body.position.y = 0.85;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xf0c7a0, roughness: 0.55 }),
    );
    head.position.y = 1.38;
    group.add(body, head);
  }

  if (kind === 'peloton') {
    const bike = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.7),
      new THREE.MeshStandardMaterial({ color: 0x1f2933, roughness: 0.5 }),
    );
    bike.position.y = 0.42;
    group.add(bike);
  }

  const marker = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.18, 0.18),
    new THREE.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.35,
    }),
  );
  marker.position.set(0, 1.62, 0);
  group.add(marker);
  group.position.set(x, 0, z);
  group.userData.baseX = x;
  group.userData.baseZ = z;
  group.traverse((child) => {
    child.frustumCulled = true;
  });
  return group;
}

function memberOffsets(kind: CrowdKind): CrowdMemberBase[] {
  if (kind === 'peloton') {
    return [
      { x: 0, z: 0 },
      { x: -0.45, z: 0.7 },
      { x: 0.45, z: 0.7 },
      { x: 0, z: 1.4 },
    ];
  }
  if (kind === 'baishatun') {
    return [
      { x: 0, z: 0 },
      { x: -0.5, z: 0.55 },
      { x: 0.5, z: 0.55 },
      { x: -0.25, z: 1.15 },
      { x: 0.25, z: 1.15 },
    ];
  }
  return [
    { x: 0, z: 0 },
    { x: -0.42, z: 0.5 },
    { x: 0.42, z: 0.5 },
    { x: 0, z: 1.05 },
  ];
}

export function createCrowdPlaceholder(kind: CrowdKind): CrowdPlaceholder {
  const root = new THREE.Group();
  root.name = `crowd-placeholder-${kind}`;
  root.scale.setScalar(1.45);
  const bases = memberOffsets(kind);
  const members: THREE.Group[] = [];

  for (const base of bases) {
    const member = person(kind, base.x, base.z);
    members.push(member);
    root.add(member);
  }

  const def = CROWD_DEFINITIONS[kind];
  const tone = kind === 'baishatun' ? '護送' : def.name;
  const label = createLabelSprite(
    `PLACEHOLDER · ${tone}`,
    kind === 'baishatun' ? '#f2c14e' : '#f4efe4',
    1.35 / 1.45,
    0.34 / 1.45,
  );
  label.position.set(0, 2.35, 0.15);
  root.add(label);

  return {
    root,
    kind,
    update(timeSec: number, reduceMotion: boolean) {
      for (let i = 0; i < members.length; i++) {
        const member = members[i];
        if (!member) continue;
        const pose = crowdMemberPose(kind, timeSec, i, bases, reduceMotion);
        member.position.set(pose.x, pose.y, pose.z);
        member.rotation.z = pose.rotZ;
      }
    },
  };
}

export function crowdPlaceholderColor(kind: CrowdKind): number {
  return KIND_COLOR[kind];
}
