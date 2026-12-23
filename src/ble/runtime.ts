export function isWebBluetoothSupported(): boolean {
  try {
    const nav = globalThis.navigator as Navigator & { bluetooth?: unknown };
    return typeof nav !== 'undefined' && !!nav.bluetooth;
  } catch {
    return false;
  }
}

export function bluetoothUnavailableReason(): string | null {
  if (typeof globalThis.navigator === 'undefined') return '非瀏覽器環境';
  if (!isWebBluetoothSupported()) return '此瀏覽器不支援 Web Bluetooth（請用桌面 Chrome／Edge，且需 localhost 或 HTTPS）';
  if (typeof globalThis.isSecureContext === 'boolean' && !globalThis.isSecureContext) {
    return 'Web Bluetooth 需要安全內容（localhost 或 HTTPS）';
  }
  return null;
}
