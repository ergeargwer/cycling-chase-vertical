export interface ThreeHudState {
  watts: number;
  ftpRatio: number;
  kmh: number;
  zoneId: string;
  zoneName: string;
  cadenceRpm: number;
  fps: number;
  sourceLabel: string;
  banner: string;
  routeName: string;
  gradeLabel: string;
  dayPhase: string;
  workoutLines: string[];
  workoutInBand: boolean;
  workoutActive: boolean;
  npWatts: number;
  tss: number;
  fallbackNote: string;
}

export class ThreeHudOverlay {
  readonly root: HTMLElement;
  private readonly stats: HTMLElement;
  private readonly workout: HTMLElement;
  private readonly banner: HTMLElement;
  private readonly fps: HTMLElement;
  private readonly note: HTMLElement;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'three-hud';
    this.root.innerHTML = `
      <div class="three-hud-stats"></div>
      <div class="three-hud-workout" hidden></div>
      <div class="three-hud-banner" hidden></div>
      <div class="three-hud-fps"></div>
      <div class="three-hud-note">3D PLACEHOLDER · 街屋 GLB · 人群／騎士為程式幾何</div>
    `;
    parent.appendChild(this.root);
    this.stats = this.root.querySelector('.three-hud-stats')!;
    this.workout = this.root.querySelector('.three-hud-workout')!;
    this.banner = this.root.querySelector('.three-hud-banner')!;
    this.fps = this.root.querySelector('.three-hud-fps')!;
    this.note = this.root.querySelector('.three-hud-note')!;
  }

  render(state: ThreeHudState): void {
    this.stats.textContent = [
      `${Math.round(state.watts)} W · ${Math.round(state.ftpRatio * 100)}% FTP`,
      `${Number(state.kmh || 0).toFixed(1)} km/h · ${Math.round(state.cadenceRpm)} rpm`,
      `${state.zoneId} ${state.zoneName}`,
      `${state.routeName} · 坡度 ${state.gradeLabel} · ${state.dayPhase}`,
      `NP ${Math.round(state.npWatts)} W · TSS ${state.tss.toFixed(1)}`,
      state.sourceLabel,
    ].join('\n');
    this.note.textContent = state.fallbackNote
      ? `3D PLACEHOLDER · ${state.fallbackNote}`
      : '3D PLACEHOLDER · 街屋 GLB · 人群／騎士為程式幾何';
    this.fps.textContent = `${Number(state.fps || 0).toFixed(0)} FPS`;
    if (state.workoutActive) {
      this.workout.hidden = false;
      this.workout.textContent = state.workoutLines.join('\n');
      this.workout.dataset.band = state.workoutInBand ? 'in' : 'out';
    } else {
      this.workout.hidden = true;
      this.workout.textContent = '';
    }
    if (state.banner) {
      this.banner.hidden = false;
      this.banner.textContent = state.banner;
    } else {
      this.banner.hidden = true;
    }
  }

  dispose(): void {
    this.root.remove();
  }
}
