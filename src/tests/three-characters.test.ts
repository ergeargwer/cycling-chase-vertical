import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import {
  CHARACTER_KEYS,
  CHARACTER_SPECS,
  CharacterModelStore,
  characterBandColor,
  characterModelUrl,
  createCrowdModelView,
  createRiderModelView,
  prepareCharacter,
  scaleForHeight,
  type CharacterKey,
} from '../three/characterModels';

function fakeScene(height = 2): THREE.Object3D {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, height, 0.6));
  mesh.position.y = height / 2;
  const group = new THREE.Group();
  group.add(mesh);
  return group;
}

describe('角色 GLB 目錄', () => {
  it('五件背面模型齊全，URL 指向 assets/characters', () => {
    expect(CHARACTER_KEYS).toHaveLength(5);
    for (const key of CHARACTER_KEYS) {
      expect(CHARACTER_SPECS[key].file).toMatch(/-back\.glb$/);
      expect(characterModelUrl(CHARACTER_SPECS[key].file)).toBe(
        `./assets/characters/${CHARACTER_SPECS[key].file}`,
      );
      expect(CHARACTER_SPECS[key].targetHeight).toBeGreaterThan(1.4);
    }
    // 騎士與盒體 placeholder 同高，換裝不跳尺寸。
    expect(CHARACTER_SPECS.rider.targetHeight).toBeCloseTo(1.85, 6);
  });

  it('人物高對齊縮放，異常尺寸回退 1', () => {
    expect(scaleForHeight(1.903, 1.85)).toBeCloseTo(1.85 / 1.903, 8);
    expect(scaleForHeight(0, 1.85)).toBe(1);
    expect(scaleForHeight(Number.NaN, 1.85)).toBe(1);
  });
});

describe('灰模 flat 分帶上色', () => {
  it('騎士紅、香燈腳橘粉、神轎粉紅黃', () => {
    expect(characterBandColor('rider', 0.5, 0.8, 0.5)).toBe(0xd92b2b);
    expect(characterBandColor('rider', 0.5, 0.1, 0.5)).toBe(0x1c1c22);
    expect(characterBandColor('pilgrim', 0.5, 0.9, 0.5)).toBe(0xf2762e);
    expect(characterBandColor('pilgrim', 0.5, 0.6, 0.5)).toBe(0xf2a7c3);
    expect(characterBandColor('palanquin', 0.5, 0.85, 0.5)).toBe(0xf27bb5);
    expect(characterBandColor('palanquin', 0.5, 0.5, 0.5)).toBe(0xf2c14e);
  });

  it('路跑藍白條紋交替，集團依排次多色', () => {
    const stripes = [0.1, 0.35, 0.6, 0.85].map((nx) =>
      characterBandColor('marathon', nx, 0.5, 0.5),
    );
    expect(stripes).toEqual([0x2563eb, 0xf8fafc, 0x2563eb, 0xf8fafc]);
    const rows = [0.05, 0.25, 0.45, 0.65, 0.85].map((nz) =>
      characterBandColor('peloton', 0.5, 0.6, nz),
    );
    expect(new Set(rows).size).toBe(5);
    expect(characterBandColor('peloton', 0.5, 0.05, 0.5)).toBe(0x1c1c22);
  });
});

describe('prepareCharacter', () => {
  it('落地、置中、Y 轉 π、縮放到 targetHeight、寫入頂點色', () => {
    const prototype = prepareCharacter(fakeScene(2), 'rider');
    const box = new THREE.Box3().setFromObject(prototype);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    expect(size.y).toBeCloseTo(CHARACTER_SPECS.rider.targetHeight, 5);
    expect(box.min.y).toBeCloseTo(0, 5);
    expect(center.x).toBeCloseTo(0, 5);
    expect(center.z).toBeCloseTo(0, 5);
    const turned = prototype.children[0]!;
    expect(turned.rotation.y).toBeCloseTo(Math.PI, 8);

    let mesh: THREE.Mesh | null = null;
    prototype.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) mesh = child as THREE.Mesh;
    });
    expect(mesh).not.toBeNull();
    const geometry = mesh!.geometry as THREE.BufferGeometry;
    expect(geometry.attributes.color?.count).toBe(geometry.attributes.position!.count);
    const material = mesh!.material as THREE.MeshStandardMaterial;
    expect(material.vertexColors).toBe(true);
    expect(material.flatShading).toBe(true);
  });
});

