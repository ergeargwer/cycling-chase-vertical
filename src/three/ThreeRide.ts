import * as THREE from 'three';
import { cueForEvent } from '../audio/audioCues';
import type { AudioEngine } from '../audio/AudioEngine';
import type { WebBluetoothAdapter } from '../ble/WebBluetoothAdapter';
import { CrowdSimulation } from '../crowds/CrowdSimulation';
import { EventQueue } from '../events/EventQueue';
import { eventBanner } from '../events/PassDetector';
import { FrameRateMonitor } from '../perf/FrameRateMonitor';
import type { PowerSource } from '../power/PowerSource';
import { SessionProgress } from '../progress/SessionProgress';
import { TrainingMetrics } from '../metrics/TrainingMetrics';
import { gradeAdjustedDisplayKmh } from '../routes/gradePhysics';
import { RouteTracker } from '../routes/RouteTracker';
import type { RideSession } from '../session/RideSession';
import type { SaveStore } from '../storage/SaveStore';
import { ErgController } from '../training/ErgController';
import { IntervalEngine, type IntervalSnapshot, type TrainerMode } from '../training/IntervalEngine';
import type { WorkoutId } from '../training/workouts';
import { BuildingStreetPool } from './buildings';
import { fovForSpeed, overtakeShakeSpec, shakeOffset, speedLineCount3d } from './cameraJuice';
import { applyChaseFov, createChaseCamera, placeChaseCamera } from './chaseCamera';
import { CharacterModelStore } from './characterModels';
import { createCrowdPlaceholder, type CrowdPlaceholder } from './crowdPlaceholder';
import { rideDayCycle } from './dayCycle';
import { gradeToPitchRad } from './gradeVisual';
import { ThreeHudOverlay } from './hudOverlay';
import { ThreeLoadOverlay } from './loadOverlay';
import { clampPixelRatio } from './poolRecycle';
import { scaledSpeedLineCount, threeQualitySpec, type ThreeQualityPreset } from './quality';
import { createRiderPlaceholder, type RiderPlaceholder } from './riderPlaceholder';
import { applyDayCycleLook, applySunsetFog, createSunsetLights, type SkyRig } from './sky';
import { gapToWorldZ, laneToWorldX, worldTravelMeters } from './speed';
import { SpeedLines3d } from './speedLines3d';
import { InfiniteStreet } from './street';
import { StreetFurniture } from './streetProps';
import { formatThreeWorkoutHud } from './workoutHud';

export interface ThreeRideOptions {
  host: HTMLElement;
  power: PowerSource;
  session: RideSession;
  audio: AudioEngine;
  store: SaveStore;
  ble?: WebBluetoothAdapter;
}

const DAY_PHASE_LABEL: Record<string, string> = {
  sunset: '夕陽',
  dusk: '暮色',
  night: '夜晚',
  dawn: '黎明',
  day: '日間',
};

export class ThreeRide {
  readonly progress = new SessionProgress();
  readonly metrics = new TrainingMetrics();
  readonly fps = new FrameRateMonitor();
  readonly intervals = new IntervalEngine();
  readonly erg = new ErgController();
  lastGhostSaved = false;
  maxComboThisRide = 0;
  sprintedThisRide = false;
  weightKg = 70;
  ghostRace = false;
  activeGhost = null;
  lastInterval: IntervalSnapshot = this.intervals.snapshot();
  gradeErg = true;
  readonly route = new RouteTracker();
  readonly heart = {
    ingestLive: (bpm: number, at: number, source: string) => {
      void bpm;
      void at;
      void source;
    },
    clearLive: () => undefined,
  };
  readonly decouple = {
    snapshot: () => ({ ready: false, decouplingPct: 0, label: '' }),
  };

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly world = new THREE.Group();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly street = new InfiniteStreet();
  private readonly furniture = new StreetFurniture();
  private readonly buildings = new BuildingStreetPool();
  private readonly characters = new CharacterModelStore();
  private readonly riderRoot = new THREE.Group();
  private readonly rider: RiderPlaceholder;
  private riderModel: RiderPlaceholder | null = null;
  private readonly crowds = new CrowdSimulation();
  private readonly eventQueue = new EventQueue();
  private readonly crowdViews = new Map<string, CrowdPlaceholder>();
  private readonly hud: ThreeHudOverlay;
  private readonly loadOverlay: ThreeLoadOverlay;
  private readonly skyRig: SkyRig;
  private readonly speedLines = new SpeedLines3d();
  private readonly riderWorld = new THREE.Vector3();
  private raf = 0;
  private resizeObserver: ResizeObserver | null = null;
  private lastTs = 0;
  private banner = '';
  private bannerUntil = 0;
  private disposed = false;
  private timeSec = 0;
  private reduceMotion = false;
  private juiceEnabled = true;
  private shakeLevel: 'off' | 'low' | 'medium' | 'high' = 'medium';
  private shakeUntil = 0;
  private shakeStarted = 0;
  private shakeAmp = 0;
  private shakeDur = 0;
  private lastIntervalSegment = -1;
  private pitchRad = 0;
  private frameCount = 0;
  private qualityPreset: ThreeQualityPreset = 'high';

