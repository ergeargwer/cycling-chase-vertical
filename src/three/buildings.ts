import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ObjectPool } from '../perf/ObjectPool';
import {
  BUILDING_POOL,
  buildingSideX,
  buildingYawForSide,
} from './buildingCatalog';
import {
  emptyBuildingLoadProgress,
  loadStreetModels,
  type BuildingLoadProgress,
  type PreparedStreetModel,
  type StreetSceneLoader,
} from './buildingLoad';
import { farthestAheadZ, recyclePassedZ, type ScrollSlot } from './poolRecycle';
import { createProceduralStreetHouse } from './proceduralBuilding';

interface LiveBuilding extends ScrollSlot {
  side: -1 | 1;
  modelIndex: number;
  object: THREE.Object3D;
}

function measureFacadeAlongZ(root: THREE.Object3D): boolean {
  const size = new THREE.Box3().setFromObject(root).getSize(new THREE.Vector3());
  return size.x >= size.z;
}

export function preparePrototype(scene: THREE.Object3D, targetHeight: number): THREE.Object3D {
  const wrap = new THREE.Group();
  wrap.add(scene);
  const box = new THREE.Box3().setFromObject(wrap);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  scene.position.x -= center.x;
  scene.position.z -= center.z;
  scene.position.y -= box.min.y;
  wrap.scale.setScalar(targetHeight / Math.max(0.001, size.y));
  wrap.traverse((child) => {
    child.frustumCulled = true;
  });
  return wrap;
}

async function createGltfLoader(): Promise<StreetSceneLoader> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const decoder = MeshoptDecoder as { ready?: Promise<unknown> };
  if (decoder.ready) await decoder.ready;
  return async (url) => {
    const gltf = await loader.loadAsync(url);
    return gltf.scene;
  };
}

export class BuildingStreetPool {
  readonly root = new THREE.Group();
  private models: PreparedStreetModel[] = [];
  private readonly live: LiveBuilding[] = [];
  private readonly pools: ObjectPool<THREE.Object3D>[] = [];
  loaded = false;
  loadError: string | null = null;
  fallbackCount = 0;
  progress: BuildingLoadProgress = emptyBuildingLoadProgress();

  constructor(private readonly loadScene?: StreetSceneLoader) {
    this.root.name = 'building-pool';
  }

  async load(onProgress?: (progress: BuildingLoadProgress) => void): Promise<void> {
    const report = (progress: BuildingLoadProgress) => {
      this.progress = progress;
      onProgress?.(progress);
    };
    try {
      const loadScene = this.loadScene ?? (await createGltfLoader());
      const result = await loadStreetModels({
        loadScene,
        prepare: (scene) => ({
          facadeAlongZ: measureFacadeAlongZ(scene),
          prototype: preparePrototype(scene, BUILDING_POOL.targetHeight),
        }),
        onProgress: report,
      });
      this.models = result.models;
      this.fallbackCount = result.failed.length;
      this.loadError = result.failed.length > 0 ? `街屋載入失敗 ${result.failed.length} 件，已改用盒體建築` : null;
      this.buildPools();
      this.seed();
      this.loaded = true;
    } catch (err) {
      this.loadError = err instanceof Error ? err.message : String(err);
      this.seedAllFallback();
    }
  }

  update(travelZ: number): void {
    for (const slot of this.live) slot.z += travelZ;
    const ordered = [...this.live].sort((a, b) => b.z - a.z);
    const modelCount = Math.max(1, this.models.length);
    for (const slot of ordered) {
      if (slot.z <= BUILDING_POOL.recycleBehindZ) continue;
      slot.z = recyclePassedZ(
        slot.z,
        BUILDING_POOL.recycleBehindZ,
        farthestAheadZ(this.live),
        BUILDING_POOL.spacing,
      );
      if (this.loaded) {
        this.releaseSlot(slot);
        slot.modelIndex = (slot.modelIndex + 1) % modelCount;
        slot.object = this.acquire(slot.modelIndex);
        this.root.add(slot.object);
      }
      this.place(slot);
    }
    for (const slot of this.live) slot.object.position.z = slot.z;
  }

  liveCount(): number {
    return this.live.length;
  }

  private buildPools(): void {
    this.pools.length = 0;
    this.models.forEach((model, index) => {
      this.pools[index] = new ObjectPool<THREE.Object3D>(
        () => {
          const clone = model.prototype.clone(true);
          clone.userData.modelIndex = index;
          clone.userData.fallback = model.fallback;
          clone.traverse((child) => {
            child.frustumCulled = true;
          });
          return clone;
        },
        (obj) => {
          obj.visible = false;
        },
        20,
      );
    });
  }

  private seed(): void {
    for (let i = 0; i < BUILDING_POOL.pairs; i++) {
      const z = BUILDING_POOL.startZ - i * BUILDING_POOL.spacing;
      this.spawnSlot(-1, z, i % this.models.length);
      this.spawnSlot(1, z - BUILDING_POOL.spacing * 0.35, (i + 3) % this.models.length);
    }
  }

  private spawnSlot(side: -1 | 1, z: number, modelIndex: number): void {
    const object = this.acquire(modelIndex);
    const slot: LiveBuilding = { side, z, modelIndex, object };
    this.place(slot);
    this.root.add(object);
    this.live.push(slot);
  }

  private acquire(modelIndex: number): THREE.Object3D {
    const pool = this.pools[modelIndex];
    const object = pool ? pool.acquire() : createProceduralStreetHouse(modelIndex);
    object.visible = true;
    return object;
  }

  private releaseSlot(slot: LiveBuilding): void {
    this.root.remove(slot.object);
    const pool = this.pools[slot.object.userData.modelIndex as number];
    if (pool) pool.release(slot.object);
  }

  private place(slot: LiveBuilding): void {
    const model = this.models[slot.modelIndex];
    slot.object.position.set(buildingSideX(slot.side), 0, slot.z);
    slot.object.rotation.y = buildingYawForSide(slot.side, model?.facadeAlongZ ?? true);
  }

  private seedAllFallback(): void {
    this.models = [];
    this.fallbackCount = BUILDING_POOL.pairs * 2;
    this.clearLive();
    for (let i = 0; i < BUILDING_POOL.pairs; i++) {
      const z = BUILDING_POOL.startZ - i * BUILDING_POOL.spacing;
      this.spawnFallback(-1, z, i);
      this.spawnFallback(1, z - 4, i + 3);
    }
    this.loaded = true;
    this.progress = {
      loaded: 6,
      total: 6,
      failed: 6,
      currentFile: null,
      ratio: 1,
      done: true,
      usingFallback: true,
    };
  }

  private spawnFallback(side: -1 | 1, z: number, variant: number): void {
    const object = createProceduralStreetHouse(variant);
    const slot: LiveBuilding = { side, z, modelIndex: 0, object };
    slot.object.position.set(buildingSideX(side), 0, z);
    slot.object.rotation.y = buildingYawForSide(side, true);
    this.root.add(object);
    this.live.push(slot);
  }

  private clearLive(): void {
    for (const slot of this.live) this.root.remove(slot.object);
    this.live.length = 0;
  }
}
