import { BLE_STALE_MS, POWER_SMOOTH_TAU_SEC } from '../config/constants';
import { computeFtpRatio } from './ftpAnchor';
import { FitnessSimulator } from './FitnessSimulator';
import { PowerResponseModel } from './PowerResponse';
import { classifyPowerZone, type PowerZoneId } from './powerZones';
import { SprintDetector } from './SprintDetector';

export type PowerSourceKind = 'simulation' | 'ftms' | 'cycling-power';

export interface PowerSample {
  powerWatts: number;
  cadenceRpm?: number;
  speedKmh?: number;
  heartRateBpm?: number;
  timestamp: number;
  source: PowerSourceKind;
}

export interface PowerSnapshot {
  powerWatts: number;
  delayedWatts: number;
  smoothedWatts: number;
  ftpWatts: number;
  ftpRatio: number;
  cadenceRpm: number;
  displaySpeedKmh: number;
  source: PowerSourceKind;
  bleLive: boolean;
  stale: boolean;
  bleLost: boolean;
  zoneId: PowerZoneId;
  zoneName: string;
  sprinting: boolean;
}

export class PowerSource {
  readonly simulator = new FitnessSimulator();
  readonly response = new PowerResponseModel(this.simulator.targetWatts, 0.08, POWER_SMOOTH_TAU_SEC);
  readonly sprint = new SprintDetector();
  private bleSample: PowerSample | null = null;
  private lastBleAt = 0;
  private bleLost = false;
  private lastSnapshot: PowerSnapshot | null = null;

  setFtp(ftpWatts: number): void {
    this.simulator.setFtp(ftpWatts);
  }

  ingestBle(sample: PowerSample): void {
    this.bleSample = sample;
    this.lastBleAt = sample.timestamp;
    this.bleLost = false;
  }

  clearBle(): void {
    this.bleSample = null;
    this.lastBleAt = 0;
  }

  /** 意外斷線：立刻回退模擬，並讓 HUD 顯示中斷。 */
  markBleLost(): void {
    this.clearBle();
    this.bleLost = true;
  }

  isBleFresh(now = Date.now()): boolean {
    return this.bleSample !== null && now - this.lastBleAt <= BLE_STALE_MS;
  }

  update(dt: number, now = Date.now()): PowerSnapshot {
    const bleLive = this.isBleFresh(now);
    const stale = this.bleSample !== null && !bleLive;
    const rawWatts = bleLive && this.bleSample ? this.bleSample.powerWatts : this.simulator.targetWatts;
    const source: PowerSourceKind = bleLive && this.bleSample ? this.bleSample.source : 'simulation';
    if (dt <= 0 && this.lastSnapshot) {
      return {
        ...this.lastSnapshot,
        powerWatts: rawWatts,
        source,
        bleLive,
        stale,
        bleLost: this.bleLost && !bleLive,
        ftpWatts: this.simulator.ftpWatts,
      };
    }
    const curve = this.response.update(dt, rawWatts);

    const ftpWatts = this.simulator.ftpWatts;
    const ftpRatio = computeFtpRatio(curve.smoothedWatts, ftpWatts);
    const zone = classifyPowerZone(ftpRatio);
    const sprint = this.sprint.update(dt, curve.smoothedWatts, ftpWatts);
    const cadenceRpm =
      bleLive && this.bleSample?.cadenceRpm !== undefined
        ? this.bleSample.cadenceRpm
        : this.simulator.snapshot().cadenceRpm;

    this.lastSnapshot = {
      powerWatts: rawWatts,
      delayedWatts: curve.delayedWatts,
      smoothedWatts: curve.smoothedWatts,
      ftpWatts,
      ftpRatio,
      cadenceRpm,
      displaySpeedKmh: ftpRatio * 36,
      source,
      bleLive,
      stale,
      bleLost: this.bleLost && !bleLive,
      zoneId: zone.id,
      zoneName: zone.name,
      sprinting: sprint.sprinting,
    };
    return this.lastSnapshot;
  }
}