  constructor(private readonly opts: ThreeRideOptions) {
    const host = opts.host;
    const width = Math.max(1, host.clientWidth || host.parentElement?.clientWidth || 540);
    const height = Math.max(1, host.clientHeight || host.parentElement?.clientHeight || 960);
    this.qualityPreset = threeQualitySpec(opts.store.load().prefs.threeQuality).id;
    const quality = threeQualitySpec(this.qualityPreset);
    this.renderer = new THREE.WebGLRenderer({
      antialias: quality.antialias,
      alpha: false,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(clampPixelRatio(window.devicePixelRatio, quality.pixelRatioCap));
    this.renderer.setSize(width, height, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    // ACES 讓燈泡/標線高光柔和捲落；曝光隨日夜進程調整（見 dayCycle exposure）。
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = rideDayCycle(0).exposure;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    host.appendChild(this.renderer.domElement);

    this.camera = createChaseCamera(width / height);
    applySunsetFog(this.scene);
    this.skyRig = createSunsetLights(this.scene);
    this.scene.add(this.skyRig.sky);

    this.world.name = 'ride-world';
    this.scene.add(this.world);
    this.world.add(this.street.root);
    this.world.add(this.furniture.root);
    this.world.add(this.buildings.root);

    // 盒體騎士先上場，角色 GLB 載入成功後換上、失敗保留盒體。
    this.rider = createRiderPlaceholder();
    this.riderRoot.name = 'rider-root';
    this.riderRoot.add(this.rider.root);
    this.world.add(this.riderRoot);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 180),
      new THREE.MeshStandardMaterial({ color: 0x6e4f3a, roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.02, -50);
    ground.frustumCulled = true;
    this.world.add(ground);

    this.scene.add(this.speedLines.root);

    this.hud = new ThreeHudOverlay(host.parentElement ?? host);
    this.loadOverlay = new ThreeLoadOverlay(host.parentElement ?? host);
    this.applySavedPrefs();
    this.route.setRoute(opts.store.load().prefs.routeId);
    this.progress.setRoute(this.route.route.id);
    this.erg.setMode(opts.store.load().prefs.defaultErg ? 'erg' : 'free');
    this.intervals.setMode(this.erg.mode);

    window.addEventListener('resize', this.onResize);
    this.resizeObserver = new ResizeObserver(() => this.onResize());
    this.resizeObserver.observe(host);
    this.onResize();
    this.exposeDebug();
  }

  async start(): Promise<void> {
    this.seedCrowds();
    this.lastTs = performance.now();
    const loop = (ts: number) => {
      if (this.disposed) return;
      this.frame(ts);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
    this.loadOverlay.render(this.buildings.progress);
    const charactersReady = this.characters.load().then(() => this.applyCharacterModels());
    await Promise.all([
      this.buildings.load((progress) => this.loadOverlay.render(progress)),
      charactersReady,
    ]);
    this.loadOverlay.render(this.buildings.progress);
    this.loadOverlay.hideSoon(
      this.buildings.fallbackCount > 0 || this.characters.failed.length > 0 ? 1800 : 1000,
    );
  }

  resetRide(): void {
    this.progress.reset();
    this.metrics.reset();
    this.route.reset();
    this.crowds.reset();
    this.eventQueue.reset();
    this.banner = '';
    this.bannerUntil = 0;
    this.timeSec = 0;
    this.lastIntervalSegment = -1;
    this.shakeUntil = 0;
    for (const view of this.crowdViews.values()) this.world.remove(view.root);
    this.crowdViews.clear();
    if (this.intervals.plan) this.intervals.start(this.intervals.plan.id, this.erg.mode);
    this.seedCrowds();
  }

  private seedCrowds(): void {
    this.crowds.spawn('marathon');
    this.crowds.spawn('baishatun');
    this.crowds.spawn('peloton');
  }

  applySavedPrefs(): void {
    const save = this.opts.store.load();
    this.weightKg = save.weightKg;
    this.fps.setAutoDegrade(save.prefs.autoDegrade);
    this.reduceMotion = save.prefs.reduceMotion;
    this.juiceEnabled = save.prefs.juiceEnabled && !save.prefs.reduceMotion;
    this.shakeLevel = save.prefs.reduceMotion ? 'off' : save.prefs.shake;
    this.gradeErg = save.prefs.gradeErg;
    this.qualityPreset = threeQualitySpec(save.prefs.threeQuality).id;
    this.applyQuality();
  }

  applyQuality(): void {
    const spec = threeQualitySpec(this.qualityPreset);
    this.renderer.setPixelRatio(clampPixelRatio(window.devicePixelRatio, spec.pixelRatioCap));
    const host = this.opts.host;
    const width = Math.max(1, host.clientWidth || host.parentElement?.clientWidth || 540);
    const height = Math.max(1, host.clientHeight || host.parentElement?.clientHeight || 960);
    this.renderer.setSize(width, height, false);
  }

  startWorkout(id: WorkoutId | string | null): void {
    if (!id) this.intervals.stop();
    else this.intervals.start(id as WorkoutId, this.erg.mode);
    this.lastInterval = this.intervals.snapshot(0, this.opts.power.simulator.ftpWatts);
    this.lastIntervalSegment = -1;
  }

  setRoute(id: string): void {
    this.route.setRoute(id);
    this.progress.setRoute(this.route.route.id);
  }

  setWeather(id: string): void {
    void id;
  }

  setTrainerMode(mode: string): void {
    const next: TrainerMode = mode === 'erg' ? 'erg' : 'free';
    this.erg.setMode(next);
    this.intervals.setMode(next);
  }

  persistBestGhost(): boolean {
    return false;
  }

  metricsSnapshot() {
    return this.metrics.snapshot(this.opts.power.simulator.ftpWatts, this.weightKg);
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    window.removeEventListener('resize', this.onResize);
    this.resizeObserver?.disconnect();
    this.hud.dispose();
    this.loadOverlay.dispose();
    this.speedLines.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }

  private readonly onResize = (): void => {
    const host = this.opts.host;
    const width = Math.max(1, host.clientWidth || host.parentElement?.clientWidth || 540);
    const height = Math.max(1, host.clientHeight || host.parentElement?.clientHeight || 960);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(clampPixelRatio(window.devicePixelRatio, threeQualitySpec(this.qualityPreset).pixelRatioCap));
    this.renderer.setSize(width, height, false);
  };

  private frame(ts: number): void {
    const dt = Math.min(0.05, Math.max(0, (ts - this.lastTs) / 1000));
    this.lastTs = ts;
    this.frameCount += 1;
    this.fps.noteFrame(dt || 1 / 60);

    const sample = this.opts.power.update(this.opts.session.frozen ? 0 : dt);
    this.opts.session.noteWatts(sample.smoothedWatts);
    this.opts.audio.setCadence(sample.cadenceRpm);

    const travel = this.opts.session.frozen ? 0 : worldTravelMeters(sample.ftpRatio, dt);
    const gradeNow = this.route.snapshot().gradePct;
    if (!this.opts.session.frozen) {
      this.timeSec += dt;
      this.progress.update(
        dt,
        sample.smoothedWatts,
        gradeAdjustedDisplayKmh(sample.displaySpeedKmh, gradeNow),
      );
      this.metrics.update(dt, sample.smoothedWatts, sample.ftpWatts);
      this.route.update(this.progress.distanceKm);
      this.lastInterval = this.intervals.update(dt, sample.ftpRatio, sample.ftpWatts);
      this.erg.tick({
        nowMs: ts,
        targetWatts: this.lastInterval.targetWatts,
        workoutActive: this.lastInterval.active && !this.lastInterval.completed,
        bleHasControlPoint: Boolean(this.opts.ble?.hasControlPoint),
        gradePct: gradeNow,
        gradeMode: this.gradeErg,
        sink: {
          setSimWatts: (watts) => this.opts.power.simulator.setWatts(watts),
          sendBleTargetPower: (watts) => this.opts.ble?.setTargetPower(watts) ?? false,
        },
      });
      if (
        this.lastInterval.active &&
        this.lastInterval.segmentIndex !== this.lastIntervalSegment &&
        this.lastIntervalSegment >= 0
      ) {
        this.opts.audio.playCue('workout-segment');
      }
      this.lastIntervalSegment = this.lastInterval.segmentIndex;

      const raw = this.crowds.update(dt, sample.ftpRatio, gradeNow);
      const accepted = this.eventQueue.enqueue(raw, ts);
      this.progress.applyEvents(accepted);
      const shown = this.eventQueue.presentNext(ts);
      if (shown) {
        this.banner = eventBanner(shown);
        this.bannerUntil = ts + 1600;
        this.opts.audio.playCue(cueForEvent(shown.type, shown.kind));
        if (shown.type === 'overtake') this.triggerOvertakeShake(ts);
      }
      if (sample.sprinting) this.sprintedThisRide = true;
      this.street.update(travel);
      this.furniture.update(travel);
      this.buildings.update(travel);
      this.rider.update(dt, sample.cadenceRpm);
      this.riderModel?.update(dt, sample.cadenceRpm);
    } else {
      this.lastInterval = this.intervals.snapshot(sample.ftpRatio, sample.ftpWatts);
    }

    const routeSnap = this.route.snapshot();
    const displayKmh = gradeAdjustedDisplayKmh(sample.displaySpeedKmh, routeSnap.gradePct);
    this.pitchRad = gradeToPitchRad(routeSnap.gradePct);
    this.world.rotation.x = this.pitchRad;

    this.syncCrowds();
    const look = rideDayCycle(this.timeSec);
    applyDayCycleLook(this.scene, this.skyRig, look, this.renderer);
    this.furniture.setLampBoost(look.lampBoost);
    const quality = threeQualitySpec(this.qualityPreset);
    this.furniture.setQualityVisible(this.fps.quality !== 'minimal' && quality.showDetailProps);

    this.riderRoot.getWorldPosition(this.riderWorld);
    const shake = this.currentShake(ts);
    // 鏡頭只跟隨部分俯仰，讓上坡路面在畫面中抬起、下坡落下。
    placeChaseCamera(this.camera, this.riderWorld, this.pitchRad * 0.28, shake);
    applyChaseFov(this.camera, this.reduceMotion ? 62 : fovForSpeed(displayKmh, sample.sprinting));
    this.skyRig.sky.position.copy(this.camera.position);

    const lineCount = scaledSpeedLineCount(
      speedLineCount3d(
        this.fps.quality,
        this.reduceMotion,
        this.juiceEnabled,
        sample.sprinting,
        displayKmh,
      ),
      this.qualityPreset,
    );
    this.speedLines.update(dt, lineCount, this.camera);

    this.renderer.render(this.scene, this.camera);

    if (ts > this.bannerUntil) this.banner = '';
    const sourceLabel = sample.bleLive ? `BLE · ${sample.source}` : sample.bleLost ? 'BLE 中斷 · 模擬' : '模擬功率';
    const workoutHud = formatThreeWorkoutHud(this.lastInterval, sample.ftpWatts);
    const metrics = this.metricsSnapshot();
    this.hud.render({
      watts: sample.smoothedWatts,
      ftpRatio: sample.ftpRatio,
      kmh: displayKmh,
      zoneId: sample.zoneId,
      zoneName: sample.zoneName,
      cadenceRpm: sample.cadenceRpm,
      fps: this.fps.avgFps,
      sourceLabel,
      banner: this.banner,
      routeName: routeSnap.routeName,
      gradeLabel: routeSnap.gradeLabel,
      dayPhase: DAY_PHASE_LABEL[look.phase] ?? look.phase,
      workoutLines: workoutHud.lines,
      workoutInBand: workoutHud.inBand,
      workoutActive: workoutHud.active,
      npWatts: metrics.npWatts,
      tss: metrics.tss,
      sceneNote: this.sceneNote(),
    });
  }

  /** 角色 GLB 載入完成後換裝：騎士換模型、人群 view 重建；失敗件別維持盒體。 */
  private applyCharacterModels(): void {
    if (this.disposed) return;
    const riderView = this.characters.createRiderView();
    if (riderView && !this.riderModel) {
      this.riderModel = riderView;
      this.riderRoot.add(riderView.root);
      this.rider.root.visible = false;
    }
    for (const view of this.crowdViews.values()) this.world.remove(view.root);
    this.crowdViews.clear();
    this.syncCrowds();
  }

  private sceneNote(): string {
    const parts = ['3D'];
    parts.push(
      this.buildings.fallbackCount > 0
        ? `盒體街屋 ${this.buildings.fallbackCount} 件`
        : '街屋 GLB',
    );
    if (!this.characters.loaded) parts.push('角色載入中');
    else if (this.characters.failed.length > 0)
      parts.push(`角色 GLB ${this.characters.loadedCount} 件 · 盒體 ${this.characters.failed.length} 件`);
    else parts.push('角色 GLB 灰模上色');
    return parts.join(' · ');
  }

  private triggerOvertakeShake(nowMs: number): void {
    const spec = overtakeShakeSpec(this.shakeLevel, this.reduceMotion, this.juiceEnabled, this.fps.quality);
    if (!spec) return;
    this.shakeStarted = nowMs;
    this.shakeUntil = nowMs + spec.durationMs;
    this.shakeAmp = spec.amplitude;
    this.shakeDur = spec.durationMs;
  }

  private currentShake(nowMs: number): { x: number; y: number } {
    if (nowMs >= this.shakeUntil) return { x: 0, y: 0 };
    return shakeOffset(nowMs - this.shakeStarted, this.shakeDur, this.shakeAmp);
  }

  private syncCrowds(): void {
    const seen = new Set<string>();
    for (const snap of this.crowds.snapshots()) {
      seen.add(snap.id);
      let view = this.crowdViews.get(snap.id);
      if (!view) {
        view = this.characters.createCrowdView(snap.kind) ?? createCrowdPlaceholder(snap.kind);
        this.crowdViews.set(snap.id, view);
        this.world.add(view.root);
      }
      view.root.position.set(laneToWorldX(snap.lane), 0, gapToWorldZ(snap.gap));
      view.root.visible = snap.gap < 1.15 && snap.gap > -0.34;
      view.update(this.timeSec, this.reduceMotion);
    }
    for (const [id, view] of this.crowdViews) {
      if (seen.has(id)) continue;
      this.world.remove(view.root);
      this.crowdViews.delete(id);
    }
  }

  private exposeDebug(): void {
    const ride = this;
    (window as unknown as { __threeDebug?: unknown }).__threeDebug = {
      cameraBehind: () => ride.camera.position.z > ride.riderWorld.z,
      riderForwardZ: () => {
        const fwd = new THREE.Vector3(0, 0, -1).applyQuaternion(ride.riderRoot.quaternion);
        return fwd.z;
      },
      charactersLoaded: () => ride.characters.loaded,
      characterCount: () => ride.characters.loadedCount,
      characterFallback: () => ride.characters.failed.length,
      riderModel: () => Boolean(ride.riderModel),
      crowdCount: () => ride.crowds.liveCount,
      buildingsLoaded: () => ride.buildings.loaded,
      buildingError: () => ride.buildings.loadError,
      buildingFallback: () => ride.buildings.fallbackCount,
      buildingProgress: () => ride.buildings.progress,
      quality: () => ride.qualityPreset,
      metrics: () => ride.metricsSnapshot(),
      fov: () => ride.camera.fov,
      pitchRad: () => ride.pitchRad,
      dayPhase: () => rideDayCycle(ride.timeSec).phase,
      workout: () => ride.lastInterval,
      frozen: () => ride.opts.session.frozen,
      timeSec: () => ride.timeSec,
      phase: () => ride.opts.session.phase,
      frames: () => ride.frameCount,
    };
  }
}
