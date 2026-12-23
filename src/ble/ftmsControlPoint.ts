/** FTMS Fitness Machine Control Point 0x2AD9 opcodes. */
export const FTMS_OP = {
  requestControl: 0x00,
  reset: 0x01,
  setTargetPower: 0x05,
  startOrResume: 0x07,
  stopOrPause: 0x08,
} as const;

export type FtmsOpcode = (typeof FTMS_OP)[keyof typeof FTMS_OP];

export interface FtmsCommand {
  opcode: FtmsOpcode;
  payload: Uint8Array;
  label: string;
}

export function encodeRequestControl(): FtmsCommand {
  return { opcode: FTMS_OP.requestControl, payload: Uint8Array.of(0x00), label: 'Request Control' };
}

export function encodeReset(): FtmsCommand {
  return { opcode: FTMS_OP.reset, payload: Uint8Array.of(0x01), label: 'Reset' };
}

export function encodeStartOrResume(): FtmsCommand {
  return { opcode: FTMS_OP.startOrResume, payload: Uint8Array.of(0x07), label: 'Start/Resume' };
}

export function encodeStopOrPause(): FtmsCommand {
  return { opcode: FTMS_OP.stopOrPause, payload: Uint8Array.of(0x08, 0x01), label: 'Stop' };
}

export function encodeSetTargetPower(watts: number): FtmsCommand {
  const w = Math.max(0, Math.round(watts));
  return {
    opcode: FTMS_OP.setTargetPower,
    payload: Uint8Array.of(0x05, w & 0xff, (w >> 8) & 0xff),
    label: `Set Target Power ${w}W`,
  };
}

/**
 * Reset 之後控制權失效，必須重新 Request Control，才能再送其他指令。
 * 回傳應接在 Reset 之後的指令序列（不含 Reset 本身）。
 */
export function commandsAfterReset(): FtmsCommand[] {
  return [encodeRequestControl(), encodeStartOrResume()];
}

export function requiresControl(opcode: number): boolean {
  return opcode !== FTMS_OP.requestControl;
}
