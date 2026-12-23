import Phaser from 'phaser';
import { loadAssetManifest } from './assets/AssetCatalog';
import { AudioEngine } from './audio/AudioEngine';
import { WebBluetoothAdapter } from './ble/WebBluetoothAdapter';
import { GAME_HEIGHT, GAME_WIDTH } from './config/constants';
import { installErrorBoundary, runWithErrorBoundary } from './errors/errorBoundary';
import { PowerSource } from './power/PowerSource';
import { RideSession } from './session/RideSession';
import { SaveStore } from './storage/SaveStore';
import { modeToggleHref, modeToggleLabel, resolveRenderMode } from './three/mode';
import { bindDomControls } from './ui/DomControls';
import { RideScene } from './world/RideScene';

function wireModeToggle(): void {
  const mode = resolveRenderMode(window.location.search);
  const link = document.querySelector<HTMLAnchorElement>('#mode-toggle');
  if (!link) return;
  link.href = modeToggleHref(mode, window.location.pathname, window.location.search);
  link.textContent = modeToggleLabel(mode);
}

async function boot2d(opts: {
  power: PowerSource;
  session: RideSession;
  audio: AudioEngine;
  store: SaveStore;
  ble: WebBluetoothAdapter;
}): Promise<void> {
  const manifest = await loadAssetManifest();
  const config: Phaser.Types.Core.GameConfig = {
    type: Phaser.AUTO,
    parent: 'game-root',
    width: GAME_WIDTH,
    height: GAME_HEIGHT,
    backgroundColor: '#8ecae6',
    banner: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: [],
    fps: { target: 60 },
  };

  const game = new Phaser.Game(config);
  game.scene.add('ride', RideScene, true, {
    power: opts.power,
    manifest,
    session: opts.session,
    audio: opts.audio,
    store: opts.store,
    ble: opts.ble,
  });

  const ride = (): RideScene => game.scene.getScene('ride') as unknown as RideScene;

  bindDomControls({
    simulator: opts.power.simulator,
    power: opts.power,
    ble: opts.ble,
    session: opts.session,
    audio: opts.audio,
    store: opts.store,
    ride,
    getStats: () =>
      ride()?.progress.snapshot() ?? {
        elapsedSec: 0,
        distanceKm: 0,
        avgWatts: 0,
        overtakes: 0,
        overtaken: 0,
        dropped: 0,
        escorts: 0,
        drafts: 0,
        catchups: 0,
        stageName: '淡水河濱 · 淡水河濱練習道',
      },
    onRestart: () => ride()?.resetRide(),
  });
}

async function boot(): Promise<void> {
  installErrorBoundary();
  wireModeToggle();
  const store = new SaveStore();
  const save = store.load();
  const power = new PowerSource();
  power.setFtp(save.ftpWatts);
  power.simulator.setFtp(save.ftpWatts);
  const ble = new WebBluetoothAdapter();
  const session = new RideSession();
  const audio = new AudioEngine();
  audio.setMuted(save.prefs.muted);

  if (resolveRenderMode(window.location.search) === '3d') {
    const { bootThreeRide } = await import('./three/bootThreeRide');
    await bootThreeRide({ power, session, audio, store, ble });
    return;
  }

  await boot2d({ power, session, audio, store, ble });
}

void runWithErrorBoundary(boot);
