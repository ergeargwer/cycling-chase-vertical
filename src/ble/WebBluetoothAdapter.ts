import type { PowerSample } from '../power/PowerSource';
import { SerialCommandQueue } from './commandQueue';
import {
  commandsAfterReset,
  encodeRequestControl,
  encodeReset,
  encodeSetTargetPower,
  encodeStartOrResume,
  type FtmsCommand,
} from './ftmsControlPoint';
import {
  deriveCadenceRpm,
  parseCyclingPowerMeasurement,
  parseFtmsControlPointResponse,
  parseHeartRateMeasurement,
  parseIndoorBikeData,
} from './parsers';
import { describeBleDisconnect, describeBleError } from './errors';
import { bluetoothUnavailableReason } from './runtime';

export const FITNESS_MACHINE_SERVICE = '00001826-0000-1000-8000-00805f9b34fb';
export const CYCLING_POWER_SERVICE = '00001818-0000-1000-8000-00805f9b34fb';
export const INDOOR_BIKE_DATA_CHAR = '00002ad2-0000-1000-8000-00805f9b34fb';
export const CYCLING_POWER_CHAR = '00002a63-0000-1000-8000-00805f9b34fb';
export const FTMS_CONTROL_POINT_CHAR = '00002ad9-0000-1000-8000-00805f9b34fb';
export const HEART_RATE_SERVICE = '0000180d-0000-1000-8000-00805f9b34fb';
export const HEART_RATE_MEASUREMENT_CHAR = '00002a37-0000-1000-8000-00805f9b34fb';

interface BluetoothLike {
  requestDevice(options: unknown): Promise<BluetoothDeviceLike>;
}

interface BluetoothDeviceLike {
  name?: string;
  gatt?: { connect(): Promise<BluetoothServerLike>; disconnect(): void };
  addEventListener(type: string, handler: () => void): void;
  removeEventListener(type: string, handler: () => void): void;
}

interface BluetoothServerLike {
  getPrimaryService(uuid: string): Promise<BluetoothServiceLike>;
  disconnect(): void;
}

interface BluetoothServiceLike {
  getCharacteristic(uuid: string): Promise<BluetoothCharLike>;
}

interface BluetoothCharLike {
  value?: DataView;
  startNotifications(): Promise<unknown>;
  addEventListener(type: string, handler: (event: { target: { value: DataView } }) => void): void;
  writeValueWithResponse?(bytes: Uint8Array): Promise<void>;
  writeValue(bytes: Uint8Array): Promise<void>;
}

function getBluetooth(): BluetoothLike | null {
  try {
    return (globalThis.navigator as Navigator & { bluetooth?: BluetoothLike }).bluetooth ?? null;
  } catch {
    return null;
  }
}

export class WebBluetoothAdapter {
  connected = false;
  deviceName = '';
  lastIndication = '';
  hasControlPoint = false;
  source: 'ftms' | 'cycling-power' | null = null;
  hrConnected = false;
  hrDeviceName = '';

  private device: BluetoothDeviceLike | null = null;
  private server: BluetoothServerLike | null = null;
  private controlPoint: BluetoothCharLike | null = null;
  private queue: SerialCommandQueue | null = null;
  private crank: { revs: number; ticks: number } | null = null;
  private onSample: ((sample: PowerSample) => void) | null = null;
  private onHeartRate: ((bpm: number, source: 'ble-hr' | 'ftms') => void) | null = null;
  private onStatus: ((text: string) => void) | null = null;
  private onDisconnect: ((reason: string) => void) | null = null;
  private disconnectHandler: (() => void) | null = null;
  private intentionalDisconnect = false;
  private hrDevice: BluetoothDeviceLike | null = null;
  private hrServer: BluetoothServerLike | null = null;
  private hrDisconnectHandler: (() => void) | null = null;
  private intentionalHrDisconnect = false;

  setSampleHandler(handler: (sample: PowerSample) => void): void {
    this.onSample = handler;
  }

  setStatusHandler(handler: (text: string) => void): void {
    this.onStatus = handler;
  }

  setDisconnectHandler(handler: (reason: string) => void): void {
    this.onDisconnect = handler;
  }

  setHeartRateHandler(handler: (bpm: number, source: 'ble-hr' | 'ftms') => void): void {
    this.onHeartRate = handler;
  }

