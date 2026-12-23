import { describe, expect, it } from 'vitest';
import { parseCyclingPowerMeasurement, parseFtmsControlPointResponse, parseIndoorBikeData } from '../ble/parsers';

function view(bytes: number[]): DataView {
  return new DataView(Uint8Array.from(bytes).buffer);
}

describe('BLE parsers', () => {
  it('Indoor Bike Data：bit0=0 時速度存在，並讀出功率', () => {
    // flags: speed present (bit0=0), cadence bit2, power bit6 → 0x0044
    // speed 2500 = 25.00 km/h, cadence 180 = 90 rpm, power 200 W
    const data = view([0x44, 0x00, 0xc4, 0x09, 0xb4, 0x00, 0xc8, 0x00]);
    const parsed = parseIndoorBikeData(data);
    expect(parsed).not.toBeNull();
    expect(parsed!.instantaneousSpeedKmh).toBeCloseTo(25, 5);
    expect(parsed!.instantaneousCadenceRpm).toBeCloseTo(90, 5);
    expect(parsed!.instantaneousPowerWatts).toBe(200);
  });

  it('Indoor Bike Data：bit0=1 時速度缺席', () => {
    const data = view([0x41, 0x00, 0xc8, 0x00]);
    const parsed = parseIndoorBikeData(data);
    expect(parsed!.instantaneousSpeedKmh).toBeUndefined();
    expect(parsed!.instantaneousPowerWatts).toBe(200);
  });

  it('Cycling Power 讀出瞬時功率', () => {
    const parsed = parseCyclingPowerMeasurement(view([0x00, 0x00, 0xfa, 0x00]));
    expect(parsed!.instantaneousPowerWatts).toBe(250);
  });

  it('FTMS Control Point 回應', () => {
    const ok = parseFtmsControlPointResponse(view([0x80, 0x00, 0x01]));
    expect(ok).toEqual({ requestOpcode: 0x00, resultCode: 0x01, success: true });
  });
});
