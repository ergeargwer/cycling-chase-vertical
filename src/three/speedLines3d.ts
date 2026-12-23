import * as THREE from 'three';

interface LineSlot {
  mesh: THREE.Mesh;
  life: number;
}

/** 衝刺速度線：貼在相機前方的細長粒子，沿視線拉向騎士。 */
export class SpeedLines3d {
  readonly root = new THREE.Group();
  private readonly slots: LineSlot[] = [];
  private readonly geo = new THREE.BoxGeometry(0.025, 0.025, 1.6);
  private readonly mat = new THREE.MeshBasicMaterial({
    color: 0xf4efe4,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  });

  constructor() {
    this.root.name = 'speed-lines-3d';
    this.root.frustumCulled = false;
    for (let i = 0; i < 18; i++) {
      const mesh = new THREE.Mesh(this.geo, this.mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      this.root.add(mesh);
      this.slots.push({ mesh, life: 0 });
    }
  }

  update(dt: number, count: number, camera: THREE.PerspectiveCamera): void {
    this.root.position.copy(camera.position);
    this.root.quaternion.copy(camera.quaternion);
    const live = Math.max(0, Math.min(this.slots.length, count));
    for (let i = 0; i < this.slots.length; i++) {
      const slot = this.slots[i]!;
      if (i >= live) {
        slot.mesh.visible = false;
        continue;
      }
      slot.life -= dt;
      if (slot.life <= 0 || !slot.mesh.visible) {
        slot.life = 0.18 + (i % 5) * 0.03;
        const side = i % 2 === 0 ? -1 : 1;
        slot.mesh.position.set(side * (0.55 + (i % 6) * 0.18), -0.15 + (i % 5) * 0.22, -2.4 - (i % 7) * 0.35);
        slot.mesh.scale.set(1, 1, 0.7 + (i % 4) * 0.25);
      } else {
        slot.mesh.position.z += dt * 14;
      }
      slot.mesh.visible = slot.mesh.position.z < -0.6;
    }
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}
