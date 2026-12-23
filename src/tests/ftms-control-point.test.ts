import { describe, expect, it } from 'vitest';
import { SerialCommandQueue } from '../ble/commandQueue';
import { commandsAfterReset, encodeRequestControl, encodeReset, encodeSetTargetPower, requiresControl } from '../ble/ftmsControlPoint';

describe('FTMS Control Point', () => {
  it('Reset 之後必須重新 Request Control', () => {
    const after = commandsAfterReset();
    expect(after[0]!.opcode).toBe(encodeRequestControl().opcode);
    expect(after[0]!.label).toBe('Request Control');
  });

  it('除 Request Control 外都需要先取得控制權', () => {
    expect(requiresControl(encodeRequestControl().opcode)).toBe(false);
    expect(requiresControl(encodeReset().opcode)).toBe(true);
    expect(requiresControl(encodeSetTargetPower(180).opcode)).toBe(true);
  });

  it('Set Target Power 以 little-endian 編碼瓦數', () => {
    const cmd = encodeSetTargetPower(300);
    expect(Array.from(cmd.payload)).toEqual([0x05, 0x2c, 0x01]);
  });

  it('指令序列化：同時只寫一筆，且 write 完成即繼續（不等 indication）', async () => {
    const order: string[] = [];
    let inflight = 0;
    let maxInflight = 0;
    const queue = new SerialCommandQueue(async (bytes) => {
      inflight += 1;
      maxInflight = Math.max(maxInflight, inflight);
      order.push(`start-${bytes[0]}`);
      await new Promise((r) => setTimeout(r, 20));
      order.push(`end-${bytes[0]}`);
      inflight -= 1;
    }, 0);

    queue.enqueue(encodeRequestControl().payload, 'a');
    queue.enqueue(encodeReset().payload, 'b');
    await new Promise((r) => setTimeout(r, 80));
    expect(maxInflight).toBe(1);
    expect(order).toEqual(['start-0', 'end-0', 'start-1', 'end-1']);
    queue.dispose();
  });
});
