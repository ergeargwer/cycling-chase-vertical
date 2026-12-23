import type { AudioEngine } from '../audio/AudioEngine';
import type { WebBluetoothAdapter } from '../ble/WebBluetoothAdapter';
import type { PowerSource } from '../power/PowerSource';
import type { RideSession } from '../session/RideSession';
import type { SaveStore } from '../storage/SaveStore';
import { bindDomControls } from '../ui/DomControls';
import type { RideScene } from '../world/RideScene';
import { ThreeRide } from './ThreeRide';

export async function bootThreeRide(opts: {
  power: PowerSource;
  session: RideSession;
  audio: AudioEngine;
  store: SaveStore;
  ble: WebBluetoothAdapter;
}): Promise<ThreeRide> {
  const host = document.querySelector<HTMLElement>('#game-root');
  if (!host) throw new Error('找不到 #game-root');
  host.replaceChildren();

  const ride = new ThreeRide({
    host,
    power: opts.power,
    session: opts.session,
    audio: opts.audio,
    store: opts.store,
    ble: opts.ble,
  });

  bindDomControls({
    simulator: opts.power.simulator,
    power: opts.power,
    ble: opts.ble,
    session: opts.session,
    audio: opts.audio,
    store: opts.store,
    ride: () => ride as unknown as RideScene,
    getStats: () => ride.progress.snapshot(),
    onRestart: () => ride.resetRide(),
  });

  await ride.start();
  return ride;
}