  async connect(): Promise<void> {
    const reason = bluetoothUnavailableReason();
    if (reason) throw new Error(reason);
    const bluetooth = getBluetooth();
    if (!bluetooth) throw new Error('Web Bluetooth 不可用');

    this.intentionalDisconnect = false;
    try {
      this.device = await bluetooth.requestDevice({
        filters: [{ services: [FITNESS_MACHINE_SERVICE] }, { services: [CYCLING_POWER_SERVICE] }],
        optionalServices: [FITNESS_MACHINE_SERVICE, CYCLING_POWER_SERVICE, HEART_RATE_SERVICE],
      });
      this.deviceName = this.device.name || '訓練台';
      this.disconnectHandler = () => {
        this.handleUnexpectedDisconnect();
      };
      this.device.addEventListener('gattserverdisconnected', this.disconnectHandler);

      if (!this.device.gatt) throw new Error('裝置沒有 GATT');
      this.server = await this.device.gatt.connect();
      const ftmsOk = await this.subscribeFtms();
      if (!ftmsOk) {
        const cpsOk = await this.subscribeCyclingPower();
        if (!cpsOk) {
          await this.disconnect();
          throw new Error('找不到 FTMS Indoor Bike Data 或 Cycling Power 特性');
        }
      }
      this.connected = true;
      await this.subscribeHeartRateOn(this.server, 'ftms');
      this.status(`已連線 ${this.deviceName}（${this.source}）`);
    } catch (err) {
      const info = describeBleError(err);
      this.status(info.message);
      if (this.connected || this.server) {
        await this.disconnect();
      } else {
        this.cleanupDeviceListener();
      }
      throw new Error(info.message);
    }
  }

  async disconnect(): Promise<void> {
    this.intentionalDisconnect = true;
    this.queue?.dispose();
    this.queue = null;
    try {
      this.server?.disconnect();
    } catch {
      /* ignore */
    }
    this.cleanupDeviceListener();
    this.connected = false;
    this.controlPoint = null;
    this.server = null;
    this.device = null;
    this.source = null;
    this.hasControlPoint = false;
    this.crank = null;
  }

  private handleUnexpectedDisconnect(): void {
    if (this.intentionalDisconnect) return;
    const info = describeBleDisconnect(this.deviceName);
    this.queue?.dispose();
    this.queue = null;
    this.cleanupDeviceListener();
    this.connected = false;
    this.controlPoint = null;
    this.server = null;
    this.source = null;
    this.hasControlPoint = false;
    this.crank = null;
    this.status(info.message);
    this.onDisconnect?.(info.message);
  }

  private cleanupDeviceListener(): void {
    if (this.device && this.disconnectHandler) {
      try {
        this.device.removeEventListener('gattserverdisconnected', this.disconnectHandler);
      } catch {
        /* ignore */
      }
    }
    this.disconnectHandler = null;
  }

  /** 送 Reset，不等 indication；佇列隨後自動重新 Request Control + Start。 */
  resetTrainer(): void {
    if (!this.queue || !this.hasControlPoint) return;
    this.enqueueCommand(encodeReset());
    for (const cmd of commandsAfterReset()) this.enqueueCommand(cmd);
  }

  /**
   * ERG 預留：有 FTMS 控制點時送 Set Target Power。
   * 無控制點或未連線時回傳 false，呼叫端維持模擬／自由模式。
   */
  setTargetPower(watts: number): boolean {
    if (!this.queue || !this.hasControlPoint) return false;
    this.enqueueCommand(encodeSetTargetPower(watts));
    return true;
  }

  private enqueueCommand(cmd: FtmsCommand): void {
    this.queue?.enqueue(cmd.payload, cmd.label);
  }

  async connectHeartRate(): Promise<void> {
    const reason = bluetoothUnavailableReason();
    if (reason) throw new Error(reason);
    const bluetooth = getBluetooth();
    if (!bluetooth) throw new Error('Web Bluetooth 不可用');
    this.intentionalHrDisconnect = false;
    try {
      this.hrDevice = await bluetooth.requestDevice({
        filters: [{ services: [HEART_RATE_SERVICE] }],
        optionalServices: [HEART_RATE_SERVICE],
      });
      this.hrDeviceName = this.hrDevice.name || '心率帶';
      this.hrDisconnectHandler = () => {
        this.handleHrDisconnect();
      };
      this.hrDevice.addEventListener('gattserverdisconnected', this.hrDisconnectHandler);
      if (!this.hrDevice.gatt) throw new Error('心率裝置沒有 GATT');
      this.hrServer = await this.hrDevice.gatt.connect();
      const ok = await this.subscribeHeartRateOn(this.hrServer, 'ble-hr');
      if (!ok) {
        await this.disconnectHeartRate();
        throw new Error('找不到 Heart Rate 0x180D 特性');
      }
      this.hrConnected = true;
      this.status(`已連線心率 ${this.hrDeviceName}`);
    } catch (err) {
      const info = describeBleError(err);
      this.status(info.message.includes('心率') ? info.message : `心率連線失敗，改用模擬心率。`);
      throw new Error(info.message);
    }
  }

  async disconnectHeartRate(): Promise<void> {
    this.intentionalHrDisconnect = true;
    try {
      this.hrServer?.disconnect();
    } catch {
      /* ignore */
    }
    this.cleanupHrListener();
    this.hrConnected = false;
    this.hrServer = null;
    this.hrDevice = null;
  }

  private handleHrDisconnect(): void {
    if (this.intentionalHrDisconnect) return;
    this.cleanupHrListener();
    this.hrConnected = false;
    this.hrServer = null;
    this.status('心率帶已中斷，改用模擬心率。');
  }

