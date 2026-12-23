/**
 * FTMS Control Point 指令序列化。
 * GATT 同一時間只允許一筆寫入；本佇列保證不重疊。
 * 「不等 ack」：write 成功即視為送出，不阻塞遊戲迴圈等待 0x80 indication。
 * indication 另路由記錄與錯誤恢復。
 */

export interface QueuedWrite {
  bytes: Uint8Array;
  label: string;
}

export type WriteFn = (bytes: Uint8Array) => Promise<void>;

export class SerialCommandQueue {
  private queue: QueuedWrite[] = [];
  private writing = false;
  private disposed = false;
  lastError: string | null = null;
  lastSent: string | null = null;

  constructor(
    private readonly write: WriteFn,
    private readonly gapMs = 80,
  ) {}

  get pending(): number {
    return this.queue.length + (this.writing ? 1 : 0);
  }

  enqueue(bytes: Uint8Array, label: string): void {
    if (this.disposed) return;
    this.queue.push({ bytes, label });
    void this.pump();
  }

  clear(): void {
    this.queue = [];
  }

  dispose(): void {
    this.disposed = true;
    this.queue = [];
  }

  private async pump(): Promise<void> {
    if (this.writing || this.disposed) return;
    const next = this.queue.shift();
    if (!next) return;
    this.writing = true;
    try {
      await this.write(next.bytes);
      this.lastSent = next.label;
      this.lastError = null;
    } catch (err) {
      this.lastError = err instanceof Error ? err.message : String(err);
    } finally {
      this.writing = false;
      if (this.gapMs > 0) {
        await delay(this.gapMs);
      }
      if (!this.disposed) void this.pump();
    }
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
