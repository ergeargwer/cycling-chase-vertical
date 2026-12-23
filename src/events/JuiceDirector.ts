import type Phaser from 'phaser';
import { eventBanner, type RideEvent } from './PassDetector';
import { ComboTracker, shakeSpec } from '../juice/JuiceFx';
import type { ShakeLevel } from '../storage/SaveStore';

export class JuiceDirector {
  banner = '';
  bannerUntil = 0;
  flash = 0;
  flashColor = 0xffffff;
  combo = 0;
  shakeLevel: ShakeLevel = 'medium';
  juiceEnabled = true;
  reduceMotion = false;
  flashEnabled = true;
  shakeEnabled = true;
  readonly comboTracker = new ComboTracker();

  applyPrefs(opts: {
    shake: ShakeLevel;
    juiceEnabled: boolean;
    reduceMotion?: boolean;
    flashEnabled?: boolean;
    shakeEnabled?: boolean;
  }): void {
    this.shakeLevel = opts.shake;
    this.juiceEnabled = opts.juiceEnabled;
    this.reduceMotion = Boolean(opts.reduceMotion);
    this.flashEnabled = opts.flashEnabled !== false;
    this.shakeEnabled = opts.shakeEnabled !== false;
  }

  reset(): void {
    this.banner = '';
    this.bannerUntil = 0;
    this.flash = 0;
    this.combo = 0;
    this.comboTracker.reset();
  }

  trigger(scene: Phaser.Scene, event: RideEvent, nowMs: number, windSuffix = ''): void {
    this.combo = this.comboTracker.note(event, nowMs);
    this.banner = eventBanner(event, windSuffix);
    if (this.combo >= 2 && event.type === 'overtake' && event.kind !== 'baishatun') {
      this.banner = `${this.banner}  ×${this.combo}`;
    }
    this.bannerUntil = nowMs + 1400;

    const allowFlash = this.juiceEnabled && !this.reduceMotion && this.flashEnabled;
    if (!allowFlash) {
      this.flash = 0;
    } else if (event.type === 'overtake') {
      this.flash = event.kind === 'baishatun' ? 0.2 : 0.28;
      this.flashColor = event.kind === 'baishatun' ? 0xf2c14e : 0xf4efe4;
    } else if (event.type === 'overtaken') {
      this.flash = 0.22;
      this.flashColor = 0x7bdff2;
    } else if (event.type === 'dropped') {
      this.flash = 0.18;
      this.flashColor = 0x94a3b8;
    } else if (event.type === 'escort') {
      this.flash = 0.16;
      this.flashColor = event.kind === 'baishatun' ? 0xe85d8a : 0xf0b429;
    } else if (event.type === 'draft') {
      this.flash = 0.14;
      this.flashColor = 0x86efac;
    } else if (event.type === 'catchup') {
      this.flash = 0.18;
      this.flashColor = event.kind === 'baishatun' ? 0xf2c14e : 0xfde68a;
    }

    const shake = shakeSpec(this.shakeLevel, this.combo >= 3 && event.type === 'overtake' ? 'combo' : event.type);
    if (!this.shakeEnabled || this.reduceMotion) return;
    if (shake && event.kind !== 'baishatun') {
      scene.cameras.main.shake(shake.durationMs, shake.intensity);
    } else if (shake && event.kind === 'baishatun' && event.type === 'escort') {
      scene.cameras.main.shake(Math.min(shake.durationMs, 40), shake.intensity * 0.4);
    }
  }

  triggerMilestone(scene: Phaser.Scene, label: string, nowMs: number): void {
    this.banner = label;
    this.bannerUntil = nowMs + 1600;
    if (!this.juiceEnabled || this.reduceMotion) return;
    if (this.flashEnabled) {
      this.flash = 0.2;
      this.flashColor = 0xf0b429;
    }
    const shake = shakeSpec(this.shakeLevel, 'milestone');
    if (shake && this.shakeEnabled) scene.cameras.main.shake(shake.durationMs, shake.intensity);
  }

  update(dt: number): void {
    this.flash = Math.max(0, this.flash - dt * 0.9);
  }
}
