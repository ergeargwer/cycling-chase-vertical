import { describe, expect, it } from 'vitest';
import { encodeSetTargetPower } from '../ble/ftmsControlPoint';
import { ErgController } from '../training/ErgController';
import { IntervalEngine } from '../training/IntervalEngine';
import { WORKOUT_PLANS, getWorkout, isRatioInBand, workoutDurationSec } from '../training/workouts';

describe('間歇課表', () => {
  it('至少四組預設課表，且含甜蜜點、VO2 30/30、門檻 2x20', () => {
    expect(WORKOUT_PLANS.length).toBeGreaterThanOrEqual(4);
    const ids = WORKOUT_PLANS.map((p) => p.id);
    expect(ids).toContain('sweet-spot');
    expect(ids).toContain('vo2-30-30');
    expect(ids).toContain('threshold-2x20');
    expect(getWorkout('vo2-30-30').segments.some((s) => s.durationSec === 30 && s.lowRatio >= 1.15)).toBe(true);
  });

  it('目標帶內判定與達成率隨時間累積', () => {
    const engine = new IntervalEngine();
    engine.start('sweet-spot');
    const plan = getWorkout('sweet-spot');
    const warm = plan.segments[0]!;
    expect(isRatioInBand(0.55, warm)).toBe(true);
    expect(isRatioInBand(0.9, warm)).toBe(false);
    for (let i = 0; i < 50; i++) engine.update(0.1, 0.55, 200);
    const snap = engine.snapshot(0.55, 200);
    expect(snap.active).toBe(true);
    expect(snap.compliance).toBeGreaterThan(0.9);
    expect(snap.segmentName).toBe('暖身');
  });

  it('時間走完標記完成', () => {
    const engine = new IntervalEngine();
    engine.start('endurance-z2');
    const total = workoutDurationSec(getWorkout('endurance-z2'));
    engine.update(total + 1, 0.7, 200);
    expect(engine.completed).toBe(true);
    expect(engine.snapshot().progress).toBeCloseTo(1, 5);
  });
});

describe('ERG／自由模式', () => {
  it('自由模式不改模擬瓦數，也不視為已送 BLE', () => {
    const erg = new ErgController();
    erg.setMode('free');
    let sim = 110;
    const result = erg.tick({
      nowMs: 1000,
      targetWatts: 180,
      workoutActive: true,
      bleHasControlPoint: true,
      sink: { setSimWatts: (w) => { sim = w; } },
    });
    expect(result.appliedWatts).toBeNull();
    expect(sim).toBe(110);
  });

  it('ERG 寫入模擬器，並預留 Set Target Power payload', () => {
    const erg = new ErgController();
    erg.setMode('erg');
    let sim = 110;
    let bleWatts = 0;
    const result = erg.tick({
      nowMs: 1000,
      targetWatts: 176,
      workoutActive: true,
      bleHasControlPoint: true,
      sink: {
        setSimWatts: (w) => { sim = w; },
        sendBleTargetPower: (w) => {
          bleWatts = w;
          return true;
        },
      },
    });
    expect(sim).toBe(176);
    expect(bleWatts).toBe(176);
    expect(result.bleReserved).toBe(true);
    expect(Array.from(result.bleCommand!.payload)).toEqual(Array.from(encodeSetTargetPower(176).payload));
  });

  it('無控制點時仍組出 BLE 指令但不呼叫寫入', () => {
    const erg = new ErgController();
    erg.setMode('erg');
    let sent = false;
    const result = erg.tick({
      nowMs: 0,
      targetWatts: 150,
      workoutActive: true,
      bleHasControlPoint: false,
      sink: {
        setSimWatts: () => undefined,
        sendBleTargetPower: () => {
          sent = true;
          return false;
        },
      },
    });
    expect(sent).toBe(false);
    expect(result.bleCommand?.opcode).toBe(0x05);
  });
});
