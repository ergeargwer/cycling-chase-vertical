import * as THREE from 'three';
import { createLabelSprite } from './labelSprite';

export interface RiderPlaceholder {
  root: THREE.Group;
  update(dt: number, cadenceRpm: number): void;
}

function box(
  w: number,
  h: number,
  d: number,
  color: number,
  x: number,
  y: number,
  z: number,
): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.08 }),
  );
  mesh.position.set(x, y, z);
  mesh.frustumCulled = true;
  return mesh;
}

function wheel(z: number): THREE.Mesh {
  const mesh = new THREE.Mesh(
    new THREE.TorusGeometry(0.33, 0.045, 8, 16),
    new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 0.45 }),
  );
  mesh.rotation.y = Math.PI / 2;
  mesh.position.set(0, 0.33, z);
  mesh.frustumCulled = true;
  return mesh;
}

/**
 * 低多邊形單車＋騎士盒體。根節點面向 −Z（與 RIDER_FORWARD 一致）。
 * 踏頻驅動曲柄與腳部上下。
 */
export function createRiderPlaceholder(): RiderPlaceholder {
  const root = new THREE.Group();
  root.name = 'rider-placeholder';

  const frame = box(0.08, 0.08, 0.95, 0xf0b429, 0, 0.62, -0.05);
  const seatTube = box(0.07, 0.42, 0.07, 0xf0b429, 0, 0.78, 0.22);
  const fork = box(0.06, 0.4, 0.06, 0xd9a227, 0, 0.55, -0.48);
  const bars = box(0.42, 0.05, 0.05, 0x2a2a2a, 0, 0.92, -0.42);
  const saddle = box(0.16, 0.06, 0.28, 0x222222, 0, 1.02, 0.24);

  const crank = new THREE.Group();
  crank.position.set(0, 0.38, 0.02);
  const crankArm = box(0.04, 0.28, 0.04, 0xcccccc, 0, 0, 0);
  const pedalL = box(0.12, 0.04, 0.08, 0xeeeeee, -0.1, -0.14, 0);
  const pedalR = box(0.12, 0.04, 0.08, 0xeeeeee, 0.1, 0.14, 0);
  crank.add(crankArm, pedalL, pedalR);

  const hip = box(0.28, 0.16, 0.18, 0x2f4d6e, 0, 1.12, 0.16);
  const torso = box(0.32, 0.42, 0.2, 0xe85d8a, 0, 1.4, 0.02);
  torso.rotation.x = 0.35;
  const head = box(0.18, 0.18, 0.18, 0xf0c7a0, 0, 1.68, -0.12);
  const helmet = box(0.2, 0.1, 0.22, 0xf4efe4, 0, 1.8, -0.12);
  const armL = box(0.08, 0.08, 0.38, 0xe85d8a, -0.2, 1.28, -0.22);
  const armR = box(0.08, 0.08, 0.38, 0xe85d8a, 0.2, 1.28, -0.22);
  const legL = box(0.09, 0.38, 0.1, 0x243044, -0.1, 0.82, 0.1);
  const legR = box(0.09, 0.38, 0.1, 0x243044, 0.1, 0.82, 0.1);

  const label = createLabelSprite('PLACEHOLDER · 騎士', '#f0b429', 1.45, 0.36);
  label.position.set(0, 2.42, 0.35);

  root.add(
    wheel(-0.52),
    wheel(0.48),
    frame,
    seatTube,
    fork,
    bars,
    saddle,
    crank,
    hip,
    torso,
    head,
    helmet,
    armL,
    armR,
    legL,
    legR,
    label,
  );

  let phase = 0;
  return {
    root,
    update(dt: number, cadenceRpm: number) {
      const rpm = Number.isFinite(cadenceRpm) ? Math.max(0, cadenceRpm) : 0;
      phase += (rpm / 60) * Math.PI * 2 * Math.max(0, dt);
      crank.rotation.x = phase;
      const bob = Math.sin(phase) * 0.06;
      legL.position.y = 0.82 + bob;
      legR.position.y = 0.82 - bob;
      torso.position.y = 1.4 + Math.abs(bob) * 0.15;
    },
  };
}