  private cleanupHrListener(): void {
    if (this.hrDevice && this.hrDisconnectHandler) {
      try {
        this.hrDevice.removeEventListener('gattserverdisconnected', this.hrDisconnectHandler);
      } catch {
        /* ignore */
      }
    }
    this.hrDisconnectHandler = null;
  }

  private async subscribeHeartRateOn(server: BluetoothServerLike, source: 'ble-hr' | 'ftms'): Promise<boolean> {
    try {
      const service = await server.getPrimaryService(HEART_RATE_SERVICE);
      const meas = await service.getCharacteristic(HEART_RATE_MEASUREMENT_CHAR);
      await meas.startNotifications();
      meas.addEventListener('characteristicvaluechanged', (event: { target: { value: DataView } }) => {
        const parsed = parseHeartRateMeasurement(event.target.value);
        if (!parsed) return;
        this.onHeartRate?.(parsed.heartRateBpm, source);
      });
      if (source === 'ble-hr') this.hrConnected = true;
      return true;
    } catch {
      return false;
    }
  }

  private async subscribeFtms(): Promise<boolean> {
    try {
      if (!this.server) return false;
      const service = await this.server.getPrimaryService(FITNESS_MACHINE_SERVICE);
      const indoor = await service.getCharacteristic(INDOOR_BIKE_DATA_CHAR);
      await indoor.startNotifications();
      indoor.addEventListener('characteristicvaluechanged', (event: { target: { value: DataView } }) => {
        const parsed = parseIndoorBikeData(event.target.value);
        if (!parsed || parsed.instantaneousPowerWatts === undefined) return;
        if (parsed.heartRateBpm !== undefined) this.onHeartRate?.(parsed.heartRateBpm, 'ftms');
        this.emit({
          powerWatts: parsed.instantaneousPowerWatts,
          cadenceRpm: parsed.instantaneousCadenceRpm,
          speedKmh: parsed.instantaneousSpeedKmh,
          heartRateBpm: parsed.heartRateBpm,
          timestamp: Date.now(),
          source: 'ftms',
        });
      });
      this.source = 'ftms';
      await this.setupControlPoint(service);
      return true;
    } catch {
      return false;
    }
  }

  private async subscribeCyclingPower(): Promise<boolean> {
    try {
      if (!this.server) return false;
      const service = await this.server.getPrimaryService(CYCLING_POWER_SERVICE);
      const meas = await service.getCharacteristic(CYCLING_POWER_CHAR);
      await meas.startNotifications();
      meas.addEventListener('characteristicvaluechanged', (event: { target: { value: DataView } }) => {
        const parsed = parseCyclingPowerMeasurement(event.target.value);
        if (!parsed) return;
        let cadenceRpm: number | undefined;
        if (parsed.cumulativeCrankRevolutions !== undefined && parsed.lastCrankEventTimeTicks !== undefined) {
          if (this.crank) {
            cadenceRpm = deriveCadenceRpm(
              this.crank.revs,
              this.crank.ticks,
              parsed.cumulativeCrankRevolutions,
              parsed.lastCrankEventTimeTicks,
              1024,
            );
          }
          this.crank = { revs: parsed.cumulativeCrankRevolutions, ticks: parsed.lastCrankEventTimeTicks };
        }
        this.emit({
          powerWatts: parsed.instantaneousPowerWatts,
          cadenceRpm,
          timestamp: Date.now(),
          source: 'cycling-power',
        });
      });
      this.source = 'cycling-power';
      return true;
    } catch {
      return false;
    }
  }

  private async setupControlPoint(service: BluetoothServiceLike): Promise<void> {
    try {
      this.controlPoint = await service.getCharacteristic(FTMS_CONTROL_POINT_CHAR);
      await this.controlPoint.startNotifications();
      this.controlPoint.addEventListener('characteristicvaluechanged', (event: { target: { value: DataView } }) => {
        const parsed = parseFtmsControlPointResponse(event.target.value);
        if (!parsed) return;
        this.lastIndication = `CP 0x${parsed.requestOpcode.toString(16)} → ${parsed.success ? 'OK' : `code ${parsed.resultCode}`}`;
        this.status(this.lastIndication);
        if (!parsed.success && parsed.resultCode === 0x05) {
          // Control Not Permitted：重新取得控制權，仍不等待遊戲迴圈。
          this.enqueueCommand(encodeRequestControl());
        }
      });
      this.queue = new SerialCommandQueue(async (bytes) => {
        if (!this.controlPoint) return;
        if (this.controlPoint.writeValueWithResponse) {
          await this.controlPoint.writeValueWithResponse(bytes);
        } else {
          await this.controlPoint.writeValue(bytes);
        }
      });
      this.hasControlPoint = true;
      // 連線後取得控制權並開始／恢復；write 完成即繼續，不等 0x80 ack。
      this.enqueueCommand(encodeRequestControl());
      this.enqueueCommand(encodeStartOrResume());
    } catch {
      this.hasControlPoint = false;
      this.controlPoint = null;
    }
  }

  private emit(sample: PowerSample): void {
    this.onSample?.(sample);
  }

  private status(text: string): void {
    this.onStatus?.(text);
  }
}
