import * as THREE from 'three';
import { rideDayCycle, type DayCycleLook } from './dayCycle';

const SKY_VERT = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const SKY_FRAG = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uMid;
uniform vec3 uHorizon;
uniform vec3 uGround;
varying vec3 vWorld;
void main() {
  float h = normalize(vWorld).y;
  vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.22, h));
  col = mix(col, uZenith, smoothstep(0.18, 0.78, h));
  col = mix(uGround, col, smoothstep(-0.18, 0.02, h));
  gl_FragColor = vec4(col, 1.0);
}
`;

export interface SkyRig {
  sky: THREE.Mesh;
  sun: THREE.DirectionalLight;
  hemi: THREE.HemisphereLight;
  fill: THREE.DirectionalLight;
}

export function createSunsetSky(): THREE.Mesh {
  const look = rideDayCycle(0);
  const geo = new THREE.SphereGeometry(160, 24, 16);
  const mat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: {
      uZenith: { value: new THREE.Vector3(...look.zenith) },
      uMid: { value: new THREE.Vector3(...look.mid) },
      uHorizon: { value: new THREE.Vector3(...look.horizon) },
      uGround: { value: new THREE.Vector3(...look.ground) },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sunset-sky';
  mesh.frustumCulled = false;
  return mesh;
}

export function createSunsetLights(scene: THREE.Scene): SkyRig {
  const look = rideDayCycle(0);
  const hemi = new THREE.HemisphereLight(look.hemiSky, look.hemiGround, look.hemiIntensity);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(look.sunColor, look.sunIntensity);
  sun.position.set(-18, 14, 8);
  sun.castShadow = false;
  scene.add(sun);
  scene.add(sun.target);

  const fill = new THREE.DirectionalLight(look.fillColor, look.fillIntensity);
  // 鏡頭側補光（+Z 為騎士後方）：打亮騎士/人群朝向鏡頭的背部，避免暮色成剪影。
  fill.position.set(10, 7, 14);
  scene.add(fill);

  return { sky: createSunsetSky(), sun, hemi, fill };
}

export function applySunsetFog(scene: THREE.Scene): void {
  const look = rideDayCycle(0);
  scene.fog = new THREE.Fog(look.fog, look.fogNear, look.fogFar);
  scene.background = new THREE.Color(look.fog);
}

export function applyDayCycleLook(
  scene: THREE.Scene,
  rig: SkyRig,
  look: DayCycleLook,
  renderer?: THREE.WebGLRenderer,
): void {
  if (renderer) renderer.toneMappingExposure = look.exposure;
  const mat = rig.sky.material as THREE.ShaderMaterial;
  (mat.uniforms.uZenith!.value as THREE.Vector3).set(...look.zenith);
  (mat.uniforms.uMid!.value as THREE.Vector3).set(...look.mid);
  (mat.uniforms.uHorizon!.value as THREE.Vector3).set(...look.horizon);
  (mat.uniforms.uGround!.value as THREE.Vector3).set(...look.ground);

  rig.sun.color.setHex(look.sunColor);
  rig.sun.intensity = look.sunIntensity;
  rig.hemi.color.setHex(look.hemiSky);
  rig.hemi.groundColor.setHex(look.hemiGround);
  rig.hemi.intensity = look.hemiIntensity;
  rig.fill.color.setHex(look.fillColor);
  rig.fill.intensity = look.fillIntensity;

  if (scene.fog instanceof THREE.Fog) {
    scene.fog.color.setHex(look.fog);
    scene.fog.near = look.fogNear;
    scene.fog.far = look.fogFar;
  }
  if (scene.background instanceof THREE.Color) {
    scene.background.setHex(look.fog);
  }
}
