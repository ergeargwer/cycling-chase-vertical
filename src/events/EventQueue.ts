import type { RideEvent, RideEventType } from './PassDetector';

const COOLDOWN_MS: Record<RideEventType, number> = {
  overtake: 700,
  overtaken: 900,
  dropped: 1600,
  escort: 2400,
  draft: 3200,
  catchup: 1800,
};

const PRESENT_GAP_MS = 420;

/**
 * 事件佇列：同類冷卻避免洗版；呈現端一次只吐一則，間隔 PRESENT_GAP_MS。
 * 進度計數使用 enqueue 當下被接受的事件，不受呈現延遲影響。
 */
export class EventQueue {
  private pending: RideEvent[] = [];
  private cooldownUntil = new Map<string, number>();
  private lastPresentAt = Number.NEGATIVE_INFINITY;
  acceptedTotal = 0;
  droppedByCooldown = 0;

  reset(): void {
    this.pending = [];
    this.cooldownUntil.clear();
    this.lastPresentAt = Number.NEGATIVE_INFINITY;
    this.acceptedTotal = 0;
    this.droppedByCooldown = 0;
  }

  enqueue(events: RideEvent[], nowMs: number): RideEvent[] {
    const accepted: RideEvent[] = [];
    for (const event of events) {
      const key = `${event.type}:${event.kind}`;
      const until = this.cooldownUntil.get(key) ?? 0;
      if (nowMs < until) {
        this.droppedByCooldown += 1;
        continue;
      }
      this.cooldownUntil.set(key, nowMs + COOLDOWN_MS[event.type]);
      this.pending.push(event);
      accepted.push(event);
      this.acceptedTotal += 1;
    }
    return accepted;
  }

  presentNext(nowMs: number): RideEvent | null {
    if (this.pending.length === 0) return null;
    if (nowMs - this.lastPresentAt < PRESENT_GAP_MS) return null;
    const next = this.pending.shift() ?? null;
    if (next) this.lastPresentAt = nowMs;
    return next;
  }

  get pendingCount(): number {
    return this.pending.length;
  }

  cooldownMs(type: RideEventType): number {
    return COOLDOWN_MS[type];
  }
}
