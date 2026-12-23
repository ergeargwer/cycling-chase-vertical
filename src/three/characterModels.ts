import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import type { CrowdKind } from '../config/crowds';
import { crowdMemberPose } from './crowdMotion';
import type { CrowdPlaceholder } from './crowdPlaceholder';
import type { RiderPlaceholder } from './riderPlaceholder';

/**
 * 背面角色 GLB（Banana v3 定裝圖 → Meshy image-to-3d，灰模無貼圖）。
 * 每件是整組場景的單一 mesh：以頂點色分帶做 flat material 上色，
 * 縮放以人物高對齊（targetHeight），模型正面朝 +Z，載入後 Y 轉 π 背面朝鏡頭。
 * 載入失敗的件別保留盒體 placeholder（見 ThreeRide fallback）。
 */

export type CharacterKey = 'rider' | 'pilgrim' | 'palanquin' | 'marathon' | 'peloton';

export interface CharacterSpec {
  file: string;
  label: string;
  /** 世界高度（公尺級）：以人物高對齊，騎士與盒體 placeholder 同高 1.85。 */
  targetHeight: number;
}

export const CHARACTER_SPECS: Record<CharacterKey, CharacterSpec> = {
  rider: { file: '01-rider-back.glb', label: '騎士', targetHeight: 1.85 },
  pilgrim: { file: '02-pilgrim-back.glb', label: '香燈腳', targetHeight: 2.0 },
  palanquin: { file: '03-palanquin-back.glb', label: '轎班神轎', targetHeight: 2.3 },
  marathon: { file: '04-marathon-back.glb', label: '路跑人群', targetHeight: 2.1 },
  peloton: { file: '05-peloton-back.glb', label: '單車集團', targetHeight: 1.6 },
};

export const CHARACTER_KEYS = Object.keys(CHARACTER_SPECS) as CharacterKey[];

export function characterModelUrl(file: string, base = './assets/characters/'): string {
  const prefix = base.endsWith('/') ? base : `${base}/`;
  return `${prefix}${file}`;
}

export function scaleForHeight(sizeY: number, targetHeight: number): number {
  if (!Number.isFinite(sizeY) || sizeY <= 0) return 1;
  return targetHeight / sizeY;
}

const PELOTON_COLORS = [0xd92b2b, 0x2563eb, 0x16a34a, 0xf2c14e, 0x9333ea] as const;

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

/**
 * 灰模分帶上色：nx/ny/nz 為模型自身包圍盒正規化座標（0..1，ny=0 為地面）。
 * 高度帶對應帽/衣/腿/車輪；路跑以 X 條紋分藍白、集團以 Z 排次分多色。
 */
export function characterBandColor(
  key: CharacterKey,
  nx: number,
  ny: number,
  nz: number,
): number {
  const x = clamp01(nx);
  const y = clamp01(ny);
  const z = clamp01(nz);
  switch (key) {
    case 'rider':
      if (y >= 0.55) return 0xd92b2b; // 紅車衣/安全帽
      if (y >= 0.35) return 0x27324a; // 深藍車褲/腿
      return 0x1c1c22; // 車架/輪組
    case 'pilgrim':
      if (y >= 0.78) return 0xf2762e; // 橘帽
      if (y >= 0.42) return 0xf2a7c3; // 粉紅上身/蝴蝶結
      return 0x8a5a44; // 下身
    case 'palanquin':
      if (y >= 0.66) return 0xf27bb5; // 粉紅轎頂
      if (y >= 0.34) return 0xf2c14e; // 黃制服轎班
      return 0x6e4f3a; // 轎身/腿
    case 'marathon':
      if (y >= 0.9) return 0x7dd3fc; // 配速氣球
      if (y < 0.16) return 0x334155; // 鞋/下肢
      return Math.floor(x * 4) % 2 === 0 ? 0x2563eb : 0xf8fafc; // 藍白條紋
    case 'peloton':
      if (y < 0.22) return 0x1c1c22; // 車輪
      return PELOTON_COLORS[Math.floor(z * PELOTON_COLORS.length) % PELOTON_COLORS.length]!;
  }
}

