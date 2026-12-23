import Phaser from 'phaser';
import { atlasAnimKey, atlasKey, type AssetManifest } from '../assets/AssetCatalog';
import { atlasScaleForPose, resolveCrowdVisual, shouldShowCrowdLabel } from '../assets/CrowdVisual';
import { GAME_HEIGHT, GAME_WIDTH, RIDER_Y, VANISH_X } from '../config/constants';
import { formatAnchorPercent, type CrowdKind } from '../config/crowds';
import { CrowdSimulation } from '../crowds/CrowdSimulation';
import { cueForEvent } from '../audio/audioCues';
import type { AudioEngine } from '../audio/AudioEngine';
import { pulseHaptic } from '../a11y/haptics';
import { hudFontSizePx } from '../a11y/applyA11y';
import { draftHudLine } from '../events/DraftingModel';
import { EventQueue } from '../events/EventQueue';
import { JuiceDirector } from '../events/JuiceDirector';
import { MilestoneTracker, speedLineIntensity } from '../juice/JuiceFx';
import { TrainingMetrics } from '../metrics/TrainingMetrics';
import {
  FrameRateMonitor,
  flashAllowed,
  shakeAllowed,
  speedLineBudget,
} from '../perf/FrameRateMonitor';
import { createSpeedLinePool, type SpeedLineParticle } from '../perf/ObjectPool';
import type { PowerSource } from '../power/PowerSource';
import { SessionProgress } from '../progress/SessionProgress';
import { gradeAdjustedDisplayKmh } from '../routes/gradePhysics';
import { RouteTracker } from '../routes/RouteTracker';
import type { RouteId } from '../routes/routes';
import type { RideSession } from '../session/RideSession';
import type { SaveStore } from '../storage/SaveStore';
import { ErgController } from '../training/ErgController';
import { IntervalEngine, type IntervalSnapshot, type TrainerMode } from '../training/IntervalEngine';
import type { WorkoutId } from '../training/workouts';
import type { WebBluetoothAdapter } from '../ble/WebBluetoothAdapter';
import {
  detectGhostRaceEvent,
  GhostRecorder,
  ghostGapFromDistances,
  ghostRaceBanner,
  interpolateGhost,
  isBetterGhost,
  type GhostRide,
} from '../ghost/GhostRide';
import { DecoupleTracker, HeartRateSource } from '../heart/heartRate';
import { getWeather, windAdjustedDisplayKmh, windEventSuffix, type WeatherId } from '../weather/windModel';
import { drawCrowdPlaceholder, drawGhostRiderPlaceholder, drawRiderPlaceholder } from './drawPlaceholders';
import { drawRouteWorld } from './drawRouteScenery';
import { formatRideHud, ghostHudLine } from './rideHud';
import { projectGapToScreen } from './projection';

export class RideScene extends Phaser.Scene {
  private power!: PowerSource;
  private manifest!: AssetManifest;
  private session!: RideSession;
  private audio!: AudioEngine;
  private store!: SaveStore;
  private ble!: WebBluetoothAdapter;
  private readonly crowds = new CrowdSimulation();
  readonly progress = new SessionProgress();
  readonly metrics = new TrainingMetrics();
  readonly intervals = new IntervalEngine();
  readonly eventQueue = new EventQueue();
  readonly erg = new ErgController();
  readonly route = new RouteTracker();
  readonly fps = new FrameRateMonitor();
  readonly heart = new HeartRateSource();
  readonly decouple = new DecoupleTracker();
  readonly ghostRecorder = new GhostRecorder();
  private readonly juice = new JuiceDirector();
  private readonly milestones = new MilestoneTracker();
  private readonly speedLines = createSpeedLinePool();
  private worldG!: Phaser.GameObjects.Graphics;
  private actorG!: Phaser.GameObjects.Graphics;
  private fxG!: Phaser.GameObjects.Graphics;
  private hudText!: Phaser.GameObjects.Text;
  private bannerText!: Phaser.GameObjects.Text;
  private pauseText!: Phaser.GameObjects.Text;
  private labelTexts: Phaser.GameObjects.Text[] = [];
  private crowdSprites = new Map<string, Phaser.GameObjects.Sprite>();
  private roadScroll = 0;
  private timeSec = 0;
  private lastIntervalSegment = -1;
  private wasSprinting = false;
  lastInterval: IntervalSnapshot = this.intervals.snapshot();
  weightKg = 70;
  hapticEnabled = true;
  gradeErg = true;
  reduceMotion = false;
  colorVision: 'default' | 'colorblind' = 'default';
  sprintedThisRide = false;
  maxComboThisRide = 0;
  lastRouteCompleted = false;
  weatherId: WeatherId = 'calm';
  ghostRace = true;
  activeGhost: GhostRide | null = null;
  lastGhostGap = 0;
  lastGhostSaved = false;
  lastHrBpm = 62;
  lastHrLive = false;
  lastHrZoneId: 'HR1' | 'HR2' | 'HR3' | 'HR4' | 'HR5' = 'HR1';
  lastHrZoneName = '恢復';
  private ghostEventAt = 0;

