export type KeyboardAction =
  | { type: 'nudgeWatts'; delta: number }
  | { type: 'setRatio'; ratio: number }
  | { type: 'togglePause' }
  | { type: 'pause' }
  | { type: 'endSession' }
  | { type: 'restartSession' }
  | { type: 'toggleMute' }
  | { type: 'toggleErg' };

export interface KeyboardHelpRow {
  keys: string;
  action: string;
}

/** 畫面與 README 共用的操作說明。 */
export const KEYBOARD_HELP: KeyboardHelpRow[] = [
  { keys: '↑ / W', action: '功率 +5 W' },
  { keys: '↓ / S', action: '功率 −5 W' },
  { keys: '1', action: '40% FTP' },
  { keys: '2', action: '55% FTP' },
  { keys: '3', action: '70% FTP' },
  { keys: '4', action: '80% FTP' },
  { keys: '5', action: '100% FTP' },
  { keys: 'Space / P', action: '暫停／繼續' },
  { keys: 'Esc', action: '暫停' },
  { keys: 'E', action: '結束本節並顯示摘要' },
  { keys: 'R', action: '摘要畫面再騎一節' },
  { keys: 'M', action: '靜音／取消靜音' },
  { keys: 'G', action: 'ERG／自由模式' },
];

export function isTypingTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as { tagName?: string; isContentEditable?: boolean };
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

export function mapKeyboardEvent(code: string): KeyboardAction | null {
  switch (code) {
    case 'ArrowUp':
    case 'KeyW':
      return { type: 'nudgeWatts', delta: 5 };
    case 'ArrowDown':
    case 'KeyS':
      return { type: 'nudgeWatts', delta: -5 };
    case 'Digit1':
    case 'Numpad1':
      return { type: 'setRatio', ratio: 0.4 };
    case 'Digit2':
    case 'Numpad2':
      return { type: 'setRatio', ratio: 0.55 };
    case 'Digit3':
    case 'Numpad3':
      return { type: 'setRatio', ratio: 0.7 };
    case 'Digit4':
    case 'Numpad4':
      return { type: 'setRatio', ratio: 0.8 };
    case 'Digit5':
    case 'Numpad5':
      return { type: 'setRatio', ratio: 1 };
    case 'Space':
    case 'KeyP':
      return { type: 'togglePause' };
    case 'Escape':
      return { type: 'pause' };
    case 'KeyE':
      return { type: 'endSession' };
    case 'KeyR':
      return { type: 'restartSession' };
    case 'KeyM':
      return { type: 'toggleMute' };
    case 'KeyG':
      return { type: 'toggleErg' };
    default:
      return null;
  }
}

export function keyboardHelpText(): string {
  return KEYBOARD_HELP.map((row) => `${row.keys} ${row.action}`).join(' · ');
}