const materialCache = new Map<CharacterKey, THREE.MeshStandardMaterial>();

function characterMaterial(key: CharacterKey): THREE.MeshStandardMaterial {
  let material = materialCache.get(key);
  if (!material) {
    material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.65,
      metalness: 0,
      flatShading: true,
    });
    materialCache.set(key, material);
  }
  return material;
}

/** 依幾何包圍盒正規化座標寫入頂點色（克隆共用幾何，只寫一次）。 */
export function paintVertexColors(geometry: THREE.BufferGeometry, key: CharacterKey): void {
  const position = geometry.attributes.position;
  if (!position) return;
  geometry.computeBoundingBox();
  const box = geometry.boundingBox!;
  const size = box.getSize(new THREE.Vector3());
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const nx = size.x > 0 ? (position.getX(i) - box.min.x) / size.x : 0.5;
    const ny = size.y > 0 ? (position.getY(i) - box.min.y) / size.y : 0.5;
    const nz = size.z > 0 ? (position.getZ(i) - box.min.z) / size.z : 0.5;
    color.setHex(characterBandColor(key, nx, ny, nz));
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/**
 * 把載入的場景整理成 prototype：置中 X/Z、落地 Y=0、Y 轉 π 背面朝鏡頭、
 * 等比縮放到 targetHeight、上 flat 頂點色材質。之後 clone 使用。
 */
export function prepareCharacter(scene: THREE.Object3D, key: CharacterKey): THREE.Object3D {
  const spec = CHARACTER_SPECS[key];
  const box = new THREE.Box3().setFromObject(scene);
  const size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());

  scene.position.set(-center.x, -box.min.y, -center.z);
  const turned = new THREE.Group();
  turned.name = `character-${key}-turned`;
  turned.rotation.y = Math.PI;
  turned.add(scene);

  const wrap = new THREE.Group();
  wrap.name = `character-${key}`;
  wrap.scale.setScalar(scaleForHeight(size.y, spec.targetHeight));
  wrap.add(turned);

  const material = characterMaterial(key);
  wrap.traverse((child) => {
    child.frustumCulled = true;
    const mesh = child as THREE.Mesh;
    if (mesh.isMesh) {
      paintVertexColors(mesh.geometry as THREE.BufferGeometry, key);
      mesh.material = material;
    }
  });
  return wrap;
}

export type CharacterSceneLoader = (url: string, key: CharacterKey) => Promise<THREE.Object3D>;

async function createGltfLoader(): Promise<CharacterSceneLoader> {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  const decoder = MeshoptDecoder as { ready?: Promise<unknown> };
  if (decoder.ready) await decoder.ready;
  return async (url) => {
    const gltf = await loader.loadAsync(url);
    return gltf.scene;
  };
}

/** 騎士 GLB view：踏頻驅動 bobbing＋左右擺車，與盒體版同一介面。 */
export function createRiderModelView(prototype: THREE.Object3D): RiderPlaceholder {
  const root = new THREE.Group();
  root.name = 'rider-model';
  const inner = prototype.clone(true);
  root.add(inner);
  let phase = 0;
  return {
    root,
    update(dt: number, cadenceRpm: number) {
      const rpm = Number.isFinite(cadenceRpm) ? Math.max(0, cadenceRpm) : 0;
      phase += (rpm / 60) * Math.PI * 2 * Math.max(0, dt);
      const amp = Math.min(1, rpm / 40);
      inner.position.y = Math.abs(Math.sin(phase)) * 0.035 * amp;
      inner.rotation.z = Math.sin(phase) * 0.045 * amp;
    },
  };
}

interface CrowdPart {
  object: THREE.Object3D;
  baseX: number;
  baseZ: number;
}

/**
 * 人群 GLB view：整組模型套用既有 crowdMotion（繞境擺動/路跑騰空/集團 bob），
 * 振幅依整組尺度收斂；繞境由香燈腳（前）＋神轎（後）兩件組成，缺一用一。
 */