  constructor() {
    super('ride');
  }

  init(data: {
    power: PowerSource;
    manifest: AssetManifest;
    session: RideSession;
    audio: AudioEngine;
    store: SaveStore;
    ble: WebBluetoothAdapter;
  }): void {
    this.power = data.power;
    this.manifest = data.manifest;
    this.session = data.session;
    this.audio = data.audio;
    this.store = data.store;
    this.ble = data.ble;
  }

  preload(): void {
    for (const kind of ['baishatun', 'marathon', 'peloton'] as CrowdKind[]) {
      const entry = this.manifest.crowds.find((c) => c.id === kind);
      if (!entry?.available) continue;
      this.load.atlas(atlasKey(kind), entry.textureUrl, entry.atlasUrl);
    }
  }

  create(): void {
    this.worldG = this.add.graphics();
    this.actorG = this.add.graphics();
    this.fxG = this.add.graphics().setDepth(4500);
    this.hudText = this.add
      .text(16, 14, '', {
        fontFamily: 'Noto Sans TC, PingFang TC, sans-serif',
        fontSize: '15px',
        color: '#f4efe4',
        lineSpacing: 3,
        backgroundColor: '#0e1412cc',
        padding: { x: 8, y: 6 },
      })
      .setDepth(5000);
    this.bannerText = this.add
      .text(GAME_WIDTH / 2, 128, '', {
        fontFamily: 'Noto Sans TC, PingFang TC, sans-serif',
        fontSize: '20px',
        color: '#1a1408',
        backgroundColor: '#f0b429',
        padding: { x: 10, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(5001)
      .setVisible(false);
    this.pauseText = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, '已暫停', {
        fontFamily: 'Noto Sans TC, PingFang TC, sans-serif',
        fontSize: '36px',
        color: '#f4efe4',
        backgroundColor: '#0e1412cc',
        padding: { x: 18, y: 10 },
      })
      .setOrigin(0.5)
      .setDepth(5100)
      .setVisible(false);

    this.applySavedPrefs();
    this.createCrowdAnims();
    this.crowds.reset();
    this.ghostRecorder.reset(this.route.route.id, this.power.simulator.ftpWatts);
    this.exposeDebug();
  }

  applySavedPrefs(): void {
    const save = this.store.load();
    this.weightKg = save.weightKg;
    this.hapticEnabled = save.prefs.hapticEnabled && save.prefs.shake !== 'off';
    this.gradeErg = save.prefs.gradeErg;
    this.reduceMotion = save.prefs.reduceMotion;
    this.colorVision = save.prefs.colorVision;
    this.weatherId = save.prefs.weatherId;
    this.ghostRace = save.prefs.ghostRace;
    this.heart.setProfile(save.prefs.maxHr, save.prefs.restHr);
    this.fps.setAutoDegrade(save.prefs.autoDegrade);
    const quality = this.fps.quality;
    this.juice.applyPrefs({
      shake: save.prefs.reduceMotion ? 'off' : save.prefs.shake,
      juiceEnabled: save.prefs.juiceEnabled && !save.prefs.reduceMotion,
      reduceMotion: save.prefs.reduceMotion,
      flashEnabled: flashAllowed(quality, save.prefs.reduceMotion, save.prefs.juiceEnabled),
      shakeEnabled: shakeAllowed(quality, save.prefs.reduceMotion) && save.prefs.shake !== 'off',
    });
    this.audio.setMuted(save.prefs.muted);
    this.erg.setMode(save.prefs.defaultErg ? 'erg' : 'free');
    this.intervals.setMode(this.erg.mode);
    this.setRoute(save.prefs.routeId);
    if (this.hudText) {
      this.hudText.setFontSize(hudFontSizePx(save.prefs.fontScale));
      this.bannerText.setFontSize(Math.round(hudFontSizePx(save.prefs.fontScale) * 1.3));
    }
  }

  setRoute(id: RouteId | string): void {
    this.route.setRoute(id);
    this.progress.setRoute(this.route.route.id);
    this.activeGhost = this.store.load().ghosts[this.route.route.id] ?? null;
  }

  setWeather(id: WeatherId): void {
    this.weatherId = id;
  }

  startWorkout(id: WorkoutId | null): void {
    if (!id) this.intervals.stop();
    else this.intervals.start(id, this.erg.mode);
    this.lastIntervalSegment = -1;
  }

  setTrainerMode(mode: TrainerMode): void {
    this.erg.setMode(mode);
    this.intervals.setMode(mode);
  }

  resetRide(): void {
    this.crowds.reset();
    this.progress.reset();
    this.metrics.reset();
    this.eventQueue.reset();
    this.milestones.reset();
    this.juice.reset();
    this.route.reset(true);
    this.decouple.reset();
    this.ghostRecorder.reset(this.route.route.id, this.power.simulator.ftpWatts);
    this.activeGhost = this.store.load().ghosts[this.route.route.id] ?? null;
    this.roadScroll = 0;
    this.timeSec = 0;
    this.lastIntervalSegment = -1;
    this.sprintedThisRide = false;
    this.maxComboThisRide = 0;
    this.lastRouteCompleted = false;
    this.lastGhostGap = 0;
    this.lastGhostSaved = false;
    this.ghostEventAt = 0;
    if (this.intervals.plan) this.intervals.start(this.intervals.plan.id, this.erg.mode);
    for (const sprite of this.crowdSprites.values()) sprite.setVisible(false);
  }

  metricsSnapshot() {
    return this.metrics.snapshot(this.power.simulator.ftpWatts, this.weightKg);
  }

  persistBestGhost(): boolean {
    const ride = this.ghostRecorder.snapshot(this.metricsSnapshot().npWatts);
    const current = this.store.load().ghosts[ride.routeId] ?? null;
    if (!isBetterGhost(ride, current)) return false;
    this.store.saveGhost(ride);
    this.activeGhost = ride;
    this.lastGhostSaved = true;
    return true;
  }

  override update(_time: number, delta: number): void {
    const dt = Math.min(0.05, delta / 1000);
    this.fps.noteFrame(delta / 1000);
    const sample = this.power.update(dt);
    this.session.noteWatts(sample.smoothedWatts);
    this.audio.setCadence(sample.cadenceRpm);

    const routeSnap = this.route.snapshot();
    const weather = getWeather(this.weatherId);
    const displayKmh = windAdjustedDisplayKmh(
      gradeAdjustedDisplayKmh(sample.displaySpeedKmh, routeSnap.gradePct),
      weather.headwindMs,
    );
    const hr = this.heart.update(this.session.frozen ? 0 : dt, sample.ftpRatio);
    this.lastHrBpm = hr.bpm;
    this.lastHrLive = hr.live;
    this.lastHrZoneId = hr.zone.id;
    this.lastHrZoneName = hr.zone.name;

    if (!this.session.frozen) {
      this.timeSec += dt;
      this.lastInterval = this.intervals.update(dt, sample.ftpRatio, sample.ftpWatts);
      this.erg.tick({
        nowMs: this.time.now,
        targetWatts: this.lastInterval.targetWatts,
        workoutActive: this.lastInterval.active && !this.lastInterval.completed,
        bleHasControlPoint: this.ble.hasControlPoint,
        gradePct: routeSnap.gradePct,
        gradeMode: this.gradeErg,
        sink: {
          setSimWatts: (watts) => this.power.simulator.setWatts(watts),
          sendBleTargetPower: (watts) => this.ble.setTargetPower(watts),
        },
      });
      if (
        this.lastInterval.active &&
        this.lastInterval.segmentIndex !== this.lastIntervalSegment &&
        this.lastIntervalSegment >= 0
      ) {
        this.audio.playCue('workout-segment');
      }
      this.lastIntervalSegment = this.lastInterval.segmentIndex;

      const rawEvents = this.crowds.update(dt, sample.ftpRatio, routeSnap.gradePct, weather.headwindMs);
      const accepted = this.eventQueue.enqueue(rawEvents, this.time.now);
      this.progress.update(dt, sample.smoothedWatts, displayKmh);
      this.metrics.update(dt, sample.smoothedWatts, sample.ftpWatts);
      this.decouple.note(dt, sample.smoothedWatts, hr.bpm);
      this.ghostRecorder.note(dt, this.progress.distanceKm, sample.smoothedWatts, sample.ftpRatio);
      this.progress.applyEvents(accepted);
      this.tickGhostRace();
      const afterRoute = this.route.update(this.progress.distanceKm);
      if (afterRoute.completedOnce && !this.lastRouteCompleted) {
        this.lastRouteCompleted = true;
        this.juice.triggerMilestone(this, `${afterRoute.routeName} 完成一圈`, this.time.now);
        this.audio.playCue('milestone');
      }
      const shown = this.eventQueue.presentNext(this.time.now);
      if (shown) {
        this.juice.trigger(this, shown, this.time.now, windEventSuffix(weather.headwindMs));
        this.audio.playCue(cueForEvent(shown.type, shown.kind));
        if (this.juice.combo >= 2 && shown.type === 'overtake' && shown.kind !== 'baishatun') {
          this.audio.playCue('combo');
        }
        this.maxComboThisRide = Math.max(this.maxComboThisRide, this.juice.combo);
        if (shown.type === 'overtake') pulseHaptic('medium', this.hapticEnabled);
        else if (shown.type === 'overtaken') pulseHaptic('heavy', this.hapticEnabled);
        else pulseHaptic('light', this.hapticEnabled);
      }
      const mile = this.milestones.check(this.progress.distanceKm);
      if (mile) {
        this.juice.triggerMilestone(this, mile.label, this.time.now);
        this.audio.playCue('milestone');
      }
      if (sample.sprinting && !this.wasSprinting) {
        this.audio.playCue('sprint');
        this.sprintedThisRide = true;
      }
      this.wasSprinting = sample.sprinting;
      this.juice.update(dt);
      this.roadScroll = (this.roadScroll + displayKmh * dt * 18) % 48;
    } else {
      this.lastInterval = this.intervals.snapshot(sample.ftpRatio, sample.ftpWatts);
    }

    this.applyQualityPrefs();
    this.drawWorld(displayKmh, sample.sprinting);
    this.drawActors(sample.cadenceRpm);
    this.drawHud(sample, displayKmh);
    this.pauseText.setVisible(this.session.paused);
    this.exposeDebug();
  }

  private tickGhostRace(): void {
    if (!this.ghostRace || !this.activeGhost) return;
    const pose = interpolateGhost(this.activeGhost, this.progress.elapsedSec);
    if (!pose) return;
    const gap = ghostGapFromDistances(this.progress.distanceKm, pose.distanceKm);
    const event = detectGhostRaceEvent(this.lastGhostGap, gap);
    this.lastGhostGap = gap;
    if (!event || this.time.now - this.ghostEventAt < 1800) return;
    this.ghostEventAt = this.time.now;
    this.juice.triggerMilestone(this, ghostRaceBanner(event), this.time.now);
    this.audio.playCue('milestone');
  }

  private applyQualityPrefs(): void {
    const save = this.store.load();
    const quality = this.fps.quality;
    this.juice.applyPrefs({
      shake: save.prefs.reduceMotion ? 'off' : save.prefs.shake,
      juiceEnabled: save.prefs.juiceEnabled && !save.prefs.reduceMotion,
      reduceMotion: save.prefs.reduceMotion,
      flashEnabled: flashAllowed(quality, save.prefs.reduceMotion, save.prefs.juiceEnabled),
      shakeEnabled: shakeAllowed(quality, save.prefs.reduceMotion) && save.prefs.shake !== 'off',
    });
  }

  private createCrowdAnims(): void {
    for (const kind of ['baishatun', 'marathon', 'peloton'] as CrowdKind[]) {
      const visual = resolveCrowdVisual(this.manifest, kind, (key) => this.textures.exists(key));
      if (visual.mode !== 'atlas' || !visual.entry?.anim) continue;
      const anim = visual.entry.anim;
      const key = atlasAnimKey(kind);
      if (this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: this.anims.generateFrameNames(visual.key, {
          prefix: anim.prefix,
          start: anim.start,
          end: anim.end,
          zeroPad: anim.zeroPad,
        }),
        frameRate: anim.frameRate,
        repeat: -1,
      });
    }
  }

  private drawWorld(displayKmh: number, sprinting: boolean): void {
    const g = this.worldG;
    g.clear();
    drawRouteWorld(g, this.route.route, this.roadScroll);
    this.drawSpeedLines(displayKmh, sprinting);

    if (this.juice.flash > 0) {
      g.fillStyle(this.juice.flashColor, this.juice.flash);
      g.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }
  }

  private drawSpeedLines(displayKmh: number, sprinting: boolean): void {
    const g = this.fxG;
    g.clear();
    const budget = speedLineBudget(this.fps.quality, this.reduceMotion);
    if (!this.juice.juiceEnabled || budget <= 0) return;
    const intensity = speedLineIntensity(displayKmh, sprinting);
    if (intensity <= 0.05) return;
    g.lineStyle(2, 0xf4efe4, 0.12 + intensity * 0.35);
    const count = Math.min(budget, Math.round(6 + intensity * 10));
    const live: SpeedLineParticle[] = [];
    for (let i = 0; i < count; i++) {
      const p = this.speedLines.acquire();
      p.x = 24 + ((i * 47 + this.roadScroll * 3) % (GAME_WIDTH - 48));
      p.y = 180 + ((i * 73 + this.timeSec * 220 * (0.6 + intensity)) % 700);
      p.dx = i % 2 === 0 ? -8 : 8;
      p.dy = 28 + intensity * 24;
      p.alpha = 0.12 + intensity * 0.35;
      live.push(p);
      g.beginPath();
      g.moveTo(p.x, p.y);
      g.lineTo(p.x + p.dx, p.y + p.dy);
      g.strokePath();
    }
    this.speedLines.releaseAll(live);
  }

  private drawActors(cadenceRpm: number): void {
    const g = this.actorG;
    g.clear();
    const snaps = this.crowds.snapshots();
    this.syncLabels(snaps.length + 2);
    const seen = new Set<string>();

    snaps.forEach((crowd, i) => {
      if (!crowd.pose.visible) return;
      const visual = resolveCrowdVisual(this.manifest, crowd.kind, (key) => this.textures.exists(key));
      if (visual.mode === 'atlas' && visual.entry) {
        this.drawCrowdAtlas(crowd.id, crowd.kind, crowd.pose.x, crowd.pose.y, crowd.pose.scale, visual.entry);
        seen.add(crowd.id);
      } else {
        drawCrowdPlaceholder(g, crowd.kind, crowd.pose.x, crowd.pose.y, crowd.pose.scale, this.timeSec);
      }
      const tag = this.labelTexts[i];
      if (!tag) return;
      const prefix = visual.mode === 'placeholder' ? 'PLACEHOLDER · ' : '';
      tag.setText(`${prefix}${crowd.name} · 巡航 ${formatAnchorPercent(crowd.kind)}`);
      tag.setPosition(crowd.pose.x, crowd.pose.y - 58 * crowd.pose.scale);
      tag.setScale(Math.max(0.7, crowd.pose.scale));
      tag.setVisible(shouldShowCrowdLabel(crowd.pose.scale, visual.mode === 'placeholder'));
    });

    for (const [id, sprite] of this.crowdSprites) {
      if (!seen.has(id)) sprite.setVisible(false);
    }

    this.drawGhostActor(cadenceRpm, snaps.length);

    drawRiderPlaceholder(g, VANISH_X, RIDER_Y, cadenceRpm, this.timeSec);
    const riderTag = this.labelTexts[snaps.length + 1];
    if (riderTag) {
      riderTag.setText('PLACEHOLDER · 騎士');
      riderTag.setPosition(VANISH_X, RIDER_Y - 86);
      riderTag.setScale(1);
      riderTag.setVisible(true);
    }

    for (let i = snaps.length + 2; i < this.labelTexts.length; i++) {
      this.labelTexts[i]?.setVisible(false);
    }
  }

  private drawGhostActor(cadenceRpm: number, labelIndex: number): void {
    const tag = this.labelTexts[labelIndex];
    if (!this.ghostRace || !this.activeGhost) {
      tag?.setVisible(false);
      return;
    }
    const sample = interpolateGhost(this.activeGhost, this.progress.elapsedSec);
    if (!sample) {
      tag?.setVisible(false);
      return;
    }
    const gap = ghostGapFromDistances(this.progress.distanceKm, sample.distanceKm);
    const pose = projectGapToScreen(gap, 0.28);
    if (!pose.visible) {
      tag?.setVisible(false);
      return;
    }
    drawGhostRiderPlaceholder(this.actorG, pose.x, pose.y, cadenceRpm, this.timeSec, pose.scale);
    if (tag) {
      tag.setText('PLACEHOLDER · 幽靈車手');
      tag.setPosition(pose.x, pose.y - 70 * pose.scale);
      tag.setScale(Math.max(0.7, pose.scale));
      tag.setVisible(true);
    }
  }

  private drawCrowdAtlas(
    id: string,
    kind: CrowdKind,
    x: number,
    y: number,
    poseScale: number,
    entry: NonNullable<ReturnType<typeof resolveCrowdVisual>['entry']>,
  ): void {
    let sprite = this.crowdSprites.get(id);
    const frame = entry.firstFrame ?? 0;
    if (!sprite) {
      sprite = this.add.sprite(x, y, atlasKey(kind), frame).setDepth(3500);
      this.crowdSprites.set(id, sprite);
    }
    sprite.setTexture(atlasKey(kind), frame);
    sprite.setOrigin(entry.pivot.x, entry.pivot.y);
    sprite.setPosition(x, y);
    sprite.setScale(atlasScaleForPose(poseScale, entry.displayScaleAtRider ?? 1));
    sprite.setVisible(true);
    const animKey = atlasAnimKey(kind);
    if (entry.anim && this.anims.exists(animKey) && sprite.anims.currentAnim?.key !== animKey) {
      sprite.play(animKey);
    }
  }

  private drawHud(sample: ReturnType<PowerSource['update']>, displayKmh: number): void {
    const stats = this.progress.snapshot();
    const metrics = this.metrics.snapshot(sample.ftpWatts, this.weightKg);
    const routeSnap = this.route.snapshot();
    const lead = this.crowds.snapshots().find((c) => c.gap > 0.05);
    const matchRatio = lead?.anchorRatio ?? 0.55;
    const sourceLabel = sample.bleLive
      ? 'BLE'
      : sample.bleLost
        ? '模擬（BLE 中斷）'
        : sample.stale
          ? '模擬（BLE 逾時）'
          : '模擬';
    const phaseLabel = this.session.showingSummary ? '摘要' : this.session.paused ? '暫停' : '騎乘';
    const drafting = this.crowds.isDrafting(sample.ftpRatio);
    const draftLine = draftHudLine(sample.smoothedWatts, drafting);
    const workout = this.lastInterval;
    const workoutLine = workout.active
      ? `${workout.planName} · ${workout.segmentName} · 剩 ${Math.ceil(workout.segmentRemainSec)}s · 目標 ${Math.round(workout.lowRatio * 100)}–${Math.round(workout.highRatio * 100)}% · 達成 ${Math.round(workout.compliance * 100)}% · ${workout.mode === 'erg' ? 'ERG' : '自由'}`
      : '自由騎';
    const fpsTag = this.fps.snapshot().degraded ? `  降級 ${this.fps.quality}` : '';
    const ghostSample = this.activeGhost ? interpolateGhost(this.activeGhost, stats.elapsedSec) : null;
    const ghostGap = ghostSample ? ghostGapFromDistances(stats.distanceKm, ghostSample.distanceKm) : 0;
    this.hudText.setColor('#f4efe4');
    this.hudText.setText(
      formatRideHud({
        smoothedWatts: sample.smoothedWatts,
        ftpRatio: sample.ftpRatio,
        displayKmh,
        sprinting: sample.sprinting,
        zoneId: sample.zoneId,
        zoneName: sample.zoneName,
        cadenceRpm: sample.cadenceRpm,
        ftpWatts: sample.ftpWatts,
        sourceLabel,
        phaseLabel,
        matchRatio,
        npWatts: metrics.npWatts,
        routeName: routeSnap.routeName,
        gradeLabel: routeSnap.gradeLabel,
        remainKm: routeSnap.remainKm,
        stageName: stats.stageName,
        distanceKm: stats.distanceKm,
        elapsedSec: stats.elapsedSec,
        fpsTag,
        overtakes: stats.overtakes,
        overtaken: stats.overtaken,
        dropped: stats.dropped,
        escorts: stats.escorts,
        drafts: stats.drafts,
        catchups: stats.catchups,
        workoutLine,
        draftLine,
        colorVision: this.colorVision,
        heartRateBpm: this.lastHrBpm,
        hrZoneId: this.lastHrZoneId,
        hrZoneName: this.lastHrZoneName,
        hrLive: this.lastHrLive,
        decouplingLabel: this.decouple.snapshot().label,
        weatherId: this.weatherId,
        ghostLine: ghostHudLine({
          racing: this.ghostRace,
          hasGhost: Boolean(this.activeGhost),
          gap: ghostGap,
          ghostWatts: ghostSample?.watts ?? 0,
        }),
      }),
    );
    this.hudText.setBackgroundColor('#0e1412cc');

    if (this.time.now < this.juice.bannerUntil && this.juice.banner) {
      this.bannerText.setText(this.juice.banner).setVisible(true);
    } else {
      this.bannerText.setVisible(false);
    }
  }

  private syncLabels(count: number): void {
    while (this.labelTexts.length < count) {
      const t = this.add
        .text(0, 0, '', {
          fontFamily: 'Noto Sans TC, PingFang TC, sans-serif',
          fontSize: '11px',
          color: '#1a1408',
          backgroundColor: '#f4efe4cc',
          padding: { x: 4, y: 2 },
        })
        .setOrigin(0.5, 1)
        .setDepth(4000);
      this.labelTexts.push(t);
    }
  }

  private exposeDebug(): void {
    const sample = this.power.update(0);
    const routeSnap = this.route.snapshot();
    (window as unknown as { __rideDebug?: unknown }).__rideDebug = {
      ftpRatio: sample.ftpRatio,
      watts: sample.smoothedWatts,
      zone: sample.zoneId,
      sprinting: sample.sprinting,
      phase: this.session.phase,
      bleLost: sample.bleLost,
      workout: this.lastInterval,
      metrics: this.metrics.snapshot(sample.ftpWatts, this.weightKg),
      route: routeSnap,
      fps: this.fps.snapshot(),
      weather: this.weatherId,
      heartRate: this.lastHrBpm,
      decoupling: this.decouple.snapshot(),
      ghost: this.activeGhost
        ? { routeId: this.activeGhost.routeId, distanceKm: this.activeGhost.distanceKm, gap: this.lastGhostGap }
        : null,
      crowds: this.crowds.snapshots().map((c) => ({
        id: c.id,
        kind: c.kind,
        gap: c.gap,
        y: c.pose.y,
        scale: c.pose.scale,
        anchorRatio: c.anchorRatio,
      })),
      stats: this.progress.snapshot(),
    };
  }
}
