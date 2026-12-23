import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { IntervalEngine } from '../training/IntervalEngine';
import {
  fovForSpeed,
  overtakeShakeSpec,
  shakeOffset,
  speedLineCount3d,
} from '../three/cameraJuice';
import { createChaseCamera, placeChaseCamera } from '../three/chaseCamera';
import { baishatunSway, crowdMemberPose, marathonBounce, pelotonRotate } from '../three/crowdMotion';
import { DAY_CYCLE_SEC, READABILITY_FLOORS, rideDayCycle, zenithLuma } from '../three/dayCycle';
import { gradeToPitchRad, pitchedForward, pitchedRoadY } from '../three/gradeVisual';
import { formatThreeWorkoutHud } from '../three/workoutHud';

describe('3D 課表 HUD', () => {
  it('自由騎不顯示目標帶', () => {
    const hud = formatThreeWorkoutHud(new IntervalEngine().snapshot(), 200);
    expect(hud.active).toBe(false);
    expect(hud.lines.join('')).toContain('自由騎');
  });

  it('進行中顯示目標功率帶、倒數與達成率', () => {
    const engine = new IntervalEngine();
    engine.start('sweet-spot');
    for (let i = 0; i < 20; i++) engine.update(0.1, 0.55, 200);
    const snap = engine.snapshot(0.55, 200);
    const hud = formatThreeWorkoutHud(snap, 200);
    const text = hud.lines.join('\n');
    expect(hud.active).toBe(true);
    expect(text).toContain('目標');
    expect(text).toContain('50–65% FTP');
    expect(text).toContain('100–130 W');
    expect(text).toContain('倒數');
    expect(text).toContain('達成');
    expect(hud.inBand).toBe(true);
  });
});

describe('3D 人群動態', () => {
  const bases = [
    { x: 0, z: 0 },
    { x: -0.45, z: 0.7 },
    { x: 0.45, z: 0.7 },
    { x: 0, z: 1.4 },
  ];

  it('繞境隊伍左右擺動，路跑會騰空', () => {
    const a = baishatunSway(0.2, 0, { x: 0, z: 0 });
    const b = baishatunSway(0.9, 0, { x: 0, z: 0 });
    expect(a.x).not.toBeCloseTo(b.x, 3);
    expect(Math.abs(a.rotZ) + Math.abs(b.rotZ)).toBeGreaterThan(0);

    let peak = 0;
    for (let t = 0; t < 1.2; t += 0.05) {
      peak = Math.max(peak, marathonBounce(t, 0, { x: 0, z: 0 }).y);
    }
    expect(peak).toBeGreaterThan(0.18);
  });

  it('集團成員會輪替槽位；減少動態則停在基準點', () => {
    const t0 = pelotonRotate(0, 0, bases);
    const t1 = pelotonRotate(1.4, 0, bases);
    expect(Math.hypot(t1.x - t0.x, t1.z - t0.z)).toBeGreaterThan(0.15);

    const frozen = crowdMemberPose('marathon', 0.4, 0, bases, true);
    expect(frozen.y).toBe(0);
    expect(frozen.x).toBe(bases[0]!.x);
  });
});

describe('3D 日夜與坡度', () => {
  it('開局夕陽，之後進入夜晚且天頂變暗', () => {
    const start = rideDayCycle(0);
    const night = rideDayCycle(200);
    expect(start.phase).toBe('sunset');
    expect(night.phase).toBe('night');
    expect(zenithLuma(night)).toBeLessThan(zenithLuma(start));
    expect(night.lampBoost).toBeGreaterThan(start.lampBoost);
  });

  it('全進程光照不低於可讀性下限（暮色/夜晚道路不全黑）', () => {
    for (let t = 0; t < DAY_CYCLE_SEC; t += 5) {
      const look = rideDayCycle(t);
      expect(look.sunIntensity).toBeGreaterThanOrEqual(0.55);
      expect(look.hemiIntensity).toBeGreaterThanOrEqual(0.65);
      expect(look.fillIntensity).toBeGreaterThanOrEqual(0.4);
      expect(look.exposure).toBeGreaterThanOrEqual(1.1);
      expect(look.fogNear).toBeGreaterThanOrEqual(READABILITY_FLOORS.fogNear);
      expect(look.fogFar).toBeGreaterThanOrEqual(READABILITY_FLOORS.fogFar);
    }
    // 暗階段靠曝光補償，日間曝光最低，避免整體過曝洗白。
    expect(rideDayCycle(200).exposure).toBeGreaterThan(rideDayCycle(380).exposure);
  });

  it('上坡時前方路面升高，下坡則下降', () => {
    const up = gradeToPitchRad(8);
    const down = gradeToPitchRad(-4);
    expect(up).toBeGreaterThan(0);
    expect(down).toBeLessThan(0);
    expect(pitchedRoadY(-10, up)).toBeGreaterThan(0);
    expect(pitchedRoadY(-10, down)).toBeLessThan(0);
    expect(pitchedRoadY(-10, 0)).toBe(0);
    expect(pitchedForward(up).y).toBeGreaterThan(0);
    expect(pitchedForward(up).z).toBeLessThan(0);
  });

  it('上坡時後追鏡頭仍在騎士後方，並略朝前上方', () => {
    const camera = createChaseCamera(540 / 960);
    placeChaseCamera(camera, { x: 0, y: 0, z: 0 }, 0);
    const flat = new THREE.Vector3();
    camera.getWorldDirection(flat);

    placeChaseCamera(camera, { x: 0, y: 0, z: 0 }, gradeToPitchRad(8) * 0.28);
    const climb = new THREE.Vector3();
    camera.getWorldDirection(climb);
    expect(climb.y).toBeGreaterThan(flat.y);
    expect(camera.position.z).toBeGreaterThan(0);
    expect(climb.z).toBeLessThan(0);
  });
});

describe('3D 相機 juice', () => {
  it('速度愈高 FOV 愈大，衝刺再加大', () => {
    expect(fovForSpeed(32, false)).toBeGreaterThan(fovForSpeed(18, false));
    expect(fovForSpeed(32, true)).toBeGreaterThan(fovForSpeed(32, false));
  });

  it('超越震動會衰減，減少動態或關閉震動則不觸發', () => {
    const spec = overtakeShakeSpec('medium', false, true, 'full');
    expect(spec).not.toBeNull();
    const early = shakeOffset(10, spec!.durationMs, spec!.amplitude);
    const late = shakeOffset(spec!.durationMs - 5, spec!.durationMs, spec!.amplitude);
    expect(Math.hypot(early.x, early.y)).toBeGreaterThan(Math.hypot(late.x, late.y));
    expect(shakeOffset(spec!.durationMs + 1, spec!.durationMs, spec!.amplitude)).toEqual({ x: 0, y: 0 });
    expect(overtakeShakeSpec('off', false, true, 'full')).toBeNull();
    expect(overtakeShakeSpec('medium', true, true, 'full')).toBeNull();
  });

  it('衝刺速度線受 juice 預算與減少動態限制', () => {
    expect(speedLineCount3d('full', false, true, true, 34)).toBeGreaterThan(0);
    expect(speedLineCount3d('minimal', false, true, true, 34)).toBe(0);
    expect(speedLineCount3d('full', true, true, true, 34)).toBe(0);
    expect(speedLineCount3d('full', false, true, false, 18)).toBe(0);
  });
});
