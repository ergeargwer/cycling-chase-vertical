import { formatBuildingLoadProgress, type BuildingLoadProgress } from './buildingLoad';

export class ThreeLoadOverlay {
  readonly root: HTMLElement;
  private readonly label: HTMLElement;
  private readonly fill: HTMLElement;

  constructor(parent: HTMLElement) {
    this.root = document.createElement('div');
    this.root.id = 'three-load';
    this.root.setAttribute('role', 'status');
    this.root.innerHTML = `
      <div class="three-load-card">
        <p class="three-load-label">載入街屋 0 / 6</p>
        <div class="three-load-bar"><div class="three-load-fill"></div></div>
      </div>
    `;
    parent.appendChild(this.root);
    this.label = this.root.querySelector('.three-load-label')!;
    this.fill = this.root.querySelector('.three-load-fill')!;
  }

  render(progress: BuildingLoadProgress): void {
    this.root.hidden = false;
    this.label.textContent = formatBuildingLoadProgress(progress);
    this.fill.style.width = `${Math.round(progress.ratio * 100)}%`;
    this.root.dataset.fallback = progress.usingFallback ? 'true' : 'false';
  }

  hideSoon(delayMs = 700): void {
    window.setTimeout(() => {
      this.root.hidden = true;
    }, delayMs);
  }

  dispose(): void {
    this.root.remove();
  }
}
