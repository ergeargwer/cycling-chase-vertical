import type { WebBluetoothAdapter } from '../ble/WebBluetoothAdapter';
import { bluetoothUnavailableReason } from '../ble/runtime';
import { describeBleError } from '../ble/errors';
import type { PowerSource } from '../power/PowerSource';
import type { RideScene } from '../world/RideScene';

export function bindBleControls(opts: {
  ble: WebBluetoothAdapter;
  power: PowerSource;
  ride: () => RideScene;
  unlockAudio: () => void;
  setStatus: (text: string) => void;
  pill: Element | null;
}): { syncBleButtons: () => void } {
  const connectBtn = document.querySelector<HTMLButtonElement>('#ble-connect');
  const disconnectBtn = document.querySelector<HTMLButtonElement>('#ble-disconnect');
  const hrConnectBtn = document.querySelector<HTMLButtonElement>('#hr-connect');
  const hrDisconnectBtn = document.querySelector<HTMLButtonElement>('#hr-disconnect');

  const syncBleButtons = () => {
    if (opts.pill) {
      opts.pill.textContent = opts.ble.connected ? `BLE · ${opts.ble.source ?? ''}` : '模擬功率';
    }
    if (disconnectBtn) disconnectBtn.disabled = !opts.ble.connected;
    if (connectBtn) connectBtn.disabled = opts.ble.connected || !!bluetoothUnavailableReason();
    if (hrDisconnectBtn) hrDisconnectBtn.disabled = !opts.ble.hrConnected;
    if (hrConnectBtn) hrConnectBtn.disabled = opts.ble.hrConnected || !!bluetoothUnavailableReason();
  };

  const fallbackToSimulation = (message: string) => {
    opts.power.markBleLost();
    syncBleButtons();
    if (opts.pill) opts.pill.textContent = '模擬功率';
    opts.setStatus(message);
  };

  const unavailable = bluetoothUnavailableReason();
  if (unavailable && connectBtn) {
    connectBtn.disabled = true;
    if (hrConnectBtn) hrConnectBtn.disabled = true;
    opts.setStatus(unavailable);
  }

  opts.ble.setStatusHandler((text) => {
    opts.setStatus(text);
    syncBleButtons();
  });

  opts.ble.setDisconnectHandler((reason) => {
    fallbackToSimulation(reason);
  });

  opts.ble.setHeartRateHandler((bpm, source) => {
    opts.ride()?.heart.ingestLive(bpm, Date.now(), source);
  });

  connectBtn?.addEventListener('click', async () => {
    opts.unlockAudio();
    try {
      opts.setStatus('請在瀏覽器選擇訓練台…');
      await opts.ble.connect();
    } catch (err) {
      fallbackToSimulation(describeBleError(err).message);
    }
  });

  disconnectBtn?.addEventListener('click', async () => {
    await opts.ble.disconnect();
    opts.power.clearBle();
    syncBleButtons();
    if (opts.pill) opts.pill.textContent = '模擬功率';
    opts.setStatus('已中斷，使用模擬功率');
  });

  hrConnectBtn?.addEventListener('click', async () => {
    opts.unlockAudio();
    try {
      opts.setStatus('請選擇心率帶（Heart Rate 0x180D）…');
      await opts.ble.connectHeartRate();
      syncBleButtons();
    } catch (err) {
      opts.ride()?.heart.clearLive();
      opts.setStatus(describeBleError(err).message.replace('模擬功率', '模擬心率'));
      syncBleButtons();
    }
  });

  hrDisconnectBtn?.addEventListener('click', async () => {
    await opts.ble.disconnectHeartRate();
    opts.ride()?.heart.clearLive();
    syncBleButtons();
    opts.setStatus('已中斷心率帶，改用模擬心率');
  });

  opts.ble.setSampleHandler((sample) => {
    opts.power.ingestBle(sample);
    if (sample.heartRateBpm) opts.ride()?.heart.ingestLive(sample.heartRateBpm, Date.now(), 'ftms');
    if (opts.pill) opts.pill.textContent = `BLE · ${sample.source}`;
  });

  syncBleButtons();
  return { syncBleButtons };
}
