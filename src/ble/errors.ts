export type BleErrorKind =
  | 'unavailable'
  | 'insecure'
  | 'cancelled'
  | 'not-found'
  | 'network'
  | 'security'
  | 'gatt'
  | 'no-characteristic'
  | 'disconnected'
  | 'unknown';

export interface BleErrorInfo {
  kind: BleErrorKind;
  message: string;
  recoverable: true;
}

function errorName(err: unknown): string {
  if (err && typeof err === 'object' && 'name' in err && typeof (err as { name: unknown }).name === 'string') {
    return (err as { name: string }).name;
  }
  return '';
}

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  return String(err ?? '');
}

/**
 * 把 Web Bluetooth / GATT 例外轉成可顯示的繁中說明。
 * 一律 recoverable：遊戲改回模擬功率，不中斷騎乘。
 */
export function describeBleError(err: unknown): BleErrorInfo {
  const name = errorName(err);
  const raw = errorMessage(err);
  const lower = `${name} ${raw}`.toLowerCase();

  if (raw.includes('不支援 Web Bluetooth') || raw.includes('非瀏覽器')) {
    return { kind: 'unavailable', message: raw, recoverable: true };
  }
  if (raw.includes('安全內容') || raw.includes('localhost')) {
    return { kind: 'insecure', message: raw, recoverable: true };
  }
  if (name === 'NotFoundError' || lower.includes('user cancelled') || lower.includes('canceled') || lower.includes('cancelled')) {
    return {
      kind: 'cancelled',
      message: '已取消選擇裝置，繼續使用模擬功率。',
      recoverable: true,
    };
  }
  if (name === 'SecurityError' || lower.includes('secure context')) {
    return {
      kind: 'security',
      message: 'Web Bluetooth 需要安全內容（localhost 或 HTTPS），已改回模擬功率。',
      recoverable: true,
    };
  }
  if (name === 'NetworkError' || lower.includes('network')) {
    return {
      kind: 'network',
      message: '訓練台連線失敗，請靠近裝置後重試。目前使用模擬功率。',
      recoverable: true,
    };
  }
  if (raw.includes('找不到 FTMS') || raw.includes('找不到')) {
    return {
      kind: 'no-characteristic',
      message: '找不到 FTMS Indoor Bike Data 或 Cycling Power 特性，已改回模擬功率。',
      recoverable: true,
    };
  }
  if (name === 'InvalidStateError' || lower.includes('gatt') || lower.includes('disconnect')) {
    return {
      kind: 'gatt',
      message: '訓練台 GATT 連線中斷，已改回模擬功率。',
      recoverable: true,
    };
  }
  if (raw) {
    return { kind: 'unknown', message: `${raw}（已改回模擬功率）`, recoverable: true };
  }
  return { kind: 'unknown', message: '訓練台連線發生錯誤，已改回模擬功率。', recoverable: true };
}

export function describeBleDisconnect(deviceName?: string): BleErrorInfo {
  const who = deviceName && deviceName.trim() ? deviceName.trim() : '訓練台';
  return {
    kind: 'disconnected',
    message: `${who} 已中斷，改回模擬功率。可重新連接。`,
    recoverable: true,
  };
}
