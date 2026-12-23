import type { RideEventType } from '../events/PassDetector';
import type { CrowdKind } from '../config/crowds';

export type AudioCueId =
  | 'overtake'
  | 'overtake-soft'
  | 'overtaken'
  | 'dropped'
  | 'escort'
  | 'draft'
  | 'catchup'
  | 'sprint'
  | 'milestone'
  | 'combo'
  | 'workout-segment'
  | 'ui';

export interface AudioCue {
  id: AudioCueId;
  label: string;
  freqHz: number;
  durationSec: number;
  type: OscillatorType;
  gain: number;
}

export const AUDIO_CUES: Record<AudioCueId, AudioCue> = {
  overtake: { id: 'overtake', label: '超越', freqHz: 660, durationSec: 0.16, type: 'triangle', gain: 0.08 },
  'overtake-soft': {
    id: 'overtake-soft',
    label: '輕聲超越繞境',
    freqHz: 392,
    durationSec: 0.22,
    type: 'sine',
    gain: 0.05,
  },
  overtaken: { id: 'overtaken', label: '被超越', freqHz: 330, durationSec: 0.18, type: 'sine', gain: 0.07 },
  dropped: { id: 'dropped', label: '掉隊／拉開', freqHz: 220, durationSec: 0.24, type: 'sine', gain: 0.06 },
  escort: { id: 'escort', label: '同行／咬住', freqHz: 523, durationSec: 0.28, type: 'sine', gain: 0.06 },
  draft: { id: 'draft', label: '集團吸入', freqHz: 587, durationSec: 0.2, type: 'triangle', gain: 0.06 },
  catchup: { id: 'catchup', label: '追趕', freqHz: 494, durationSec: 0.16, type: 'square', gain: 0.04 },
  sprint: { id: 'sprint', label: '衝刺', freqHz: 784, durationSec: 0.12, type: 'sawtooth', gain: 0.05 },
  milestone: { id: 'milestone', label: '里程碑', freqHz: 698, durationSec: 0.3, type: 'triangle', gain: 0.07 },
  combo: { id: 'combo', label: '連續超越', freqHz: 880, durationSec: 0.14, type: 'triangle', gain: 0.07 },
  'workout-segment': {
    id: 'workout-segment',
    label: '課表換段',
    freqHz: 440,
    durationSec: 0.18,
    type: 'sine',
    gain: 0.06,
  },
  ui: { id: 'ui', label: '介面', freqHz: 360, durationSec: 0.08, type: 'sine', gain: 0.04 },
};

export function cueForEvent(type: RideEventType, kind: CrowdKind): AudioCueId {
  if (kind === 'baishatun' && type === 'overtake') return 'overtake-soft';
  if (type === 'overtake') return 'overtake';
  if (type === 'overtaken') return 'overtaken';
  if (type === 'dropped') return 'dropped';
  if (type === 'escort') return 'escort';
  if (type === 'draft') return 'draft';
  return 'catchup';
}

export type BgmLayerId = 'idle' | 'cruise' | 'tempo' | 'drive';

export interface BgmLayer {
  id: BgmLayerId;
  bpm: number;
  minCadence: number;
  label: string;
}

export const BGM_LAYERS: BgmLayer[] = [
  { id: 'idle', bpm: 80, minCadence: 0, label: '輕踏' },
  { id: 'cruise', bpm: 100, minCadence: 70, label: '巡航' },
  { id: 'tempo', bpm: 120, minCadence: 85, label: '節奏' },
  { id: 'drive', bpm: 140, minCadence: 96, label: '推進' },
];

export function bgmLayerForCadence(cadenceRpm: number): BgmLayer {
  const rpm = Number.isFinite(cadenceRpm) ? cadenceRpm : 0;
  let chosen = BGM_LAYERS[0];
  for (const layer of BGM_LAYERS) {
    if (rpm >= layer.minCadence) chosen = layer;
  }
  return chosen ?? BGM_LAYERS[0]!;
}