export function createCrowdModelView(
  kind: CrowdKind,
  prototypes: Partial<Record<CharacterKey, THREE.Object3D>>,
): CrowdPlaceholder | null {
  const parts: CrowdPart[] = [];
  const add = (key: CharacterKey, baseX: number, baseZ: number) => {
    const prototype = prototypes[key];
    if (!prototype) return;
    const object = prototype.clone(true);
    object.position.set(baseX, 0, baseZ);
    parts.push({ object, baseX, baseZ });
  };
  if (kind === 'baishatun') {
    const both = Boolean(prototypes.pilgrim && prototypes.palanquin);
    add('pilgrim', 0, both ? -1.9 : 0);
    add('palanquin', 0, both ? 0.55 : 0);
  } else if (kind === 'marathon') {
    add('marathon', 0, 0);
  } else {
    add('peloton', 0, 0);
  }
  if (parts.length === 0) return null;

  const root = new THREE.Group();
  root.name = `crowd-model-${kind}`;
  for (const part of parts) root.add(part.object);
  const bases = parts.map((part) => ({ x: part.baseX, z: part.baseZ }));

  return {
    root,
    kind,
    update(timeSec: number, reduceMotion: boolean) {
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i]!;
        const pose = crowdMemberPose(kind, timeSec, i, bases, reduceMotion);
        if (kind === 'baishatun') {
          // 整組寬，擺動收斂避免隊伍橫掃車道。
          part.object.position.set(
            part.baseX + (pose.x - part.baseX) * 0.6,
            pose.y,
            pose.z,
          );
          part.object.rotation.z = pose.rotZ * 0.5;
        } else if (kind === 'marathon') {
          part.object.position.set(part.baseX, pose.y * 0.45, part.baseZ);
          part.object.rotation.z = reduceMotion ? 0 : Math.sin(timeSec * 7) * 0.02;
        } else {
          // 集團：bob＋緩慢蛇行換位＋傾角。
          const weave = reduceMotion ? 0 : Math.sin(timeSec * 0.55) * 0.18;
          part.object.position.set(part.baseX + weave, pose.y, part.baseZ);
          part.object.rotation.z = reduceMotion ? 0 : Math.cos(timeSec * 0.55) * 0.03;
        }
      }
    },
  };
}

export class CharacterModelStore {
  private readonly prototypes = new Map<CharacterKey, THREE.Object3D>();
  loaded = false;
  failed: CharacterKey[] = [];

  constructor(private readonly loadScene?: CharacterSceneLoader) {}

  has(key: CharacterKey): boolean {
    return this.prototypes.has(key);
  }

  get loadedCount(): number {
    return this.prototypes.size;
  }

  async load(): Promise<void> {
    let loadScene = this.loadScene;
    if (!loadScene) {
      try {
        loadScene = await createGltfLoader();
      } catch {
        this.failed = [...CHARACTER_KEYS];
        this.loaded = true;
        return;
      }
    }
    const results = await Promise.allSettled(
      CHARACTER_KEYS.map(async (key) => {
        const scene = await loadScene!(characterModelUrl(CHARACTER_SPECS[key].file), key);
        return { key, prototype: prepareCharacter(scene, key) };
      }),
    );
    this.failed = [];
    results.forEach((result, index) => {
      const key = CHARACTER_KEYS[index]!;
      if (result.status === 'fulfilled') this.prototypes.set(key, result.value.prototype);
      else this.failed.push(key);
    });
    this.loaded = true;
  }

  createRiderView(): RiderPlaceholder | null {
    const prototype = this.prototypes.get('rider');
    return prototype ? createRiderModelView(prototype) : null;
  }

  createCrowdView(kind: CrowdKind): CrowdPlaceholder | null {
    return createCrowdModelView(kind, {
      pilgrim: this.prototypes.get('pilgrim'),
      palanquin: this.prototypes.get('palanquin'),
      marathon: this.prototypes.get('marathon'),
      peloton: this.prototypes.get('peloton'),
    });
  }
}
