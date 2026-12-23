import { DEFAULT_FTP_WATTS } from '../config/constants';
import { wattsFromRatio } from './ftpAnchor';

export class FitnessSimulator {
  ftpWatts = DEFAULT_FTP_WATTS;
  targetWatts = wattsFromRatio(0.55, DEFAULT_FTP_WATTS);

  setFtp(ftpWatts: number): void {
    this.ftpWatts = Math.min(500, Math.max(80, ftpWatts));
    this.targetWatts = Math.min(this.targetWatts, this.ftpWatts * 2);
  }

  setWatts(watts: number): void {
    this.targetWatts = Math.min(this.ftpWatts * 2, Math.max(0, watts));
  }

  setRatio(ratio: number): void {
    this.setWatts(ratio * this.ftpWatts);
  }

  nudgeWatts(delta: number): void {
    this.setWatts(this.targetWatts + delta);
  }

  snapshot(): { powerWatts: number; cadenceRpm: number; ftpWatts: number } {
    return {
      powerWatts: this.targetWatts,
      cadenceRpm: this.targetWatts <= 1 ? 0 : Math.round(58 + (this.targetWatts / this.ftpWatts) * 42),
      ftpWatts: this.ftpWatts,
    };
  }
}
