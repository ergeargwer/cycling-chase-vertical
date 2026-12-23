/**
 * Bluetooth SIG 特性解析。純函式、無 I/O。
 * Indoor Bike Data 0x2AD2 的 flags bit 0（More Data）為反相：0 表示 Instantaneous Speed 存在。
 * 缺欄位回傳 undefined，不捏造 0。
 */

function need(data: DataView, offset: number, size: number): boolean {
  return offset >= 0 && offset + size <= data.byteLength;
}

function getUint24(data: DataView, offset: number): number {
  return data.getUint8(offset) | (data.getUint8(offset + 1) << 8) | (data.getUint8(offset + 2) << 16);
}

export interface ParsedIndoorBikeData {
  flags: number;
  instantaneousSpeedKmh?: number;
  instantaneousCadenceRpm?: number;
  totalDistanceMeters?: number;
  resistanceLevel?: number;
  instantaneousPowerWatts?: number;
  heartRateBpm?: number;
  elapsedTimeSec?: number;
}

export function parseIndoorBikeData(data: DataView): ParsedIndoorBikeData | null {
  if (data.byteLength < 2) return null;
  const flags = data.getUint16(0, true);
  let offset = 2;
  const out: ParsedIndoorBikeData = { flags };

  if ((flags & 0x0001) === 0) {
    if (!need(data, offset, 2)) return null;
    out.instantaneousSpeedKmh = data.getUint16(offset, true) / 100;
    offset += 2;
  }
  if (flags & 0x0002) {
    if (!need(data, offset, 2)) return null;
    offset += 2;
  }
  if (flags & 0x0004) {
    if (!need(data, offset, 2)) return null;
    out.instantaneousCadenceRpm = data.getUint16(offset, true) / 2;
    offset += 2;
  }
  if (flags & 0x0008) {
    if (!need(data, offset, 2)) return null;
    offset += 2;
  }
  if (flags & 0x0010) {
    if (!need(data, offset, 3)) return null;
    out.totalDistanceMeters = getUint24(data, offset);
    offset += 3;
  }
  if (flags & 0x0020) {
    if (!need(data, offset, 2)) return null;
    out.resistanceLevel = data.getInt16(offset, true);
    offset += 2;
  }
  if (flags & 0x0040) {
    if (!need(data, offset, 2)) return null;
    out.instantaneousPowerWatts = data.getInt16(offset, true);
    offset += 2;
  }
  if (flags & 0x0080) {
    if (!need(data, offset, 2)) return null;
    offset += 2;
  }
  if (flags & 0x0100) {
    if (!need(data, offset, 5)) return null;
    offset += 5;
  }
  if (flags & 0x0200) {
    if (!need(data, offset, 1)) return null;
    out.heartRateBpm = data.getUint8(offset);
    offset += 1;
  }
  if (flags & 0x0400) {
    if (!need(data, offset, 1)) return null;
    offset += 1;
  }
  if (flags & 0x0800) {
    if (!need(data, offset, 2)) return null;
    out.elapsedTimeSec = data.getUint16(offset, true);
  }
  return out;
}

export interface ParsedCyclingPowerMeasurement {
  flags: number;
  instantaneousPowerWatts: number;
  cumulativeCrankRevolutions?: number;
  lastCrankEventTimeTicks?: number;
}

export function parseCyclingPowerMeasurement(data: DataView): ParsedCyclingPowerMeasurement | null {
  if (data.byteLength < 4) return null;
  const flags = data.getUint16(0, true);
  let offset = 2;
  const out: ParsedCyclingPowerMeasurement = {
    flags,
    instantaneousPowerWatts: data.getInt16(offset, true),
  };
  offset += 2;

  if (flags & 0x0001) {
    if (!need(data, offset, 1)) return null;
    offset += 1;
  }
  if (flags & 0x0004) {
    if (!need(data, offset, 2)) return null;
    offset += 2;
  }
  if (flags & 0x0010) {
    if (!need(data, offset, 6)) return null;
    offset += 6;
  }
  if (flags & 0x0020) {
    if (!need(data, offset, 4)) return null;
    out.cumulativeCrankRevolutions = data.getUint16(offset, true);
    out.lastCrankEventTimeTicks = data.getUint16(offset + 2, true);
    offset += 4;
  }
  return out;
}

export interface FtmsControlPointResponse {
  requestOpcode: number;
  resultCode: number;
  success: boolean;
}

export function parseFtmsControlPointResponse(data: DataView): FtmsControlPointResponse | null {
  if (data.byteLength < 3) return null;
  if (data.getUint8(0) !== 0x80) return null;
  const resultCode = data.getUint8(2);
  return {
    requestOpcode: data.getUint8(1),
    resultCode,
    success: resultCode === 0x01,
  };
}

export interface ParsedHeartRateMeasurement {
  flags: number;
  heartRateBpm: number;
  sensorContact?: boolean;
  energyExpendedKj?: number;
  rrIntervalsSec?: number[];
}

/**
 * Heart Rate Measurement 0x2A37。
 * flags bit 0：0 = UINT8 心率，1 = UINT16 心率。
 * 缺值或心率 < 1 回傳 null。
 */
export function parseHeartRateMeasurement(data: DataView): ParsedHeartRateMeasurement | null {
  if (data.byteLength < 2) return null;
  const flags = data.getUint8(0);
  let offset = 1;
  let heartRateBpm: number;
  if (flags & 0x01) {
    if (!need(data, offset, 2)) return null;
    heartRateBpm = data.getUint16(offset, true);
    offset += 2;
  } else {
    heartRateBpm = data.getUint8(offset);
    offset += 1;
  }
  if (!Number.isFinite(heartRateBpm) || heartRateBpm < 1) return null;
  const out: ParsedHeartRateMeasurement = { flags, heartRateBpm };
  if (flags & 0x02 || flags & 0x04) {
    out.sensorContact = (flags & 0x02) !== 0;
  }
  if (flags & 0x08) {
    if (!need(data, offset, 2)) return null;
    out.energyExpendedKj = data.getUint16(offset, true);
    offset += 2;
  }
  if (flags & 0x10) {
    const rr: number[] = [];
    while (need(data, offset, 2)) {
      rr.push(data.getUint16(offset, true) / 1024);
      offset += 2;
    }
    if (rr.length > 0) out.rrIntervalsSec = rr;
  }
  return out;
}

export function deriveCadenceRpm(
  prevRevs: number,
  prevTicks: number,
  nextRevs: number,
  nextTicks: number,
  ticksPerSecond: number,
): number | undefined {
  let dTicks = nextTicks - prevTicks;
  if (dTicks < 0) dTicks += 65536;
  if (dTicks === 0) return undefined;
  let dRevs = nextRevs - prevRevs;
  if (dRevs < 0) dRevs += 65536;
  const rpm = (dRevs / dTicks) * ticksPerSecond * 60;
  if (!Number.isFinite(rpm) || rpm < 0 || rpm > 250) return undefined;
  return rpm;
}
