import { AUDIO_CUES, bgmLayerForCadence, type AudioCueId, type BgmLayer } from './audioCues';

type AudioContextCtor = typeof AudioContext;

/**
 * Web Audio 合成 placeholder。無 AudioContext 或靜音時全部 no-op。
 * 需使用者手勢後 unlock() 才能出聲。
 */
export class AudioEngine {
  muted = false;
  unlocked = false;
  currentLayer: BgmLayer = bgmLayerForCadence(0);
  lastCue: AudioCueId | null = null;
  private ctx: AudioContext | null = null;
  private bgmTimer: ReturnType<typeof setInterval> | null = null;
  private bgmGain: GainNode | null = null;

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.bgmGain) this.bgmGain.gain.value = muted ? 0 : 0.025;
    if (muted) this.stopBgm();
    else if (this.unlocked) this.startBgm();
  }

  unlock(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') void ctx.resume();
    this.unlocked = true;
    if (!this.muted) this.startBgm();
  }

  playCue(id: AudioCueId): void {
    this.lastCue = id;
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.unlocked) return;
    const cue = AUDIO_CUES[id];
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = cue.type;
    osc.frequency.value = cue.freqHz;
    gain.gain.value = cue.gain;
    osc.connect(gain);
    gain.connect(ctx.destination);
    const now = ctx.currentTime;
    gain.gain.setValueAtTime(cue.gain, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + cue.durationSec);
    osc.start(now);
    osc.stop(now + cue.durationSec + 0.02);
  }

  setCadence(cadenceRpm: number): void {
    const layer = bgmLayerForCadence(cadenceRpm);
    if (layer.id === this.currentLayer.id) return;
    this.currentLayer = layer;
    if (!this.muted && this.unlocked) this.startBgm();
  }

  dispose(): void {
    this.stopBgm();
    void this.ctx?.close();
    this.ctx = null;
    this.unlocked = false;
  }

  private startBgm(): void {
    this.stopBgm();
    const ctx = this.ensureContext();
    if (!ctx || this.muted) return;
    this.bgmGain = ctx.createGain();
    this.bgmGain.gain.value = 0.025;
    this.bgmGain.connect(ctx.destination);
    const beatMs = 60000 / this.currentLayer.bpm;
    this.bgmTimer = setInterval(() => this.pulse(), beatMs);
  }

  private pulse(): void {
    const ctx = this.ctx;
    if (!ctx || !this.bgmGain || this.muted) return;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = this.currentLayer.id === 'drive' ? 196 : 146;
    osc.connect(this.bgmGain);
    const now = ctx.currentTime;
    osc.start(now);
    osc.stop(now + 0.05);
  }

  private stopBgm(): void {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    this.bgmGain = null;
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    const ctor = audioContextCtor();
    if (!ctor) return null;
    try {
      this.ctx = new ctor();
      return this.ctx;
    } catch {
      return null;
    }
  }
}

function audioContextCtor(): AudioContextCtor | null {
  const g = globalThis as typeof globalThis & { webkitAudioContext?: AudioContextCtor };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}