describe('角色 view 動態', () => {
  it('騎士踏頻驅動 bobbing 與擺車，停踏收斂', () => {
    const view = createRiderModelView(prepareCharacter(fakeScene(), 'rider'));
    const inner = view.root.children[0]!;
    view.update(0.25, 60);
    expect(Math.abs(inner.rotation.z)).toBeGreaterThan(0);
    const y = inner.position.y;
    view.update(0.25, 60);
    expect(inner.position.y).not.toBeCloseTo(y, 6);
    view.update(0.1, 0);
    expect(inner.position.y).toBe(0);
    expect(inner.rotation.z).toBe(0);
  });

  it('繞境兩件組成（香燈腳前、神轎後），缺一件仍可上場', () => {
    const both = createCrowdModelView('baishatun', {
      pilgrim: prepareCharacter(fakeScene(), 'pilgrim'),
      palanquin: prepareCharacter(fakeScene(), 'palanquin'),
    })!;
    expect(both.root.children).toHaveLength(2);
    expect(both.root.children[0]!.position.z).toBeLessThan(both.root.children[1]!.position.z);
    both.update(1.3, false);
    expect(Math.abs(both.root.children[0]!.rotation.z)).toBeGreaterThan(0);
    both.update(1.3, true);
    expect(both.root.children[0]!.rotation.z).toBe(0);

    const pilgrimOnly = createCrowdModelView('baishatun', {
      pilgrim: prepareCharacter(fakeScene(), 'pilgrim'),
    })!;
    expect(pilgrimOnly.root.children).toHaveLength(1);
    expect(pilgrimOnly.root.children[0]!.position.z).toBe(0);
    expect(createCrowdModelView('baishatun', {})).toBeNull();
  });

  it('路跑騰空、集團蛇行，reduceMotion 全靜止', () => {
    const marathon = createCrowdModelView('marathon', {
      marathon: prepareCharacter(fakeScene(), 'marathon'),
    })!;
    let maxY = 0;
    for (let t = 0; t < 2; t += 0.05) {
      marathon.update(t, false);
      maxY = Math.max(maxY, marathon.root.children[0]!.position.y);
    }
    expect(maxY).toBeGreaterThan(0.03);
    expect(maxY).toBeLessThan(0.2);
    marathon.update(0.4, true);
    expect(marathon.root.children[0]!.position.y).toBe(0);

    const peloton = createCrowdModelView('peloton', {
      peloton: prepareCharacter(fakeScene(), 'peloton'),
    })!;
    peloton.update(2.8, false);
    expect(Math.abs(peloton.root.children[0]!.position.x)).toBeGreaterThan(0.05);
    peloton.update(2.8, true);
    expect(peloton.root.children[0]!.position.x).toBe(0);
  });
});

describe('CharacterModelStore 載入與 fallback', () => {
  it('逐件載入，失敗件別記錄且不影響其他件', async () => {
    const store = new CharacterModelStore(async (_url, key: CharacterKey) => {
      if (key === 'peloton') throw new Error('404');
      return fakeScene();
    });
    await store.load();
    expect(store.loaded).toBe(true);
    expect(store.loadedCount).toBe(4);
    expect(store.failed).toEqual(['peloton']);
    expect(store.createRiderView()).not.toBeNull();
    expect(store.createCrowdView('baishatun')).not.toBeNull();
    expect(store.createCrowdView('marathon')).not.toBeNull();
    // 集團失敗 → null，ThreeRide 改用盒體 placeholder。
    expect(store.createCrowdView('peloton')).toBeNull();
  });

  it('全部失敗時所有 view 皆 null（全盒體 fallback）', async () => {
    const store = new CharacterModelStore(async () => {
      throw new Error('offline');
    });
    await store.load();
    expect(store.loadedCount).toBe(0);
    expect(store.failed).toHaveLength(5);
    expect(store.createRiderView()).toBeNull();
    expect(store.createCrowdView('marathon')).toBeNull();
  });
});
