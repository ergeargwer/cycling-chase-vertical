import { describe, expect, it } from 'vitest';
import { resolveCrowdVisual, atlasScaleForPose } from '../assets/CrowdVisual';
import { resolveAssetMode, type AssetManifest } from '../assets/AssetCatalog';
import { describeBleDisconnect, describeBleError } from '../ble/errors';
import { KEYBOARD_HELP, mapKeyboardEvent } from '../input/keyboardMap';
import { PowerSource } from '../power/PowerSource';
import { projectGapToScreen } from '../world/projection';
import { detectPassEvents, type CrowdTrackState } from '../events/PassDetector';

const manifest: AssetManifest = {
  pipeline: 'test',
  status: 'placeholder-only',
  note: '',
  crowds: [
    {
      id: 'marathon',
      available: false,
      textureUrl: 'assets/marathon/marathon-crowd.png',
      atlasUrl: 'assets/marathon/marathon-crowd.json',
      pivot: { x: 0.5, y: 0.95 },
    },
    {
      id: 'peloton',
      available: true,
      textureUrl: 'assets/peloton/cycling-peloton.png',
      atlasUrl: 'assets/peloton/cycling-peloton.json',
      pivot: { x: 0.5, y: 0.94 },
      displayScaleAtRider: 0.8,
    },
  ],
};

describe('鍵盤對照', () => {
  it('功率、暫停、摘要鍵都有對應動作', () => {
    expect(mapKeyboardEvent('ArrowUp')).toEqual({ type: 'nudgeWatts', delta: 5 });
    expect(mapKeyboardEvent('Digit4')).toEqual({ type: 'setRatio', ratio: 0.8 });
    expect(mapKeyboardEvent('Space')).toEqual({ type: 'togglePause' });
    expect(mapKeyboardEvent('KeyP')).toEqual({ type: 'togglePause' });
    expect(mapKeyboardEvent('Escape')).toEqual({ type: 'pause' });
    expect(mapKeyboardEvent('KeyE')).toEqual({ type: 'endSession' });
    expect(mapKeyboardEvent('KeyR')).toEqual({ type: 'restartSession' });
    expect(mapKeyboardEvent('KeyM')).toEqual({ type: 'toggleMute' });
    expect(mapKeyboardEvent('KeyG')).toEqual({ type: 'toggleErg' });
    expect(KEYBOARD_HELP.some((row) => row.keys.includes('Space'))).toBe(true);
  });
});

describe('BLE 錯誤與斷線回退', () => {
  it('使用者取消選裝置時回模擬且可恢復', () => {
    const err = new Error('User cancelled the requestDevice() chooser.');
    err.name = 'NotFoundError';
    const info = describeBleError(err);
    expect(info.kind).toBe('cancelled');
    expect(info.recoverable).toBe(true);
    expect(info.message).toContain('模擬功率');
  });

  it('意外斷線說明包含改回模擬', () => {
    const info = describeBleDisconnect('Kickr');
    expect(info.kind).toBe('disconnected');
    expect(info.message).toContain('Kickr');
    expect(info.message).toContain('模擬功率');
  });

  it('markBleLost 立刻改回模擬，不必等逾時', () => {
    const src = new PowerSource();
    src.simulator.setWatts(110);
    src.ingestBle({ powerWatts: 260, timestamp: 1000, source: 'ftms' });
    expect(src.update(1, 1100).bleLive).toBe(true);
    src.markBleLost();
    const snap = src.update(1, 1200);
    expect(snap.bleLive).toBe(false);
    expect(snap.bleLost).toBe(true);
    expect(snap.source).toBe('simulation');
    expect(snap.powerWatts).toBe(110);
  });
});

describe('placeholder 替換與遠近縮放', () => {
  it('available=false 時維持 placeholder', () => {
    expect(resolveAssetMode(manifest, 'marathon')).toBe('placeholder');
    const visual = resolveCrowdVisual(manifest, 'marathon', () => true);
    expect(visual.mode).toBe('placeholder');
  });

  it('宣告 atlas 但貼圖缺失時回退 placeholder', () => {
    const visual = resolveCrowdVisual(manifest, 'peloton', () => false);
    expect(visual.mode).toBe('placeholder');
    expect(visual.reason).toContain('缺失');
  });

  it('atlas 可用時才切換，縮放隨 gap 變大', () => {
    const visual = resolveCrowdVisual(manifest, 'peloton', () => true);
    expect(visual.mode).toBe('atlas');
    const far = projectGapToScreen(0.85, 0);
    const near = projectGapToScreen(0.2, 0);
    expect(atlasScaleForPose(near.scale, 0.8)).toBeGreaterThan(atlasScaleForPose(far.scale, 0.8));
    expect(near.scale).toBeGreaterThan(far.scale);
  });
});

describe('分組事件門檻', () => {
  function track(partial: Partial<CrowdTrackState> = {}): CrowdTrackState {
    return {
      id: 'peloton-1',
      kind: 'peloton',
      gap: 0.01,
      prevGap: 0.05,
      matchHoldSec: 0,
      escortFired: false,
      resolved: false,
      anchorRatio: 0.64,
      ...partial,
    };
  }

  it('集團巡航 64% 時，58% 追上不算超越', () => {
    const events = detectPassEvents(track(), 0.58, 0.016, 1000);
    expect(events.some((e) => e.type === 'overtake')).toBe(false);
  });

  it('集團巡航 64% 時，80% 追上算超越', () => {
    const events = detectPassEvents(track(), 0.8, 0.016, 1000);
    expect(events.some((e) => e.type === 'overtake')).toBe(true);
  });

  it('繞境 48% 維持足夠時間可觸發同行', () => {
    const crowd = track({
      id: 'baishatun-1',
      kind: 'baishatun',
      gap: 0.3,
      prevGap: 0.3,
      matchHoldSec: 1.9,
      anchorRatio: 0.48,
    });
    const events = detectPassEvents(crowd, 0.48, 0.2, 2000);
    expect(events.some((e) => e.type === 'escort')).toBe(true);
  });
});
