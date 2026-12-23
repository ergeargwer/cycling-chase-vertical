/**
 * 簡易物件池：取得／歸還，避免每幀配置。
 * 歸還時可選擇 reset；超過 maxIdle 的物件直接丟棄。
 */
export class ObjectPool<T> {
  private readonly idle: T[] = [];
  created = 0;
  acquired = 0;
  released = 0;

  constructor(
    private readonly factory: () => T,
    private readonly reset?: (item: T) => void,
    private readonly maxIdle = 64,
  ) {}

  get idleCount(): number {
    return this.idle.length;
  }

  acquire(): T {
    this.acquired += 1;
    const item = this.idle.pop();
    if (item) return item;
    this.created += 1;
    return this.factory();
  }

  release(item: T): void {
    this.reset?.(item);
    this.released += 1;
    if (this.idle.length >= this.maxIdle) return;
    this.idle.push(item);
  }

  releaseAll(items: T[]): void {
    for (const item of items) this.release(item);
    items.length = 0;
  }

  prewarm(count: number): void {
    const n = Math.max(0, Math.floor(count));
    for (let i = 0; i < n; i++) {
      if (this.idle.length >= this.maxIdle) break;
      this.created += 1;
      this.idle.push(this.factory());
    }
  }
}

export interface SpeedLineParticle {
  x: number;
  y: number;
  dx: number;
  dy: number;
  alpha: number;
}

export function createSpeedLinePool(maxIdle = 48): ObjectPool<SpeedLineParticle> {
  return new ObjectPool<SpeedLineParticle>(
    () => ({ x: 0, y: 0, dx: 0, dy: 0, alpha: 0 }),
    (p) => {
      p.x = 0;
      p.y = 0;
      p.dx = 0;
      p.dy = 0;
      p.alpha = 0;
    },
    maxIdle,
  );
}
