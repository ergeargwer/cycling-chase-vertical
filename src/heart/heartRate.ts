/**
 * 心率：區間、模擬延遲、功率心率脫鉤。
 * 脫鉤採前後半段 Pw:HR；正值代表後半心率相對功率上升（有氧脫鉤／疲勞）。
 */

export type HeartRateZoneId = 'HR1' | 'HR2' | 'HR3' | 'HR4' | 'HR5';

export interface HeartRateZone {
  id: HeartRateZoneId;
  name: string;
  minRatio: number;
  maxRatio: number;
}

export const HEART_RATE_ZONES: readonly HeartRateZone[] = [
  { id: 'HR1', name: '恢復', minRatio: 0, maxRatio: 0.6 },
  { id: 'HR2', name: '有氧', minRatio: 0.6, maxRatio: 0.7 },
  { id: 'HR3', name: '節奏', minRatio: 0.7, maxRatio: 0.8 },
  { id: 'HR4', name: '閾值', minRatio: 0.8, maxRatio: 0.9 },
  { id: 'HR5', name: '最大', minRatio: 0.9, maxRatio: Number.POSITIVE_INFINITY },
] as const;

export const DEFAULT_MAX_HR = 190;
export const DEFAULT_REST_HR = 62;
export const HR_SIM_TAU_SEC = 18;
export const DECOUPLE_MIN_SEC = 8 * 60;

export function clampHr(bpm: number, fallback = 0): number {
  if (!Number.isFinite(bpm)) return fallback;
  return Math.min(230, Math.max(0, bpm));
}

export function classifyHeartRateZone(bpm: number, maxHr: number): HeartRateZone {
  const max = maxHr > 80 ? maxHr : DEFAULT_MAX_HR;
  const ratio = clampHr(bpm) / max;
  for (const zone of HEART_RATE_ZONES) {
    if (ratio >= zone.minRatio && ratio < zone.maxRatio) return zone;
  }
  return HEART_RATE_ZONES[HEART_RATE_ZONES.length - 1]!;
}

export function simulatedTargetHr(ftpRatio: number, restHr: number, maxHr: number): number {
  const rest = clampHr(restHr, DEFAULT_REST_HR);
  const max = Math.max(rest + 20, clampHr(maxHr, DEFAULT_MAX_HR));
  const effort = Math.min(1.15, Math.max(0, ftpRatio)) / 1.15;
  return rest + (max - rest) * effort;
}

export class HeartRateSource {
  maxHr = DEFAULT_MAX_HR;
  restHr = DEFAULT_REST_HR;
  liveBpm: number | null = null;
  lastLiveAt = 0;
  simulatedBpm = DEFAULT_REST_HR;
  source: 'ble-hr' | 'ftms' | 'simulated' = 'simulated';

  setProfile(maxHr: number, restHr: number): void {
    this.maxHr = Math.min(220, Math.max(120, Math.round(maxHr) || DEFAULT_MAX_HR));
    this.restHr = Math.min(this.maxHr - 20, Math.max(40, Math.round(restHr) || DEFAULT_REST_HR));
    if (this.simulatedBpm < this.restHr) this.simulatedBpm = this.restHr;
  }

  ingestLive(bpm: number, at: number, source: 'ble-hr' | 'ftms'): void {
    const v = clampHr(bpm);
    if (v < 30) return;
    this.liveBpm = v;
    this.lastLiveAt = at;
    this.source = source;
  }

  clearLive(): void {
    this.liveBpm = null;
    this.lastLiveAt = 0;
    this.source = 'simulated';
  }

  isLive(now = Date.now(), staleMs = 5000): boolean {
    return this.liveBpm !== null && now - this.lastLiveAt <= staleMs;
  }

  update(dt: number, ftpRatio: number, now = Date.now()): { bpm: number; zone: HeartRateZone; live: boolean } {
    const live = this.isLive(now);
    if (live && this.liveBpm !== null) {
      this.simulatedBpm = this.liveBpm;
      return { bpm: this.liveBpm, zone: classifyHeartRateZone(this.liveBpm, this.maxHr), live: true };
    }
    this.source = 'simulated';
    const target = simulatedTargetHr(ftpRatio, this.restHr, this.maxHr);
    const tau = HR_SIM_TAU_SEC;
    const alpha = dt <= 0 ? 0 : 1 - Math.exp(-dt / tau);
    this.simulatedBpm += (target - this.simulatedBpm) * alpha;
    const bpm = Math.round(this.simulatedBpm);
    return { bpm, zone: classifyHeartRateZone(bpm, this.maxHr), live: false };
  }
}

export interface DecoupleSample {
  t: number;
  watts: number;
  hr: number;
}

export interface DecoupleResult {
  ready: boolean;
  firstRatio: number;
  secondRatio: number;
  decouplingPct: number;
  label: string;
}

export function powerHrRatio(watts: number, hr: number): number {
  if (!Number.isFinite(watts) || !Number.isFinite(hr) || hr < 30) return 0;
  return Math.max(0, watts) / hr;
}

export function analyzeDecoupling(samples: DecoupleSample[], minSec = DECOUPLE_MIN_SEC): DecoupleResult {
  if (samples.length < 8) {
    return { ready: false, firstRatio: 0, secondRatio: 0, decouplingPct: 0, label: '資料不足' };
  }
  const start = samples[0]!.t;
  const end = samples[samples.length - 1]!.t;
  const duration = end - start;
  if (duration < minSec) {
    return { ready: false, firstRatio: 0, secondRatio: 0, decouplingPct: 0, label: '需滿 8 分鐘' };
  }
  const mid = start + duration / 2;
  const first = samples.filter((s) => s.t <= mid);
  const second = samples.filter((s) => s.t > mid);
  const avg = (rows: DecoupleSample[]) => {
    const w = rows.reduce((a, s) => a + s.watts, 0) / rows.length;
    const h = rows.reduce((a, s) => a + s.hr, 0) / rows.length;
    return powerHrRatio(w, h);
  };
  const firstRatio = avg(first);
  const secondRatio = avg(second);
  if (firstRatio <= 0) {
    return { ready: false, firstRatio, secondRatio, decouplingPct: 0, label: '資料不足' };
  }
  const decouplingPct = ((firstRatio - secondRatio) / firstRatio) * 100;
  let label = '耦合穩定';
  if (decouplingPct >= 5) label = '有氧脫鉤';
  else if (decouplingPct <= -5) label = '心率相對下降';
  return { ready: true, firstRatio, secondRatio, decouplingPct, label };
}

export class DecoupleTracker {
  private samples: DecoupleSample[] = [];
  private acc = 0;
  elapsedSec = 0;

  reset(): void {
    this.samples = [];
    this.acc = 0;
    this.elapsedSec = 0;
  }

  note(dt: number, watts: number, hr: number): void {
    const step = Math.max(0, dt);
    this.elapsedSec += step;
    this.acc += step;
    if (this.acc < 1) return;
    this.acc = 0;
    this.samples.push({
      t: this.elapsedSec,
      watts: Number.isFinite(watts) ? Math.max(0, watts) : 0,
      hr: clampHr(hr),
    });
  }

  snapshot(): DecoupleResult {
    return analyzeDecoupling(this.samples);
  }
}
