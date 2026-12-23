import { encodeSetTargetPower, type FtmsCommand } from '../ble/ftmsControlPoint';
import { ergWattsForGrade } from '../routes/gradePhysics';
import type { TrainerMode } from './IntervalEngine';

export interface ErgSink {
  setSimWatts(watts: number): void;
  sendBleTargetPower?(watts: number): boolean;
}

export interface ErgTickResult {
  mode: TrainerMode;
  appliedWatts: number | null;
  bleCommand: FtmsCommand | null;
  bleReserved: boolean;
}

/**
 * ERG：把目標瓦數寫進模擬器，並預留 FTMS Set Target Power。
 * 自由模式：不改選手功率，只讓課表顯示目標帶。
 * BLE 指令即使當下沒有控制點，仍組出 payload 供測試與之後硬體接上。
 */
export class ErgController {
  mode: TrainerMode = 'free';
  lastTargetWatts: number | null = null;
  lastBleCommand: FtmsCommand | null = null;
  private lastSentAt = Number.NEGATIVE_INFINITY;

  setMode(mode: TrainerMode): void {
    this.mode = mode;
    if (mode === 'free') this.lastTargetWatts = null;
  }

  tick(opts: {
    nowMs: number;
    targetWatts: number;
    workoutActive: boolean;
    bleHasControlPoint: boolean;
    sink: ErgSink;
    minIntervalMs?: number;
    gradePct?: number;
    gradeMode?: boolean;
  }): ErgTickResult {
    if (this.mode !== 'erg' || !opts.workoutActive) {
      return { mode: this.mode, appliedWatts: null, bleCommand: null, bleReserved: false };
    }
    const graded = ergWattsForGrade(opts.targetWatts, opts.gradePct ?? 0, Boolean(opts.gradeMode));
    const watts = Math.max(0, Math.round(graded));
    const interval = opts.minIntervalMs ?? 900;
    const changed = this.lastTargetWatts !== watts;
    if (!changed && opts.nowMs - this.lastSentAt < interval) {
      return {
        mode: 'erg',
        appliedWatts: watts,
        bleCommand: this.lastBleCommand,
        bleReserved: true,
      };
    }

    opts.sink.setSimWatts(watts);
    const cmd = encodeSetTargetPower(watts);
    this.lastBleCommand = cmd;
    this.lastTargetWatts = watts;
    this.lastSentAt = opts.nowMs;
    if (opts.bleHasControlPoint) {
      opts.sink.sendBleTargetPower?.(watts);
    }
    return { mode: 'erg', appliedWatts: watts, bleCommand: cmd, bleReserved: true };
  }
}
